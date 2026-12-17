use std::collections::HashMap;
use std::sync::Arc;
use std::time::Duration;

use tokio::sync::Mutex;

use crate::error::{AppError, AppResult};
use crate::ssh::client::{
    exec_command, exec_command_capture_with_limits, ClientHandler, ExecCaptureLimits,
};
use crate::types::{ProcessEntry, ProcessListMode, ProcessListResult};
use russh::client;

const COLLECT_LIMITS: ExecCaptureLimits = ExecCaptureLimits {
    first_output: Some(Duration::from_secs(2)),
    total: Some(Duration::from_secs(2)),
    idle_after_output: Some(Duration::from_secs(1)),
    abort_on_interactive_password: false,
};

async fn exec_collect(
    handle: &Arc<Mutex<client::Handle<ClientHandler>>>,
    command: &str,
) -> AppResult<String> {
    let (stdout, stderr, code, timed_out) =
        exec_command_capture_with_limits(handle, command, None, COLLECT_LIMITS).await?;
    if !stdout.trim().is_empty() {
        return Ok(stdout);
    }
    if timed_out {
        return Err(AppError::msg("远程进程采集超时"));
    }
    if code == 0 {
        return Ok(stdout);
    }
    let detail = if !stderr.trim().is_empty() {
        stderr.trim()
    } else {
        stdout.trim()
    };
    if detail.is_empty() {
        Err(AppError::msg(format!("远程命令失败，退出码 {code}")))
    } else {
        Err(AppError::msg(format!(
            "远程命令失败，退出码 {code}: {detail}"
        )))
    }
}

const RSS_MARK: &str = "--TW-RSS--";

/// One exec per refresh: GNU/procps `ps` when it works, otherwise BusyBox `top` + `ps -o rss`.
/// Rows are parsed in Rust, not with per-line awk or per-PID forks.
fn ps_list_command() -> String {
    format!(
        "out=$(ps --no-headers -eo pid=,ppid=,pcpu=,rss=,comm= --sort=-pcpu 2>/dev/null | head -n 250)\n\
if [ -z \"$out\" ]; then out=$(ps -eo pid=,ppid=,pcpu=,rss=,comm= 2>/dev/null | head -n 250); fi\n\
if [ -n \"$out\" ]; then printf '%s\\n' \"$out\"; else\n{}\nfi\n",
        busybox_list_command()
    )
}

/// One `ss` (or `lsof`) plus a pid/ppid table. Parent ports are attached in Rust.
const PORTS_LIST_COMMAND: &str = "ss -H -tlnp 2>/dev/null || lsof -nP -iTCP -sTCP:LISTEN -F pcn 2>/dev/null || true\nprintf '\\n--TW-PPID--\\n'\nps --no-headers -eo pid=,ppid= 2>/dev/null || ps -eo pid=,ppid= 2>/dev/null || true\n";

const PPID_MARK: &str = "--TW-PPID--";

/// BusyBox fallback: `top -b -n 1` has real %CPU/VSZ; `ps -o pid,rss` adds RSS.
/// No base64 wrapper, no per-PID /proc walk.
fn busybox_list_command() -> String {
    format!(
        "top -b -n 1 2>/dev/null | head -n 400\nprintf '\\n{RSS_MARK}\\n'\nps -o pid,rss 2>/dev/null | head -n 400"
    )
}

/// Last resort when `top` is missing: plain `ps` (names only, no CPU).
const BUSYBOX_PS_PLAIN_COMMAND: &str = "ps w 2>/dev/null || ps 2>/dev/null || true";

fn parse_size_kb(token: &str) -> Option<u64> {
    let token = token.trim();
    if token.is_empty() {
        return None;
    }
    let (digits, mult_kb): (&str, u64) = match token.chars().last()? {
        'm' | 'M' => (&token[..token.len() - 1], 1024),
        'g' | 'G' => (&token[..token.len() - 1], 1024 * 1024),
        'k' | 'K' => (&token[..token.len() - 1], 1),
        _ => (token, 1),
    };
    digits.parse::<f64>().ok().map(|n| (n * mult_kb as f64) as u64)
}

/// Parse BusyBox `top -b -n 1` (+ optional RSS table). Columns are found from the header.
fn parse_busybox_top(stdout: &str) -> Option<ProcessListResult> {
    let (top_section, rss_section) = stdout.split_once(RSS_MARK).unwrap_or((stdout, ""));

    // BusyBox prints RSS human-readable (`6308`, `53m`, `1g`); the header row fails the pid parse.
    let mut rss_kb: HashMap<u32, u64> = HashMap::new();
    for line in rss_section.lines() {
        let mut parts = line.split_whitespace();
        if let (Some(pid), Some(rss)) = (
            parts.next().and_then(|s| s.parse::<u32>().ok()),
            parts.next().and_then(parse_size_kb),
        ) {
            rss_kb.insert(pid, rss);
        }
    }

    let mut lines = top_section.lines();
    let header = lines.find(|line| {
        let upper = line.to_ascii_uppercase();
        upper.contains("PID") && upper.contains("%CPU") && upper.contains("COMMAND")
    })?;
    let cols: Vec<&str> = header.split_whitespace().collect();
    let idx = |name: &str| cols.iter().position(|c| c.eq_ignore_ascii_case(name));
    let (pid_i, cpu_i, cmd_i) = (idx("PID")?, idx("%CPU")?, idx("COMMAND")?);
    let vsz_i = idx("VSZ");

    let mut processes = Vec::new();
    for line in lines {
        let tokens: Vec<&str> = line.split_whitespace().collect();
        if tokens.len() <= cmd_i {
            continue;
        }
        let Some(pid) = tokens[pid_i].parse::<u32>().ok() else {
            continue;
        };
        let cpu_percent = tokens[cpu_i].parse::<f32>().unwrap_or(0.0);
        let command = tokens[cmd_i..].join(" ");
        let name = display_process_name(tokens[cmd_i]);
        if skip_process_name(&name) {
            continue;
        }
        let memory_kb = rss_kb
            .get(&pid)
            .copied()
            .filter(|kb| *kb > 0)
            .or_else(|| vsz_i.and_then(|i| tokens.get(i)).and_then(|t| parse_size_kb(t)))
            .unwrap_or(0);
        processes.push(ProcessEntry {
            pid,
            name,
            command: Some(command),
            cpu_percent,
            memory_bytes: memory_kb.saturating_mul(1024),
            ports: Vec::new(),
        });
    }
    if processes.is_empty() {
        return None;
    }
    Some(normalize_processes(processes))
}

fn parse_busybox_process_list(stdout: &str) -> AppResult<ProcessListResult> {
    let mut processes = Vec::new();
    for line in stdout.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let upper = line.to_ascii_uppercase();
        if upper.contains("PID") && (upper.contains("USER") || upper.contains("COMMAND")) {
            continue;
        }
        let mut parts = line.split_whitespace();
        let Some(pid) = parts.next().and_then(|s| s.parse::<u32>().ok()) else {
            continue;
        };
        let mut tokens: Vec<&str> = parts.collect();
        if tokens.is_empty() {
            continue;
        }
        // BusyBox `ps w`: PID USER VSZ STAT COMMAND…
        if tokens.len() >= 2 && tokens[0].chars().all(|c| c.is_ascii_alphanumeric() || c == '-') {
            // likely USER
            tokens.remove(0);
        }
        let mut memory_bytes = 0_u64;
        if let Some(first) = tokens.first() {
            if first.chars().all(|c| c.is_ascii_digit()) {
                memory_bytes = first.parse::<u64>().unwrap_or(0).saturating_mul(1024);
                tokens.remove(0);
                if let Some(stat) = tokens.first() {
                    if stat.len() <= 5 && stat.chars().all(|c| c.is_ascii_alphabetic()) {
                        tokens.remove(0);
                    }
                }
            }
        }
        if tokens.is_empty() {
            continue;
        }
        let command = tokens.join(" ");
        let name = display_process_name(tokens[0]);
        if skip_process_name(&name) {
            continue;
        }
        processes.push(ProcessEntry {
            pid,
            name,
            command: Some(command),
            cpu_percent: 0.0,
            memory_bytes,
            ports: Vec::new(),
        });
    }
    if processes.is_empty() && !stdout.trim().is_empty() {
        return Err(AppError::msg(format!(
            "busybox 进程采集无有效输出: {}",
            stdout.trim().chars().take(200).collect::<String>()
        )));
    }
    Ok(normalize_processes(processes))
}

fn skip_process_name(name: &str) -> bool {
    let name = name.trim();
    name.is_empty() || name == "?" || name.starts_with('[') || name.starts_with("kworker")
}

/// BusyBox/top shows `{comm}` when the process renamed itself; keep the name, drop the braces.
fn display_process_name(raw: &str) -> String {
    let trimmed = raw.trim();
    let without_braces = trimmed
        .strip_prefix('{')
        .and_then(|s| s.strip_suffix('}'))
        .unwrap_or(trimmed);
    without_braces
        .rsplit('/')
        .next()
        .unwrap_or(without_braces)
        .to_string()
}

fn parse_ps_basic(stdout: &str) -> ProcessListResult {
    let mut processes = Vec::new();
    for line in stdout.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let mut parts = line.split_whitespace();
        let Some(pid) = parts.next().and_then(|s| s.parse::<u32>().ok()) else {
            continue;
        };
        if parts.next().and_then(|s| s.parse::<u32>().ok()).is_none() {
            continue;
        }
        let Some(cpu) = parts.next().and_then(|s| s.parse::<f32>().ok()) else {
            continue;
        };
        let Some(rss_kb) = parts.next().and_then(|s| s.parse::<u64>().ok()) else {
            continue;
        };
        let raw_name = parts.collect::<Vec<_>>().join(" ");
        let name = display_process_name(&raw_name);
        if skip_process_name(&name) {
            continue;
        }
        processes.push(ProcessEntry {
            pid,
            name,
            command: None,
            cpu_percent: cpu,
            memory_bytes: rss_kb.saturating_mul(1024),
            ports: Vec::new(),
        });
    }
    normalize_processes(processes)
}

fn parse_ss_listen(section: &str) -> Vec<(u32, u16)> {
    let mut found = Vec::new();
    for line in section.lines() {
        let line = line.trim();
        if line.is_empty() {
            continue;
        }
        let mut cols = line.split_whitespace();
        let local = cols.nth(3).unwrap_or("");
        let Some(port) = local
            .rsplit(':')
            .next()
            .and_then(|s| s.parse::<u16>().ok())
            .filter(|port| *port > 0)
        else {
            continue;
        };
        for token in line.split("pid=").skip(1) {
            let digits: String = token.chars().take_while(|c| c.is_ascii_digit()).collect();
            if let Ok(pid) = digits.parse::<u32>() {
                if pid > 0 {
                    found.push((pid, port));
                }
            }
        }
    }
    found
}

fn parse_lsof_listen(section: &str) -> Vec<(u32, u16)> {
    let mut found = Vec::new();
    let mut pid = 0u32;
    for line in section.lines() {
        let line = line.trim();
        if let Some(rest) = line.strip_prefix('p') {
            if rest.chars().all(|c| c.is_ascii_digit()) {
                pid = rest.parse().unwrap_or(0);
                continue;
            }
        }
        if pid == 0 {
            continue;
        }
        let Some(addr) = line.strip_prefix('n') else { continue };
        if !addr.contains("TCP") && !line.contains("LISTEN") && !addr.contains(':') {
            continue;
        }
        let port = addr.rsplit(':').next().unwrap_or("").parse::<u16>().ok();
        if let Some(port) = port.filter(|p| *p > 0) {
            found.push((pid, port));
        }
    }
    found
}

fn is_lsof_section(section: &str) -> bool {
    section.lines().any(|line| {
        let line = line.trim();
        let Some(rest) = line.strip_prefix('p') else {
            return false;
        };
        !rest.is_empty() && rest.chars().all(|c| c.is_ascii_digit())
    })
}

fn parse_ppid_table(section: &str) -> HashMap<u32, u32> {
    let mut map = HashMap::new();
    for line in section.lines() {
        let mut parts = line.split_whitespace();
        let Some(pid) = parts.next().and_then(|s| s.parse::<u32>().ok()) else {
            continue;
        };
        let Some(ppid) = parts.next().and_then(|s| s.parse::<u32>().ok()) else {
            continue;
        };
        map.insert(pid, ppid);
    }
    map
}

fn attach_parent_ports(mut by_pid: HashMap<u32, Vec<u16>>, ppid: &HashMap<u32, u32>) -> HashMap<u32, Vec<u16>> {
    let seeds: Vec<(u32, Vec<u16>)> = by_pid.iter().map(|(pid, ports)| (*pid, ports.clone())).collect();
    for (pid, ports) in seeds {
        let mut parent = ppid.get(&pid).copied();
        let mut depth = 0;
        while let Some(current) = parent {
            if current <= 1 || depth >= 4 {
                break;
            }
            by_pid.entry(current).or_default().extend(ports.iter().copied());
            parent = ppid.get(&current).copied();
            depth += 1;
        }
    }
    by_pid
}

fn parse_ports_output(stdout: &str) -> ProcessListResult {
    let (listen, ppid_section) = stdout
        .split_once(PPID_MARK)
        .unwrap_or((stdout, ""));
    let pairs = if is_lsof_section(listen) {
        parse_lsof_listen(listen)
    } else {
        parse_ss_listen(listen)
    };
    let mut by_pid: HashMap<u32, Vec<u16>> = HashMap::new();
    for (pid, port) in pairs {
        by_pid.entry(pid).or_default().push(port);
    }
    let by_pid = attach_parent_ports(by_pid, &parse_ppid_table(ppid_section));
    let processes = by_pid
        .into_iter()
        .map(|(pid, ports)| ProcessEntry {
            pid,
            name: String::new(),
            command: None,
            cpu_percent: 0.0,
            memory_bytes: 0,
            ports,
        })
        .collect();
    normalize_processes(processes)
}

fn merge_ports(mut base: ProcessListResult, ports: &ProcessListResult) -> ProcessListResult {
    let map: HashMap<u32, Vec<u16>> = ports
        .processes
        .iter()
        .map(|entry| (entry.pid, entry.ports.clone()))
        .collect();
    for entry in &mut base.processes {
        if let Some(ports) = map.get(&entry.pid) {
            entry.ports = ports.clone();
        }
    }
    normalize_processes(base.processes)
}

fn is_kernel_process(entry: &ProcessEntry) -> bool {
    if entry.name.starts_with('[') || entry.name.starts_with("kworker") {
        return true;
    }
    if let Some(command) = &entry.command {
        let trimmed = command.trim();
        if trimmed.starts_with('[') {
            return true;
        }
    }
    false
}

fn normalize_processes(mut processes: Vec<ProcessEntry>) -> ProcessListResult {
    processes.retain(|entry| !is_kernel_process(entry));
    for entry in &mut processes {
        entry.ports.sort_unstable();
        entry.ports.dedup();
    }
    processes.sort_by(|a, b| b.cpu_percent.total_cmp(&a.cpu_percent));
    ProcessListResult { processes }
}

fn map_ssh_exec_error(err: AppError) -> AppError {
    let msg = err.to_string();
    if msg.contains("Channel send error")
        || msg.contains("connection reset")
        || msg.contains("broken pipe")
    {
        AppError::msg("SSH 连接已断开，无法获取进程列表")
    } else {
        err
    }
}

async fn list_processes_ps(
    handle: &Arc<Mutex<client::Handle<ClientHandler>>>,
) -> AppResult<ProcessListResult> {
    match exec_collect(handle, &ps_list_command()).await {
        Ok(stdout) => {
            let result = parse_ps_basic(&stdout);
            if !result.processes.is_empty() {
                return Ok(result);
            }
            if let Some(top) = parse_busybox_top(&stdout) {
                return Ok(top);
            }
            match list_processes_plain_ps(handle).await {
                Ok(fallback) if !fallback.processes.is_empty() => Ok(fallback),
                Ok(_) => Ok(result),
                Err(fallback_err) => Err(fallback_err),
            }
        }
        Err(err) => match list_processes_plain_ps(handle).await {
            Ok(result) => Ok(result),
            Err(fallback_err) => Err(AppError::msg(format!(
                "{}; busybox fallback: {fallback_err}",
                map_ssh_exec_error(err)
            ))),
        },
    }
}

pub async fn list_processes(
    handle: Arc<Mutex<client::Handle<ClientHandler>>>,
    mode: ProcessListMode,
) -> AppResult<ProcessListResult> {
    match mode {
        ProcessListMode::Basic => list_processes_ps(&handle).await,
        ProcessListMode::Ports => {
            let stdout = exec_collect(&handle, PORTS_LIST_COMMAND)
                .await
                .map_err(map_ssh_exec_error)?;
            Ok(parse_ports_output(&stdout))
        }
        ProcessListMode::Full => {
            let base = list_processes_ps(&handle).await?;
            match exec_collect(&handle, PORTS_LIST_COMMAND).await {
                Ok(stdout) => Ok(merge_ports(base, &parse_ports_output(&stdout))),
                Err(_) => Ok(base),
            }
        }
    }
}

async fn list_processes_plain_ps(
    handle: &Arc<Mutex<client::Handle<ClientHandler>>>,
) -> AppResult<ProcessListResult> {
    let stdout = exec_collect(handle, BUSYBOX_PS_PLAIN_COMMAND)
        .await
        .map_err(map_ssh_exec_error)?;
    parse_busybox_process_list(&stdout)
}

pub async fn kill_process(
    handle: Arc<Mutex<client::Handle<ClientHandler>>>,
    pid: u32,
    force: bool,
) -> AppResult<()> {
    if pid == 0 {
        return Err(AppError::msg("无效的进程 ID"));
    }

    let signal = if force { "-KILL" } else { "-TERM" };
    let cmd = format!("kill {signal} {pid} 2>&1");
    let output = exec_command(&handle, &cmd).await?;
    let trimmed = output.trim();
    if trimmed.is_empty() || trimmed.contains("No such process") {
        return Ok(());
    }
    if trimmed.contains("Operation not permitted") || trimmed.contains("not permitted") {
        return Err(AppError::msg(format!(
            "权限不足，无法结束进程 {pid}: {trimmed}"
        )));
    }
    Err(AppError::msg(format!("结束进程失败: {trimmed}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn busybox_fallback_is_a_single_ps_without_base64_or_per_pid_fork() {
        let cmd = busybox_list_command();
        assert!(
            cmd.contains("ps"),
            "busybox fallback should use ps: {cmd}"
        );
        assert!(
            !cmd.contains("base64"),
            "must not wrap the script in base64|sh: {cmd}"
        );
        assert!(
            !cmd.contains("/proc/[0-9]") && !cmd.contains("for d in /proc"),
            "must not walk /proc per pid: {cmd}"
        );
        assert!(
            !cmd.contains(".tw_ports."),
            "must not leave /tmp/.tw_ports temp files: {cmd}"
        );
    }

    #[test]
    fn busybox_list_command_asks_top_for_cpu_and_ps_for_rss() {
        let cmd = busybox_list_command();
        assert!(cmd.contains("top -b -n 1"), "need real %CPU: {cmd}");
        assert!(cmd.contains("ps -o pid,rss"), "need RSS: {cmd}");
        assert!(cmd.contains("--TW-RSS--"), "sections must be separable: {cmd}");
    }

    #[test]
    fn busybox_top_rows_carry_cpu_and_rss() {
        let stdout = "\
Mem: 322296K used, 1720044K free, 756K shrd, 2864K buff, 39396K cached\n\
CPU: 48.8% usr 13.9% sys  0.0% nic 37.2% idle  0.0% io  0.0% irq  0.0% sirq\n\
Load average: 13.50 13.53 13.67 3/170 962\n\
  PID  PPID USER     STAT   VSZ %VSZ CPU %CPU COMMAND\n\
  685     1 root     R     273m 13.6   2 43.2 /userdata/apps/purevision --profile production\n\
  537     1 root     S<   1410m 70.5   2 12.9 rkipc\n\
  499     2 root     SW       0  0.0   1  2.1 [mpp_worker_0]\n\
  751   472 root     S     4388  0.2   3  0.0 {ffs.adb-daemon} /bin/bash /usr/bin/usb-gadget start\n\
  472   460 root     S     4388  0.2   0  0.0 {usb-service} /bin/bash /usr/bin/usb-gadget start\n\
  402     1 chrony   S    76788  3.7   0  0.0 /usr/sbin/chronyd\n\
--TW-RSS--\n\
PID   RSS\n\
  685  53m\n\
  537 900000\n\
  402 3000\n";
        let parsed = parse_busybox_top(stdout).expect("top table");
        let by_pid = |pid: u32| parsed.processes.iter().find(|p| p.pid == pid).unwrap();
        let purevision = by_pid(685);
        assert!((purevision.cpu_percent - 43.2).abs() < 0.01);
        assert_eq!(purevision.name, "purevision");
        assert_eq!(
            purevision.memory_bytes,
            53 * 1024 * 1024,
            "BusyBox prints RSS as 53m; it must win over VSZ 273m"
        );
        assert!((by_pid(537).cpu_percent - 12.9).abs() < 0.01);
        assert!(!parsed.processes.iter().any(|p| p.pid == 499), "kernel thread skipped");
        assert_eq!(parsed.processes[0].pid, 685, "sorted by CPU");
        assert_eq!(by_pid(751).name, "ffs.adb-daemon");
        assert_eq!(by_pid(472).name, "usb-service");
        assert!(!by_pid(751).name.contains('{') && !by_pid(751).name.contains('}'));
    }

    #[test]
    fn busybox_top_without_rss_falls_back_to_vsz() {
        let stdout = "\
  PID  PPID USER     STAT   VSZ %VSZ CPU %CPU COMMAND\n\
  537     1 root     S<   1410m 70.5   2 12.9 rkipc\n\
  402     1 chrony   S    76788  3.7   0  0.0 /usr/sbin/chronyd\n";
        let parsed = parse_busybox_top(stdout).expect("top table");
        let rkipc = parsed.processes.iter().find(|p| p.pid == 537).unwrap();
        assert_eq!(rkipc.memory_bytes, 1410 * 1024 * 1024);
        let chronyd = parsed.processes.iter().find(|p| p.pid == 402).unwrap();
        assert_eq!(chronyd.memory_bytes, 76_788 * 1024);
    }

    #[test]
    fn busybox_ps_w_rows_are_parsed() {
        let parsed = parse_busybox_process_list(
            "  PID USER       VSZ STAT COMMAND\n\
             1 root      2048 S    /sbin/init\n\
             40 root      4096 S    dropbear\n\
             50 root       512 R    [kworker/0:1]\n",
        )
        .expect("parse");
        let names: Vec<_> = parsed.processes.iter().map(|p| p.name.as_str()).collect();
        assert!(names.contains(&"init"));
        assert!(names.contains(&"dropbear"));
        assert!(!names.iter().any(|n| n.starts_with('[')));
    }

    #[test]
    fn ps_rows_skip_kernel_names_and_scale_rss() {
        let parsed = parse_ps_basic(
            "  10 1 1.5 2048 systemd\n\
             20 2 0.0 4 [kthreadd]\n\
             30 1 9.0 100 kworker/0:1\n\
             40 1 0.2 8 ?\n\
             50 1 3.0 512 python3\n",
        );
        let names: Vec<_> = parsed.processes.iter().map(|p| p.name.as_str()).collect();
        assert!(names.contains(&"systemd"));
        assert!(names.contains(&"python3"));
        assert!(!names.iter().any(|n| n.starts_with('[') || n.starts_with("kworker") || *n == "?"));
        let python = parsed.processes.iter().find(|p| p.pid == 50).unwrap();
        assert_eq!(python.memory_bytes, 512 * 1024);
        assert!((python.cpu_percent - 3.0).abs() < 0.01);
    }

    #[test]
    fn ss_ports_climb_to_the_parent() {
        let stdout = "\
LISTEN 0 128 0.0.0.0:22 0.0.0.0:* users:((\"sshd\",pid=40,fd=3))\n\
LISTEN 0 128 127.0.0.1:8080 0.0.0.0:* users:((\"python\",pid=50,fd=4))\n\
--TW-PPID--\n\
40 10\n\
50 40\n\
10 1\n";
        let parsed = parse_ports_output(stdout);
        let ports = |pid: u32| {
            parsed
                .processes
                .iter()
                .find(|p| p.pid == pid)
                .map(|p| p.ports.clone())
                .unwrap_or_default()
        };
        assert_eq!(ports(50), vec![8080]);
        assert!(ports(40).contains(&22));
        assert!(ports(40).contains(&8080));
        assert!(ports(10).contains(&22));
        assert!(ports(1).is_empty());
    }
}
