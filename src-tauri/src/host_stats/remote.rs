use std::sync::Arc;
use std::time::Duration;

use tokio::sync::Mutex;

use crate::error::{AppError, AppResult};
use crate::ssh::client::{exec_command_capture_with_limits, ClientHandler, ExecCaptureLimits};
use crate::types::HostStatsSnapshot;
use russh::client;

/// Collect limits for embedded boards: close the channel instead of stacking work.
const COLLECT_LIMITS: ExecCaptureLimits = ExecCaptureLimits {
    first_output: Some(Duration::from_secs(2)),
    total: Some(Duration::from_secs(2)),
    idle_after_output: Some(Duration::from_secs(1)),
    abort_on_interactive_password: false,
};

// POSIX sh — BusyBox/ash compatible. One awk pass for meminfo; no sleep; no /proc globs.
const HOST_STATS_SCRIPT: &str = r#"sh -s <<'TW_HOST_STATS_EOF'
json_escape() {
  printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'
}

if [ -f /etc/os-release ]; then
  . /etc/os-release
  TW_OS_NAME=${PRETTY_NAME:-${NAME:-Linux}}
  TW_OS_VERSION=${VERSION_ID:-}
else
  TW_OS_NAME=$(uname -s 2>/dev/null || echo Linux)
  TW_OS_VERSION=
fi

TW_HOSTNAME=$(hostname 2>/dev/null || cat /proc/sys/kernel/hostname 2>/dev/null || echo unknown)
TW_KERNEL=$(uname -r 2>/dev/null || echo unknown)
TW_ARCH=$(uname -m 2>/dev/null || echo unknown)
TW_TZ=$(date +%Z 2>/dev/null || echo unknown)
TW_CPU_CORES=$(nproc 2>/dev/null || grep -c '^processor' /proc/cpuinfo 2>/dev/null || echo 1)
TW_CPU_CORES=${TW_CPU_CORES:-1}

eval $(awk '
/^MemTotal:/ { printf "mem_total=%d\n", $2+0 }
/^MemAvailable:/ { printf "mem_avail=%d\n", $2+0 }
/^MemFree:/ { printf "mem_free=%d\n", $2+0 }
/^SwapTotal:/ { printf "swap_total=%d\n", $2+0 }
/^SwapFree:/ { printf "swap_free=%d\n", $2+0 }
' /proc/meminfo 2>/dev/null)
mem_total=${mem_total:-0}
mem_avail=${mem_avail:-0}
mem_free=${mem_free:-0}
swap_total=${swap_total:-0}
swap_free=${swap_free:-0}
if [ "$mem_avail" -eq 0 ] && [ "$mem_free" -gt 0 ]; then mem_avail=$mem_free; fi
mem_used=$((mem_total - mem_avail))
if [ "$mem_used" -lt 0 ]; then mem_used=0; fi
swap_used=$((swap_total - swap_free))
if [ "$swap_used" -lt 0 ]; then swap_used=0; fi

read -r load1 load5 load15 _ < /proc/loadavg
load1=${load1:-0}
load5=${load5:-0}
load15=${load15:-0}
# One-shot /proc/stat — host applies delta vs previous poll (no sleep on the board).
eval $(awk '/^cpu / {
  idle=$5+$6
  total=0
  for (i=2; i<=NF; i++) total+=$i
  printf "cpu_idle=%d\ncpu_total=%d\n", idle+0, total+0
  exit
}' /proc/stat 2>/dev/null)
cpu_idle=${cpu_idle:-0}
cpu_total=${cpu_total:-0}
TW_CPU_USAGE=0
TW_UPTIME=$(awk '{printf "%d", $1+0}' /proc/uptime 2>/dev/null || echo 0)
TW_PROCS=$(ps -o pid= 2>/dev/null | wc -l | tr -d ' ')
if [ -z "$TW_PROCS" ] || [ "$TW_PROCS" -eq 0 ]; then
  TW_PROCS=$(ps 2>/dev/null | wc -l | tr -d ' ')
  TW_PROCS=${TW_PROCS:-0}
  if [ "$TW_PROCS" -gt 0 ]; then TW_PROCS=$((TW_PROCS - 1)); fi
fi

printf '{'
printf '"hostname":"%s",' "$(json_escape "$TW_HOSTNAME")"
printf '"os_name":"%s",' "$(json_escape "$TW_OS_NAME")"
if [ -n "$TW_OS_VERSION" ]; then
  printf '"os_version":"%s",' "$(json_escape "$TW_OS_VERSION")"
else
  printf '"os_version":null,'
fi
printf '"kernel_version":"%s",' "$(json_escape "$TW_KERNEL")"
printf '"arch":"%s",' "$(json_escape "$TW_ARCH")"
printf '"timezone":"%s",' "$(json_escape "$TW_TZ")"
printf '"cpu_usage_percent":%s,' "$TW_CPU_USAGE"
printf '"cpu_core_count":%s,' "$TW_CPU_CORES"
printf '"cpu_idle_jiffies":%s,' "$cpu_idle"
printf '"cpu_total_jiffies":%s,' "$cpu_total"
printf '"memory_total_bytes":%s,' "$((mem_total * 1024))"
printf '"memory_used_bytes":%s,' "$((mem_used * 1024))"
printf '"swap_total_bytes":%s,' "$((swap_total * 1024))"
printf '"swap_used_bytes":%s,' "$((swap_used * 1024))"
printf '"load_avg":[%s,%s,%s],' "$load1" "$load5" "$load15"
printf '"uptime_secs":%s,' "$TW_UPTIME"
printf '"process_count":%s,' "$TW_PROCS"

printf '"logged_in_users":['
who 2>/dev/null | {
  first=1
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    set -- $line
    user=$1
    term=${2:-}
    host=${3:-}
    host=${host#(}
    host=${host%)}
    login=${4:-}
    if [ -n "${5:-}" ]; then login="$login $5"; fi
    if [ -n "${6:-}" ]; then login="$login $6"; fi
    if [ "$first" -eq 0 ]; then printf ','; fi
    printf '{"username":"%s",' "$(json_escape "$user")"
    if [ -n "$term" ]; then printf '"terminal":"%s",' "$(json_escape "$term")"; else printf '"terminal":null,'; fi
    if [ -n "$host" ]; then printf '"host":"%s",' "$(json_escape "$host")"; else printf '"host":null,'; fi
    if [ -n "$login" ]; then printf '"login_time":"%s"}' "$(json_escape "$login")"; else printf '"login_time":null}'; fi
    first=0
  done
}
printf '],'

printf '"disks":['
{ df -kP 2>/dev/null || df -k 2>/dev/null; } | tail -n +2 | {
  first=1
  while IFS= read -r line; do
    [ -z "$line" ] && continue
    set -- $line
    fs=$1
    total=$2
    used=$3
    mount=$6
    case "$total" in ''|*[!0-9]*) continue ;; esac
    case "$used" in ''|*[!0-9]*) continue ;; esac
    if [ "$total" -le 0 ]; then continue; fi
    if [ "$first" -eq 0 ]; then printf ','; fi
    printf '{"mount_point":"%s","filesystem":"%s","total_bytes":%s,"used_bytes":%s}' \
      "$(json_escape "$mount")" "$(json_escape "$fs")" "$((total * 1024))" "$((used * 1024))"
    first=0
  done
}
printf '],'

printf '"networks":['
awk '
NR > 2 {
  iface=$1
  sub(/:$/, "", iface)
  if (iface == "lo") next
  rx=$2+0
  tx=$10+0
  if (n++) printf ","
  printf "{\"name\":\"%s\",\"rx_bytes\":%s,\"tx_bytes\":%s}", iface, rx, tx
}
' /proc/net/dev 2>/dev/null
printf '],'

TW_DISK_READ_BYTES=0
TW_DISK_WRITE_BYTES=0
while read -r major minor name rio rmerge rsect ruse wio wmerge wsect rest; do
  case "$name" in
    loop*|ram*|fd*) continue ;;
    nvme*p*) continue ;;
    [shv]d[a-z][0-9]*) continue ;;
    xvd[a-z][0-9]*) continue ;;
    mmcblk*p*) continue ;;
  esac
  case "$rsect" in ''|*[!0-9]*) continue ;; esac
  case "$wsect" in ''|*[!0-9]*) continue ;; esac
  TW_DISK_READ_BYTES=$((TW_DISK_READ_BYTES + rsect * 512))
  TW_DISK_WRITE_BYTES=$((TW_DISK_WRITE_BYTES + wsect * 512))
done < /proc/diskstats 2>/dev/null

printf '"disk_io":{"read_bytes":%s,"write_bytes":%s},' "$TW_DISK_READ_BYTES" "$TW_DISK_WRITE_BYTES"
printf '"sampled_at":%s' "$(($(date +%s)*1000))"
printf '}\n'
TW_HOST_STATS_EOF"#;

#[cfg(test)]
mod script_tests {
    use super::HOST_STATS_SCRIPT;

    #[test]
    fn host_stats_script_stays_light_for_embedded_boards() {
        assert!(
            !HOST_STATS_SCRIPT.contains("sleep 0.2"),
            "must not hold the SSH channel on sleep for CPU sampling"
        );
        assert!(
            !HOST_STATS_SCRIPT.contains("ls -d /proc/[0-9]")
                && !HOST_STATS_SCRIPT.contains("ls -d /proc/[0-9]*"),
            "must not expand /proc pid globs through ls"
        );
        assert!(
            !HOST_STATS_SCRIPT.contains("meminfo_kb"),
            "must not fork tr|sed|grep per meminfo line"
        );
        assert!(
            HOST_STATS_SCRIPT.contains("awk") && HOST_STATS_SCRIPT.contains("/proc/meminfo"),
            "memory should be read with awk in one pass"
        );
        assert!(
            HOST_STATS_SCRIPT.contains("/proc/stat"),
            "CPU must come from /proc/stat jiffies, not loadavg"
        );
        assert!(
            !HOST_STATS_SCRIPT.contains("100.0*l/c") && !HOST_STATS_SCRIPT.contains("100.0 * l / c"),
            "must not estimate CPU% as loadavg/cores"
        );
    }
}

fn extract_json_payload(stdout: &str) -> &str {
    let trimmed = stdout.trim();
    if let Some(start) = trimmed.find('{') {
        if let Some(end) = trimmed.rfind('}') {
            return &trimmed[start..=end];
        }
    }
    trimmed
}

pub async fn collect(
    handle: Arc<Mutex<client::Handle<ClientHandler>>>,
) -> AppResult<HostStatsSnapshot> {
    let (stdout, _stderr, _code, timed_out) =
        exec_command_capture_with_limits(&handle, HOST_STATS_SCRIPT, None, COLLECT_LIMITS).await?;
    let payload = extract_json_payload(&stdout);
    if payload.is_empty() {
        return Err(AppError::msg(if timed_out {
            "远程主机资源采集超时"
        } else {
            "远程主机资源采集无输出"
        }));
    }

    serde_json::from_str(payload).map_err(|err| {
        AppError::msg(format!("解析远程主机资源失败: {err}; 输出: {payload}"))
    })
}
