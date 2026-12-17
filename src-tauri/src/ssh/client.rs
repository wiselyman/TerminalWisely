use std::collections::HashMap;
use std::path::{Path, PathBuf};
use std::pin::Pin;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::task::{Context, Poll};
use std::time::Instant;

use std::io::Cursor;

use russh::client;
use russh::ChannelMsg;
use russh_keys::key::PublicKey;
use russh_keys::load_secret_key;
use tauri::{AppHandle, Emitter};
use tokio::io::{AsyncRead, AsyncWrite, ReadBuf};
use tokio::net::TcpStream;
use tokio::sync::{mpsc, watch, Mutex};
use tokio::time::{sleep, timeout, Duration};

use crate::error::{AppError, AppResult};
use crate::preview_sudo;
use crate::session::{expand_path, SessionManager};
use crate::ssh::{probe, sftp};
use crate::types::{AuthMethod, InsertLocalPathsRequest};
use crate::types::{
    DownloadFileRequest, SessionInfo, SessionKind, SessionLifecyclePayload, SshConnectRequest,
    TerminalOutputPayload, TransferCompletePayload, TransferProgressPayload, UploadFileResult,
    UploadFilesRequest,
};

/// Optional per-chunk callback while reading an SSH exec channel (stdout/stderr).
pub type ExecOutputCallback = Arc<dyn Fn(&str, &str) + Send + Sync>;

fn emit_exec_chunk(on_output: Option<&ExecOutputCallback>, stream: &str, chunk: &str) {
    if chunk.is_empty() {
        return;
    }
    if let Some(cb) = on_output {
        cb(stream, chunk);
    }
}

/// Server listen port → port on this computer, for `ssh -R` loopback forwards.
#[derive(Clone)]
pub struct RemoteForwardRoutes {
    inner: Arc<std::sync::Mutex<HashMap<u16, u16>>>,
}

impl RemoteForwardRoutes {
    pub fn new() -> Self {
        Self {
            inner: Arc::new(std::sync::Mutex::new(HashMap::new())),
        }
    }

    pub fn insert(&self, server_port: u16, local_port: u16) {
        if let Ok(mut guard) = self.inner.lock() {
            guard.insert(server_port, local_port);
        }
    }

    pub fn remove(&self, server_port: u16) {
        if let Ok(mut guard) = self.inner.lock() {
            guard.remove(&server_port);
        }
    }

    pub fn lookup(&self, server_port: u16) -> Option<u16> {
        self.inner
            .lock()
            .ok()
            .and_then(|guard| guard.get(&server_port).copied())
    }
}

pub struct ClientHandler {
    fingerprint: Arc<std::sync::Mutex<Option<String>>>,
    remote_routes: RemoteForwardRoutes,
}

impl ClientHandler {
    fn new(
        fingerprint: Arc<std::sync::Mutex<Option<String>>>,
        remote_routes: RemoteForwardRoutes,
    ) -> Self {
        Self {
            fingerprint,
            remote_routes,
        }
    }
}

#[async_trait::async_trait]
impl client::Handler for ClientHandler {
    type Error = russh::Error;

    async fn check_server_key(
        &mut self,
        server_public_key: &PublicKey,
    ) -> Result<bool, Self::Error> {
        // Record fingerprint for TargetSessionIdentity; still auto-accept (TOFU later).
        let fp = server_public_key.fingerprint();
        if let Ok(mut guard) = self.fingerprint.lock() {
            *guard = Some(fp);
        }
        Ok(true)
    }

    async fn server_channel_open_forwarded_tcpip(
        &mut self,
        channel: russh::Channel<russh::client::Msg>,
        _connected_address: &str,
        connected_port: u32,
        _originator_address: &str,
        _originator_port: u32,
        _session: &mut client::Session,
    ) -> Result<(), Self::Error> {
        let Some(local_port) = u16::try_from(connected_port)
            .ok()
            .and_then(|port| self.remote_routes.lookup(port))
        else {
            return Ok(());
        };
        tokio::spawn(async move {
            let Ok(mut local) = TcpStream::connect(("127.0.0.1", local_port)).await else {
                return;
            };
            let mut remote = channel.into_stream();
            let _ = tokio::io::copy_bidirectional(&mut local, &mut remote).await;
        });
        Ok(())
    }
}

pub struct SshSession {
    info: SessionInfo,
    connect_request: SshConnectRequest,
    handle: Arc<Mutex<client::Handle<ClientHandler>>>,
    remote_home: String,
    /// Shared with the shell loop so metadata probe can refresh `$HOME` for `cd ~`.
    remote_home_shared: Arc<Mutex<String>>,
    remote_cwd: Arc<Mutex<String>>,
    sftp_cache: sftp::SharedSftpCache,
    input_tx: mpsc::UnboundedSender<Vec<u8>>,
    resize_tx: mpsc::UnboundedSender<(u16, u16)>,
    shutdown_tx: watch::Sender<bool>,
    shell_dead: Arc<AtomicBool>,
    remote_routes: RemoteForwardRoutes,
}

/// Short-lived SSH connection used only for file transfer (not shared with the shell).
pub struct TransferConnection {
    handle: Arc<Mutex<client::Handle<ClientHandler>>>,
}

impl TransferConnection {
    pub fn handle(&self) -> Arc<Mutex<client::Handle<ClientHandler>>> {
        self.handle.clone()
    }
}

#[derive(Clone)]
pub struct SshSessionSnapshot {
    handle: Arc<Mutex<client::Handle<ClientHandler>>>,
    remote_cwd: Arc<Mutex<String>>,
    sftp_cache: sftp::SharedSftpCache,
    info: SessionInfo,
    connect_request: SshConnectRequest,
}

const SSH_CONNECT_TIMEOUT: Duration = Duration::from_secs(20);
const SSH_PROXY_CONNECT_TIMEOUT: Duration = Duration::from_secs(5 * 60);
const SSH_CONNECT_RETRY_DELAY: Duration = Duration::from_millis(400);
const SSH_CONNECT_MAX_ATTEMPTS: usize = 3;

fn ssh_connect_policy(uses_proxy: bool) -> (Duration, usize) {
    if uses_proxy {
        (SSH_PROXY_CONNECT_TIMEOUT, 1)
    } else {
        (SSH_CONNECT_TIMEOUT, SSH_CONNECT_MAX_ATTEMPTS)
    }
}

#[cfg(unix)]
struct ProxyStream {
    stdout: tokio::process::ChildStdout,
    stdin: tokio::process::ChildStdin,
    _child: tokio::process::Child,
}

#[cfg(unix)]
impl AsyncRead for ProxyStream {
    fn poll_read(
        self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &mut ReadBuf<'_>,
    ) -> Poll<std::io::Result<()>> {
        let this = self.get_mut();
        Pin::new(&mut this.stdout).poll_read(cx, buf)
    }
}

#[cfg(unix)]
impl AsyncWrite for ProxyStream {
    fn poll_write(
        self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &[u8],
    ) -> Poll<std::io::Result<usize>> {
        let this = self.get_mut();
        Pin::new(&mut this.stdin).poll_write(cx, buf)
    }

    fn poll_flush(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<std::io::Result<()>> {
        let this = self.get_mut();
        Pin::new(&mut this.stdin).poll_flush(cx)
    }

    fn poll_shutdown(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<std::io::Result<()>> {
        let this = self.get_mut();
        Pin::new(&mut this.stdin).poll_shutdown(cx)
    }
}

fn parse_proxy_command(ssh_config: &str) -> Option<String> {
    ssh_config.lines().find_map(|line| {
        let (key, value) = line.split_once(char::is_whitespace)?;
        if !key.eq_ignore_ascii_case("proxycommand") {
            return None;
        }
        let value = value.trim();
        if value.is_empty() || value.eq_ignore_ascii_case("none") {
            None
        } else {
            Some(value.to_string())
        }
    })
}

fn shell_quote(value: &str) -> String {
    format!("'{}'", value.replace('\'', "'\\''"))
}

fn expand_proxy_command(command: &str, host: &str, port: u16, username: &str) -> AppResult<String> {
    let mut expanded = String::with_capacity(command.len() + host.len() + username.len());
    let mut chars = command.chars();
    while let Some(ch) = chars.next() {
        if ch != '%' {
            expanded.push(ch);
            continue;
        }
        match chars.next() {
            Some('%') => expanded.push('%'),
            Some('h') => expanded.push_str(&shell_quote(host)),
            Some('p') => expanded.push_str(&port.to_string()),
            Some('r') => expanded.push_str(&shell_quote(username)),
            Some(token) => {
                return Err(AppError::msg(format!(
                    "Unsupported SSH ProxyCommand token: %{token}"
                )));
            }
            None => return Err(AppError::msg("Incomplete SSH ProxyCommand token")),
        }
    }
    Ok(expanded)
}

#[cfg(unix)]
async fn configured_proxy_command(
    host: &str,
    port: u16,
    username: &str,
) -> AppResult<Option<String>> {
    let output = match tokio::process::Command::new("ssh")
        .arg("-G")
        .arg("-p")
        .arg(port.to_string())
        .arg("-l")
        .arg(username)
        .arg(host)
        .output()
        .await
    {
        Ok(output) => output,
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(err) => return Err(err.into()),
    };
    if !output.status.success() {
        let detail = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(AppError::msg(if detail.is_empty() {
            "Could not read effective SSH configuration".to_string()
        } else {
            detail
        }));
    }
    Ok(parse_proxy_command(&String::from_utf8_lossy(
        &output.stdout,
    )))
}

#[cfg(not(unix))]
async fn configured_proxy_command(
    _host: &str,
    _port: u16,
    _username: &str,
) -> AppResult<Option<String>> {
    Ok(None)
}

#[cfg(unix)]
async fn spawn_proxy_stream(command: &str) -> AppResult<ProxyStream> {
    use std::process::Stdio;

    let mut child = tokio::process::Command::new("sh")
        .arg("-c")
        .arg(command)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::inherit())
        .kill_on_drop(true)
        .spawn()?;
    let stdin = child
        .stdin
        .take()
        .ok_or_else(|| AppError::msg("SSH ProxyCommand stdin was unavailable"))?;
    let stdout = child
        .stdout
        .take()
        .ok_or_else(|| AppError::msg("SSH ProxyCommand stdout was unavailable"))?;
    Ok(ProxyStream {
        stdin,
        stdout,
        _child: child,
    })
}

#[cfg(unix)]
async fn connect_transport_stream(
    host: &str,
    port: u16,
    username: &str,
    proxy_command: Option<&str>,
) -> AppResult<ProxyStreamOrTcp> {
    if let Some(command) = proxy_command {
        let command = expand_proxy_command(&command, host, port, username)?;
        return Ok(ProxyStreamOrTcp::Proxy(spawn_proxy_stream(&command).await?));
    }
    Ok(ProxyStreamOrTcp::Tcp(
        tokio::net::TcpStream::connect((host, port)).await?,
    ))
}

#[cfg(not(unix))]
async fn connect_transport_stream(
    host: &str,
    port: u16,
    _username: &str,
    _proxy_command: Option<&str>,
) -> AppResult<ProxyStreamOrTcp> {
    Ok(ProxyStreamOrTcp::Tcp(
        tokio::net::TcpStream::connect((host, port)).await?,
    ))
}

enum ProxyStreamOrTcp {
    #[cfg(unix)]
    Proxy(ProxyStream),
    Tcp(tokio::net::TcpStream),
}

impl AsyncRead for ProxyStreamOrTcp {
    fn poll_read(
        self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &mut ReadBuf<'_>,
    ) -> Poll<std::io::Result<()>> {
        match self.get_mut() {
            #[cfg(unix)]
            Self::Proxy(stream) => Pin::new(stream).poll_read(cx, buf),
            Self::Tcp(stream) => Pin::new(stream).poll_read(cx, buf),
        }
    }
}

impl AsyncWrite for ProxyStreamOrTcp {
    fn poll_write(
        self: Pin<&mut Self>,
        cx: &mut Context<'_>,
        buf: &[u8],
    ) -> Poll<std::io::Result<usize>> {
        match self.get_mut() {
            #[cfg(unix)]
            Self::Proxy(stream) => Pin::new(stream).poll_write(cx, buf),
            Self::Tcp(stream) => Pin::new(stream).poll_write(cx, buf),
        }
    }

    fn poll_flush(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<std::io::Result<()>> {
        match self.get_mut() {
            #[cfg(unix)]
            Self::Proxy(stream) => Pin::new(stream).poll_flush(cx),
            Self::Tcp(stream) => Pin::new(stream).poll_flush(cx),
        }
    }

    fn poll_shutdown(self: Pin<&mut Self>, cx: &mut Context<'_>) -> Poll<std::io::Result<()>> {
        match self.get_mut() {
            #[cfg(unix)]
            Self::Proxy(stream) => Pin::new(stream).poll_shutdown(cx),
            Self::Tcp(stream) => Pin::new(stream).poll_shutdown(cx),
        }
    }
}

fn ssh_client_config() -> Arc<client::Config> {
    // Keepalive-only traffic does not always reset russh's inactivity timer; for
    // interactive terminals rely on keepalive and disable inactivity GC.
    Arc::new(client::Config {
        inactivity_timeout: None,
        // Stronger keepalive so long AI host jobs don't drop the session (~5 min of misses).
        keepalive_interval: Some(Duration::from_secs(10)),
        keepalive_max: 30,
        window_size: 16 * 1024 * 1024,
        // Stay within russh's TCP packet bound; larger values are rejected by
        // some SSH servers and trigger russh's "larger than a TCP packet" error.
        maximum_packet_size: 32 * 1024,
        ..Default::default()
    })
}

fn default_remote_home(username: &str) -> String {
    format!("/home/{username}")
}

/// If `path` is still rooted at a stale home guess, rewrite it under `real_home`.
fn remap_home_prefix(path: &str, stale_home: &str, real_home: &str) -> String {
    if stale_home.is_empty() || stale_home == real_home {
        return path.to_string();
    }
    if path == stale_home {
        return real_home.to_string();
    }
    let prefix = format!("{stale_home}/");
    if let Some(rest) = path.strip_prefix(&prefix) {
        return format!("{}/{rest}", real_home.trim_end_matches('/'));
    }
    path.to_string()
}

async fn connect_ssh_transport(
    host: &str,
    port: u16,
    username: &str,
    remote_routes: RemoteForwardRoutes,
) -> AppResult<(client::Handle<ClientHandler>, Option<String>)> {
    let config = ssh_client_config();
    let proxy_command = configured_proxy_command(host, port, username).await?;
    let (connect_timeout, max_attempts) = ssh_connect_policy(proxy_command.is_some());
    let mut last_err: Option<AppError> = None;

    for attempt in 0..max_attempts {
        if attempt > 0 {
            sleep(SSH_CONNECT_RETRY_DELAY).await;
        }

        let fingerprint_slot = Arc::new(std::sync::Mutex::new(None));
        match timeout(connect_timeout, async {
            let stream =
                connect_transport_stream(host, port, username, proxy_command.as_deref()).await?;
            client::connect_stream(
                config.clone(),
                stream,
                ClientHandler::new(fingerprint_slot.clone(), remote_routes.clone()),
            )
            .await
            .map_err(AppError::from)
        })
        .await
        {
            Ok(Ok(handle)) => {
                let fp = fingerprint_slot.lock().ok().and_then(|g| g.clone());
                return Ok((handle, fp));
            }
            Ok(Err(err)) => last_err = Some(err),
            Err(_) => last_err = Some(AppError::code("ERR_SSH_TIMEOUT")),
        }
    }

    Err(last_err.unwrap_or_else(|| AppError::code("ERR_SSH_REFUSED")))
}

async fn authenticate_handle(
    handle: &mut client::Handle<ClientHandler>,
    request: &SshConnectRequest,
) -> AppResult<()> {
    let auth_ok = match request.auth_method {
        AuthMethod::Password => {
            let password = request
                .password
                .as_ref()
                .filter(|p| !p.is_empty())
                .ok_or_else(|| AppError::code("ERR_PASSWORD_REQUIRED"))?;
            handle
                .authenticate_password(&request.username, password)
                .await?
        }
        AuthMethod::PrivateKey => {
            let key_path = request
                .private_key_path
                .as_ref()
                .ok_or_else(|| AppError::msg("Private key path is required"))?;
            let expanded = expand_path(key_path)?;
            let key_pair = load_secret_key(&expanded, request.passphrase.as_deref())?;
            handle
                .authenticate_publickey(&request.username, Arc::new(key_pair))
                .await?
        }
    };

    if !auth_ok {
        return Err(AppError::code("ERR_SSH_AUTH"));
    }
    Ok(())
}

/// Capture remote stdout/stderr/exit with stdin; non-zero exit is still Ok.
/// AI tools need this: `apt-get remove` missing a package exits 100 after sudo auth.
pub async fn exec_command_with_stdin_capture(
    handle: &Arc<Mutex<client::Handle<ClientHandler>>>,
    command: &str,
    stdin_data: &[u8],
    max_stdout_bytes: usize,
    on_output: Option<ExecOutputCallback>,
) -> AppResult<(Vec<u8>, String, u32)> {
    let (stdout, stderr, code, _timed_out) = exec_command_with_stdin_capture_with_limits(
        handle,
        command,
        stdin_data,
        max_stdout_bytes,
        on_output,
        ExecCaptureLimits::default(),
    )
    .await?;
    Ok((stdout, stderr, code))
}

/// Like [`exec_command_with_stdin_capture`], with first/idle/total timeouts.
pub async fn exec_command_with_stdin_capture_with_limits(
    handle: &Arc<Mutex<client::Handle<ClientHandler>>>,
    command: &str,
    stdin_data: &[u8],
    max_stdout_bytes: usize,
    on_output: Option<ExecOutputCallback>,
    limits: ExecCaptureLimits,
) -> AppResult<(Vec<u8>, String, u32, bool)> {
    use std::io::Cursor;

    let mut channel = {
        let handle_guard = handle.lock().await;
        handle_guard
            .channel_open_session()
            .await
            .map_err(AppError::from)?
    };

    channel.exec(true, command).await.map_err(AppError::from)?;

    if !stdin_data.is_empty() {
        channel
            .data(Cursor::new(stdin_data.to_vec()))
            .await
            .map_err(AppError::from)?;
    }
    channel.eof().await.map_err(AppError::from)?;

    let mut stdout = Vec::new();
    let mut stderr = String::new();
    let mut exit_status: Option<u32> = None;
    let mut exit_at: Option<Instant> = None;
    let mut saw_output = false;
    let started = Instant::now();
    let mut last_output_at = started;
    let first_deadline = limits.first_output.map(|d| started + d);
    let total_deadline = limits.total.map(|d| started + d);

    loop {
        let idle_deadline = idle_deadline_for(saw_output, exit_at, last_output_at, &limits);
        let sleep_for = next_limit_sleep(saw_output, first_deadline, total_deadline, idle_deadline);
        let apply_data = |data: &[u8],
                          stdout: &mut Vec<u8>,
                          saw_output: &mut bool,
                          last_output_at: &mut Instant| {
            let text = String::from_utf8_lossy(data);
            emit_exec_chunk(on_output.as_ref(), "stdout", &text);
            if !text.is_empty() {
                *saw_output = true;
                *last_output_at = Instant::now();
            }
            if max_stdout_bytes == 0 || stdout.len() < max_stdout_bytes {
                let take = if max_stdout_bytes == 0 {
                    data.len()
                } else {
                    max_stdout_bytes.saturating_sub(stdout.len())
                };
                stdout.extend_from_slice(&data[..data.len().min(take)]);
            }
            text.into_owned()
        };
        let apply_err = |data: &[u8],
                         stderr: &mut String,
                         saw_output: &mut bool,
                         last_output_at: &mut Instant| {
            let text = String::from_utf8_lossy(data);
            emit_exec_chunk(on_output.as_ref(), "stderr", &text);
            if !text.is_empty() {
                *saw_output = true;
                *last_output_at = Instant::now();
            }
            stderr.push_str(&text);
        };

        if let Some(dur) = sleep_for {
            if dur.is_zero() {
                let _ = channel.close().await;
                if let Some(code) = exit_status {
                    return Ok((stdout, stderr, code, false));
                }
                return Ok((stdout, stderr, 124, true));
            }
            tokio::select! {
                msg = channel.wait() => {
                    match msg {
                        Some(ChannelMsg::Data { data }) => {
                            let _ = apply_data(
                                data.as_ref(),
                                &mut stdout,
                                &mut saw_output,
                                &mut last_output_at,
                            );
                            let preview = String::from_utf8_lossy(&stdout);
                            if should_abort_for_password_prompt(
                                &limits,
                                &preview,
                                &stderr,
                            ) {
                                let _ = channel.close().await;
                                return Ok((stdout, stderr, 126, false));
                            }
                        }
                        Some(ChannelMsg::ExtendedData { data, .. }) => {
                            apply_err(
                                data.as_ref(),
                                &mut stderr,
                                &mut saw_output,
                                &mut last_output_at,
                            );
                            let preview = String::from_utf8_lossy(&stdout);
                            if should_abort_for_password_prompt(
                                &limits,
                                &preview,
                                &stderr,
                            ) {
                                let _ = channel.close().await;
                                return Ok((stdout, stderr, 126, false));
                            }
                        }
                        Some(ChannelMsg::ExitStatus { exit_status: code }) => {
                            exit_status = Some(code);
                            exit_at = Some(Instant::now());
                        }
                        Some(ChannelMsg::Eof) => {}
                        Some(ChannelMsg::Close) | None => break,
                        _ => {}
                    }
                }
                _ = sleep(dur) => {
                    let _ = channel.close().await;
                    if let Some(code) = exit_status {
                        return Ok((stdout, stderr, code, false));
                    }
                    return Ok((stdout, stderr, 124, true));
                }
            }
        } else {
            match channel.wait().await {
                Some(ChannelMsg::Data { data }) => {
                    let _ = apply_data(
                        data.as_ref(),
                        &mut stdout,
                        &mut saw_output,
                        &mut last_output_at,
                    );
                    let preview = String::from_utf8_lossy(&stdout);
                    if should_abort_for_password_prompt(&limits, &preview, &stderr) {
                        let _ = channel.close().await;
                        return Ok((stdout, stderr, 126, false));
                    }
                }
                Some(ChannelMsg::ExtendedData { data, .. }) => {
                    apply_err(
                        data.as_ref(),
                        &mut stderr,
                        &mut saw_output,
                        &mut last_output_at,
                    );
                    let preview = String::from_utf8_lossy(&stdout);
                    if should_abort_for_password_prompt(&limits, &preview, &stderr) {
                        let _ = channel.close().await;
                        return Ok((stdout, stderr, 126, false));
                    }
                }
                Some(ChannelMsg::ExitStatus { exit_status: code }) => {
                    exit_status = Some(code);
                    exit_at = Some(Instant::now());
                }
                Some(ChannelMsg::Eof) => {}
                Some(ChannelMsg::Close) | None => break,
                _ => {}
            }
        }
    }

    match exit_status {
        Some(code) => Ok((stdout, stderr, code, false)),
        None => {
            let detail = if !stderr.trim().is_empty() {
                stderr.trim()
            } else {
                ""
            };
            if detail.is_empty() {
                Err(AppError::msg("远程命令未返回退出状态"))
            } else {
                Err(AppError::msg(format!("远程命令失败: {detail}")))
            }
        }
    }
}

pub async fn exec_command_with_stdin(
    handle: &Arc<Mutex<client::Handle<ClientHandler>>>,
    command: &str,
    stdin_data: &[u8],
    max_stdout_bytes: usize,
) -> AppResult<Vec<u8>> {
    let (stdout, stderr, code) =
        exec_command_with_stdin_capture(handle, command, stdin_data, max_stdout_bytes, None)
            .await?;
    if code == 0 {
        return Ok(stdout);
    }
    let detail = stderr.trim();
    if detail.is_empty() {
        Err(AppError::msg(format!("远程命令失败，退出码 {code}")))
    } else {
        Err(AppError::msg(format!(
            "远程命令失败，退出码 {code}: {detail}"
        )))
    }
}

/// Optional timeouts for AI / long remote exec captures.
#[derive(Debug, Clone, Copy, Default)]
pub struct ExecCaptureLimits {
    /// Abort if no stdout/stderr bytes arrive within this duration.
    pub first_output: Option<Duration>,
    /// Abort if the whole command exceeds this duration (even with output).
    pub total: Option<Duration>,
    /// After any output, abort if no new bytes arrive within this duration
    /// (background daemons holding the channel, stuck interactive waits, …).
    pub idle_after_output: Option<Duration>,
    /// Abort when output looks like an interactive password prompt (AI cannot type).
    pub abort_on_interactive_password: bool,
}

/// Once the remote process has sent ExitStatus, wait at most this long for
/// Close/Eof (orphaned writers from `cmd &` must not hold the AI tool open).
const POST_EXIT_DRAIN: Duration = Duration::from_secs(5);

fn next_limit_sleep(
    saw_output: bool,
    first_deadline: Option<Instant>,
    total_deadline: Option<Instant>,
    idle_deadline: Option<Instant>,
) -> Option<Duration> {
    let now = Instant::now();
    let mut wait: Option<Duration> = None;
    if !saw_output {
        if let Some(d) = first_deadline {
            wait = Some(d.saturating_duration_since(now));
        }
    } else if let Some(d) = idle_deadline {
        wait = Some(d.saturating_duration_since(now));
    }
    if let Some(d) = total_deadline {
        let rem = d.saturating_duration_since(now);
        wait = Some(match wait {
            Some(w) => w.min(rem),
            None => rem,
        });
    }
    wait
}

fn idle_deadline_for(
    saw_output: bool,
    exit_at: Option<Instant>,
    last_output_at: Instant,
    limits: &ExecCaptureLimits,
) -> Option<Instant> {
    if let Some(at) = exit_at {
        let drain = limits
            .idle_after_output
            .map(|d| d.min(POST_EXIT_DRAIN))
            .unwrap_or(POST_EXIT_DRAIN);
        return Some(at + drain);
    }
    if saw_output {
        return limits.idle_after_output.map(|d| last_output_at + d);
    }
    None
}

fn should_abort_for_password_prompt(
    limits: &ExecCaptureLimits,
    stdout: &str,
    stderr: &str,
) -> bool {
    if !limits.abort_on_interactive_password {
        return false;
    }
    let combined = format!("{stdout}\n{stderr}");
    preview_sudo::looks_like_interactive_password_prompt(&combined)
        || preview_sudo::looks_like_sudo_password_needed(&combined)
}

/// Capture remote stdout/stderr/exit without treating non-zero as hard failure.
/// AI tools need this: `grep` with no match exits 1 and is still a valid result.
pub async fn exec_command_capture(
    handle: &Arc<Mutex<client::Handle<ClientHandler>>>,
    command: &str,
    on_output: Option<ExecOutputCallback>,
) -> AppResult<(String, String, u32)> {
    let (stdout, stderr, code, _timed_out) =
        exec_command_capture_with_limits(handle, command, on_output, ExecCaptureLimits::default())
            .await?;
    Ok((stdout, stderr, code))
}

/// Like [`exec_command_capture`], with optional first-byte / idle / total timeouts.
/// On timeout: closes the exec channel and returns `timed_out=true`, exit code 124
/// (unless an exit status already arrived — then return that code without timed_out).
pub async fn exec_command_capture_with_limits(
    handle: &Arc<Mutex<client::Handle<ClientHandler>>>,
    command: &str,
    on_output: Option<ExecOutputCallback>,
    limits: ExecCaptureLimits,
) -> AppResult<(String, String, u32, bool)> {
    let mut channel = {
        let handle_guard = handle.lock().await;
        handle_guard
            .channel_open_session()
            .await
            .map_err(AppError::from)?
    };

    channel.exec(true, command).await.map_err(AppError::from)?;

    let mut stdout = String::new();
    let mut stderr = String::new();
    let mut exit_status: Option<u32> = None;
    let mut exit_at: Option<Instant> = None;
    let mut saw_output = false;
    let started = Instant::now();
    let mut last_output_at = started;
    let first_deadline = limits.first_output.map(|d| started + d);
    let total_deadline = limits.total.map(|d| started + d);

    loop {
        let idle_deadline = idle_deadline_for(saw_output, exit_at, last_output_at, &limits);
        let sleep_for = next_limit_sleep(saw_output, first_deadline, total_deadline, idle_deadline);
        if let Some(dur) = sleep_for {
            if dur.is_zero() {
                let _ = channel.close().await;
                if let Some(code) = exit_status {
                    return Ok((stdout, stderr, code, false));
                }
                return Ok((stdout, stderr, 124, true));
            }
            tokio::select! {
                msg = channel.wait() => {
                    match msg {
                        Some(ChannelMsg::Data { data }) => {
                            let text = String::from_utf8_lossy(data.as_ref());
                            emit_exec_chunk(on_output.as_ref(), "stdout", &text);
                            if !text.is_empty() {
                                saw_output = true;
                                last_output_at = Instant::now();
                            }
                            stdout.push_str(&text);
                            if should_abort_for_password_prompt(&limits, &stdout, &stderr) {
                                let _ = channel.close().await;
                                return Ok((stdout, stderr, 126, false));
                            }
                        }
                        Some(ChannelMsg::ExtendedData { data, .. }) => {
                            let text = String::from_utf8_lossy(data.as_ref());
                            emit_exec_chunk(on_output.as_ref(), "stderr", &text);
                            if !text.is_empty() {
                                saw_output = true;
                                last_output_at = Instant::now();
                            }
                            stderr.push_str(&text);
                            if should_abort_for_password_prompt(&limits, &stdout, &stderr) {
                                let _ = channel.close().await;
                                return Ok((stdout, stderr, 126, false));
                            }
                        }
                        Some(ChannelMsg::ExitStatus { exit_status: code }) => {
                            exit_status = Some(code);
                            exit_at = Some(Instant::now());
                        }
                        Some(ChannelMsg::Eof) => {}
                        Some(ChannelMsg::Close) | None => break,
                        _ => {}
                    }
                }
                _ = sleep(dur) => {
                    let _ = channel.close().await;
                    if let Some(code) = exit_status {
                        return Ok((stdout, stderr, code, false));
                    }
                    return Ok((stdout, stderr, 124, true));
                }
            }
        } else {
            match channel.wait().await {
                Some(ChannelMsg::Data { data }) => {
                    let text = String::from_utf8_lossy(data.as_ref());
                    emit_exec_chunk(on_output.as_ref(), "stdout", &text);
                    if !text.is_empty() {
                        saw_output = true;
                        last_output_at = Instant::now();
                    }
                    stdout.push_str(&text);
                    if should_abort_for_password_prompt(&limits, &stdout, &stderr) {
                        let _ = channel.close().await;
                        return Ok((stdout, stderr, 126, false));
                    }
                }
                Some(ChannelMsg::ExtendedData { data, .. }) => {
                    let text = String::from_utf8_lossy(data.as_ref());
                    emit_exec_chunk(on_output.as_ref(), "stderr", &text);
                    if !text.is_empty() {
                        saw_output = true;
                        last_output_at = Instant::now();
                    }
                    stderr.push_str(&text);
                    if should_abort_for_password_prompt(&limits, &stdout, &stderr) {
                        let _ = channel.close().await;
                        return Ok((stdout, stderr, 126, false));
                    }
                }
                Some(ChannelMsg::ExitStatus { exit_status: code }) => {
                    exit_status = Some(code);
                    exit_at = Some(Instant::now());
                }
                Some(ChannelMsg::Eof) => {}
                Some(ChannelMsg::Close) | None => break,
                _ => {}
            }
        }
    }

    match exit_status {
        Some(code) => Ok((stdout, stderr, code, false)),
        None => {
            let detail = if !stderr.trim().is_empty() {
                stderr.trim()
            } else {
                stdout.trim()
            };
            if detail.is_empty() {
                Err(AppError::msg("远程命令未返回退出状态"))
            } else {
                Err(AppError::msg(format!("远程命令失败: {detail}")))
            }
        }
    }
}

#[cfg(test)]
mod capture_limit_tests {
    use super::next_limit_sleep;
    use std::time::{Duration, Instant};

    #[test]
    fn first_output_deadline_when_silent() {
        let start = Instant::now();
        let d = next_limit_sleep(
            false,
            Some(start + Duration::from_secs(45)),
            Some(start + Duration::from_secs(7200)),
            None,
        );
        assert!(d.is_some());
        assert!(d.unwrap() <= Duration::from_secs(45));
    }

    #[test]
    fn after_output_idle_applies_before_total() {
        let start = Instant::now();
        let d = next_limit_sleep(
            true,
            Some(start + Duration::from_secs(45)),
            Some(start + Duration::from_secs(7200)),
            Some(start + Duration::from_secs(60)),
        );
        assert!(d.is_some());
        assert!(d.unwrap() <= Duration::from_secs(60));
    }

    #[test]
    fn post_exit_drain_shorter_than_full_idle() {
        use super::{idle_deadline_for, ExecCaptureLimits, POST_EXIT_DRAIN};
        let now = Instant::now();
        let limits = ExecCaptureLimits {
            first_output: Some(Duration::from_secs(45)),
            total: Some(Duration::from_secs(7200)),
            idle_after_output: Some(Duration::from_secs(60)),
            abort_on_interactive_password: true,
        };
        let deadline = idle_deadline_for(true, Some(now), now, &limits).expect("deadline");
        let wait = deadline.saturating_duration_since(now);
        assert!(wait <= POST_EXIT_DRAIN);
        assert!(wait > Duration::from_secs(0));
    }

    #[test]
    fn without_exit_uses_full_idle() {
        use super::{idle_deadline_for, ExecCaptureLimits};
        let now = Instant::now();
        let limits = ExecCaptureLimits {
            first_output: None,
            total: None,
            idle_after_output: Some(Duration::from_secs(60)),
            abort_on_interactive_password: false,
        };
        let deadline = idle_deadline_for(true, None, now, &limits).expect("deadline");
        let wait = deadline.saturating_duration_since(now);
        assert!(wait <= Duration::from_secs(60));
        assert!(wait > Duration::from_secs(50));
    }

    #[test]
    fn after_output_without_idle_only_total() {
        let start = Instant::now();
        let d = next_limit_sleep(
            true,
            Some(start + Duration::from_secs(45)),
            Some(start + Duration::from_secs(10)),
            None,
        );
        assert!(d.is_some());
        assert!(d.unwrap() <= Duration::from_secs(10));
    }
}

pub async fn exec_command(
    handle: &Arc<Mutex<client::Handle<ClientHandler>>>,
    command: &str,
) -> AppResult<String> {
    let (stdout, stderr, code) = exec_command_capture(handle, command, None).await?;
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

pub async fn open_transfer_connection(
    request: &SshConnectRequest,
    cancel: Option<&std::sync::atomic::AtomicBool>,
) -> AppResult<TransferConnection> {
    use crate::transfer::{check_cancel, CANCELLED_MSG, CANCEL_POLL_MS};
    use std::sync::atomic::Ordering;
    use std::time::Duration;

    check_cancel(cancel)?;

    let connect = async {
        let (mut handle, _fp) = connect_ssh_transport(
            &request.host,
            request.port,
            &request.username,
            RemoteForwardRoutes::new(),
        )
        .await?;
        authenticate_handle(&mut handle, request).await?;
        Ok::<_, AppError>(Arc::new(Mutex::new(handle)))
    };

    let handle = if let Some(flag) = cancel {
        async fn wait_for_cancel_flag(flag: &std::sync::atomic::AtomicBool) {
            loop {
                if flag.load(Ordering::SeqCst) {
                    return;
                }
                tokio::time::sleep(Duration::from_millis(CANCEL_POLL_MS)).await;
            }
        }

        tokio::select! {
            result = connect => result?,
            () = wait_for_cancel_flag(flag) => {
                return Err(AppError::msg(CANCELLED_MSG));
            }
        }
    } else {
        connect.await?
    };

    Ok(TransferConnection { handle })
}

impl SshSession {
    pub async fn connect(
        app: AppHandle,
        id: String,
        request: SshConnectRequest,
        cols: u16,
        rows: u16,
    ) -> AppResult<(Self, Option<probe::ServerOsProfile>)> {
        let remote_routes = RemoteForwardRoutes::new();
        let (mut handle, host_fingerprint) = connect_ssh_transport(
            &request.host,
            request.port,
            &request.username,
            remote_routes.clone(),
        )
        .await?;

        authenticate_handle(&mut handle, &request).await?;

        let remote_home = default_remote_home(&request.username);
        let remote_home_shared = Arc::new(Mutex::new(remote_home.clone()));
        let remote_cwd = Arc::new(Mutex::new(remote_home.clone()));
        let handle = Arc::new(Mutex::new(handle));
        let shell_dead = Arc::new(AtomicBool::new(false));

        let mut session = Self {
            info: SessionInfo {
                id: id.clone(),
                title: request
                    .session_title
                    .as_ref()
                    .map(|s| s.trim())
                    .filter(|s| !s.is_empty())
                    .map(|s| s.to_string())
                    .unwrap_or_else(|| format!("{}@{}", request.username, request.host)),
                kind: SessionKind::Ssh,
                remote_home: Some(remote_home.clone()),
                server_id: Some(format!(
                    "{}@{}:{}",
                    request.username, request.host, request.port
                )),
                os_id: None,
                os_name: None,
                host_fingerprint,
            },
            connect_request: request,
            handle: handle.clone(),
            remote_home: remote_home.clone(),
            remote_home_shared: remote_home_shared.clone(),
            remote_cwd: remote_cwd.clone(),
            sftp_cache: sftp::new_sftp_cache(),
            input_tx: mpsc::unbounded_channel().0, // placeholder, replaced by spawn_shell_loop
            resize_tx: mpsc::unbounded_channel().0,
            shutdown_tx: watch::channel(false).0,
            shell_dead: shell_dead.clone(),
            remote_routes,
        };

        session.spawn_shell_loop(
            app,
            id,
            handle,
            remote_home_shared,
            remote_cwd,
            shell_dead,
            cols,
            rows,
        );

        Ok((session, None))
    }

    pub async fn update_metadata(
        &mut self,
        remote_home: String,
        os_profile: Option<probe::ServerOsProfile>,
    ) {
        let previous_home = self.remote_home.clone();
        let default_guess = default_remote_home(&self.connect_request.username);
        {
            let mut cwd = self.remote_cwd.lock().await;
            if *cwd == previous_home || *cwd == default_guess {
                *cwd = remote_home.clone();
            } else {
                let remapped = remap_home_prefix(&cwd, &previous_home, &remote_home);
                let remapped = remap_home_prefix(&remapped, &default_guess, &remote_home);
                *cwd = remapped;
            }
        }
        self.remote_home = remote_home.clone();
        *self.remote_home_shared.lock().await = remote_home.clone();
        self.info.remote_home = Some(remote_home);
        if let Some(ref os) = os_profile {
            self.info.os_id = Some(os.os_id.clone());
            self.info.os_name = os.os_name.clone();
        }
    }

    fn spawn_shell_loop(
        &mut self,
        app: AppHandle,
        session_id: String,
        handle: Arc<Mutex<client::Handle<ClientHandler>>>,
        remote_home: Arc<Mutex<String>>,
        remote_cwd: Arc<Mutex<String>>,
        shell_dead: Arc<AtomicBool>,
        cols: u16,
        rows: u16,
    ) {
        let _ = self.shutdown_tx.send(true);

        let (input_tx, input_rx) = mpsc::unbounded_channel();
        let (resize_tx, resize_rx) = mpsc::unbounded_channel();
        let (shutdown_tx, shutdown_rx) = watch::channel(false);

        self.input_tx = input_tx;
        self.resize_tx = resize_tx;
        self.shutdown_tx = shutdown_tx;
        self.shell_dead.store(false, Ordering::SeqCst);

        let app_clone = app.clone();
        let shutdown_done = shutdown_rx.clone();

        tokio::spawn(async move {
            let result = run_shell_loop(
                app_clone.clone(),
                session_id.clone(),
                handle,
                remote_home,
                remote_cwd,
                input_rx,
                resize_rx,
                shutdown_rx,
                cols,
                rows,
            )
            .await;

            if *shutdown_done.borrow() {
                return;
            }

            shell_dead.store(true, Ordering::SeqCst);
            let _ = app_clone.emit(
                "session-disconnected",
                SessionLifecyclePayload {
                    session_id: session_id.clone(),
                },
            );
            if let Err(err) = result {
                log::error!("SSH shell loop ended: {err}");
            }
        });
    }

    pub async fn reconnect(&mut self, app: AppHandle, cols: u16, rows: u16) -> AppResult<()> {
        SessionManager::emit_terminal_message(&app, &self.info.id, "TW_STATUS:RECONNECTING");

        let _ = self.shutdown_tx.send(true);
        sleep(Duration::from_millis(150)).await;

        let (mut handle, host_fingerprint) = connect_ssh_transport(
            &self.connect_request.host,
            self.connect_request.port,
            &self.connect_request.username,
            self.remote_routes.clone(),
        )
        .await?;
        authenticate_handle(&mut handle, &self.connect_request).await?;
        *self.handle.lock().await = handle;
        self.info.host_fingerprint = host_fingerprint;

        self.spawn_shell_loop(
            app,
            self.info.id.clone(),
            self.handle.clone(),
            self.remote_home_shared.clone(),
            self.remote_cwd.clone(),
            self.shell_dead.clone(),
            cols,
            rows,
        );
        Ok(())
    }

    pub fn is_shell_dead(&self) -> bool {
        self.shell_dead.load(Ordering::SeqCst)
    }

    pub fn info(&self) -> SessionInfo {
        self.info.clone()
    }

    pub fn handle(&self) -> Arc<Mutex<client::Handle<ClientHandler>>> {
        self.handle.clone()
    }

    pub fn remote_routes(&self) -> RemoteForwardRoutes {
        self.remote_routes.clone()
    }

    pub async fn current_remote_cwd(&self) -> String {
        self.remote_cwd.lock().await.clone()
    }

    pub async fn probe_path_kind(&self, path: &str) -> AppResult<&'static str> {
        let resolved = self.resolve_remote_path(path).await?;
        if sftp::is_remote_directory(&self.handle, &resolved).await? {
            Ok("directory")
        } else {
            Ok("file")
        }
    }

    pub fn snapshot(&self) -> SshSessionSnapshot {
        SshSessionSnapshot {
            handle: self.handle.clone(),
            remote_cwd: self.remote_cwd.clone(),
            sftp_cache: self.sftp_cache.clone(),
            info: self.info.clone(),
            connect_request: self.connect_request.clone(),
        }
    }

    pub fn write_input(&self, data: &str) -> AppResult<()> {
        if self.shell_dead.load(Ordering::SeqCst) {
            return Err(AppError::code("ERR_SSH_DISCONNECTED"));
        }
        self.input_tx
            .send(data.as_bytes().to_vec())
            .map_err(|_| AppError::code("ERR_SSH_DISCONNECTED"))
    }

    pub fn resize(&self, cols: u16, rows: u16) -> AppResult<()> {
        self.resize_tx
            .send((cols, rows))
            .map_err(|e| AppError::msg(e.to_string()))
    }

    pub fn close(&mut self) -> AppResult<()> {
        let _ = self.shutdown_tx.send(true);
        Ok(())
    }

    pub async fn upload_files(
        &self,
        app: AppHandle,
        request: UploadFilesRequest,
        transfer_id: &str,
        cancel: Option<std::sync::Arc<std::sync::atomic::AtomicBool>>,
    ) -> AppResult<Vec<UploadFileResult>> {
        self.snapshot()
            .upload_files(app, request, transfer_id, cancel)
            .await
    }

    pub async fn resolve_remote_path(&self, remote_path: &str) -> AppResult<String> {
        self.snapshot().resolve_remote_path(remote_path).await
    }

    pub async fn enter_remote_directory(&mut self, remote_path: &str) -> AppResult<()> {
        let Some(cd_target) = normalize_remote_path_input(remote_path) else {
            self.write_input("ls -F\r")?;
            return Ok(());
        };
        if cd_target == "." {
            self.write_input("ls -F\r")?;
            return Ok(());
        }

        let resolved = self.resolve_remote_path(&cd_target).await?;
        let (cd_target, resolved) = match sftp::remote_path_kind(&self.handle(), &resolved).await? {
            Some(true) => (cd_target, resolved),
            Some(false) => {
                return Err(AppError::msg(format!("Not a directory: {resolved}")));
            }
            None => {
                // Soft-wrap recovery sometimes inserts a space mid-segment
                // (`droi` + `d_sample` → `droi d_sample`). Retry without those.
                let repaired = repair_soft_wrap_spaces(&cd_target);
                if repaired != cd_target {
                    let repaired_resolved = self.resolve_remote_path(&repaired).await?;
                    match sftp::remote_path_kind(&self.handle(), &repaired_resolved).await? {
                        Some(true) => (repaired, repaired_resolved),
                        _ => {
                            return Err(AppError::msg(format!("No such file: {resolved}")));
                        }
                    }
                } else {
                    return Err(AppError::msg(format!("No such file: {resolved}")));
                }
            }
        };

        let cmd = format!(
            "cd {} && ls -F\r",
            crate::shell::shell_cd_argument(&cd_target)
        );
        self.write_input(&cmd)?;
        *self.remote_cwd.lock().await = resolved;
        Ok(())
    }

    pub async fn download_file(
        &self,
        app: AppHandle,
        request: DownloadFileRequest,
        transfer_id: &str,
        cancel: Option<std::sync::Arc<std::sync::atomic::AtomicBool>>,
    ) -> AppResult<String> {
        self.snapshot()
            .download_file(app, request, transfer_id, cancel)
            .await
    }

    pub async fn download_directory(
        &self,
        app: AppHandle,
        request: DownloadFileRequest,
        transfer_id: &str,
        cancel: Option<std::sync::Arc<std::sync::atomic::AtomicBool>>,
    ) -> AppResult<String> {
        self.snapshot()
            .download_directory(app, request, transfer_id, cancel)
            .await
    }

    pub async fn exec_command(&self, command: &str) -> AppResult<String> {
        exec_command(&self.handle, command).await
    }
}

impl SshSessionSnapshot {
    pub fn handle(&self) -> Arc<Mutex<client::Handle<ClientHandler>>> {
        self.handle.clone()
    }

    pub fn sftp_cache(&self) -> &sftp::SharedSftpCache {
        &self.sftp_cache
    }

    pub async fn current_remote_cwd(&self) -> String {
        self.remote_cwd.lock().await.clone()
    }

    pub fn session_id(&self) -> String {
        self.info.id.clone()
    }

    pub fn connect_request(&self) -> &SshConnectRequest {
        &self.connect_request
    }

    pub async fn upload_files(
        &self,
        app: AppHandle,
        request: UploadFilesRequest,
        transfer_id: &str,
        cancel: Option<std::sync::Arc<std::sync::atomic::AtomicBool>>,
    ) -> AppResult<Vec<UploadFileResult>> {
        let mut remote_dir = match request.remote_dir.filter(|d| !d.is_empty()) {
            Some(dir) => dir,
            None => self.remote_cwd.lock().await.clone(),
        };

        let transfer = open_transfer_connection(&self.connect_request, cancel.as_deref()).await?;
        let handle = transfer.handle();

        // Expand ~ with the transfer connection's real $HOME (not a stale guess).
        let live_home = {
            let guard = handle.lock().await;
            sftp::resolve_remote_home(&guard).await?
        };
        let session_home = self
            .info
            .remote_home
            .clone()
            .unwrap_or_else(|| live_home.clone());
        let guess_home = default_remote_home(&self.connect_request.username);

        if remote_dir == "~" {
            remote_dir = live_home.clone();
        } else if let Some(rest) = remote_dir.strip_prefix("~/") {
            remote_dir = format!("{}/{rest}", live_home.trim_end_matches('/'));
        } else if remote_dir.starts_with('/') {
            remote_dir = remap_home_prefix(&remote_dir, &guess_home, &live_home);
            remote_dir = remap_home_prefix(&remote_dir, &session_home, &live_home);
        } else {
            // Relative path: resolve against tracked cwd, then remap home prefixes.
            remote_dir = self.resolve_remote_path(&remote_dir).await?;
            remote_dir = remap_home_prefix(&remote_dir, &guess_home, &live_home);
            remote_dir = remap_home_prefix(&remote_dir, &session_home, &live_home);
        }
        if remote_dir.is_empty() {
            remote_dir = live_home;
        }

        // Keep session tracking aligned with what we verified.
        *self.remote_cwd.lock().await = remote_dir.clone();

        // Fail early with a clear path if the destination is missing.
        match sftp::remote_path_kind(&handle, &remote_dir).await {
            Ok(Some(true)) => {}
            Ok(Some(false)) => {
                return Err(AppError::msg(format!(
                    "Remote path is not a directory: {remote_dir}"
                )));
            }
            Ok(None) => {
                return Err(AppError::msg(format!(
                    "Remote directory not found: {remote_dir}"
                )));
            }
            Err(err) => return Err(err),
        }

        let session_id = self.info.id.clone();
        let mut results = Vec::new();
        let sudo_password = request.sudo_password.clone();

        for local_path in request.local_paths {
            let local = PathBuf::from(&local_path);
            if !local.exists() {
                return Err(AppError::msg(format!("Local file not found: {local_path}")));
            }

            let file_name = local
                .file_name()
                .and_then(|n| n.to_str())
                .ok_or_else(|| AppError::msg("Invalid file name"))?;
            let remote_path = format!("{}/{}", remote_dir.trim_end_matches('/'), file_name);

            let total = std::fs::metadata(&local)?.len();
            let app_progress = app.clone();
            let sid = session_id.clone();
            let tid = transfer_id.to_string();
            let fname = file_name.to_string();

            match sftp::upload_file(
                &handle,
                &local,
                &remote_path,
                cancel.clone(),
                move |transferred| {
                    let _ = app_progress.emit(
                        "transfer-progress",
                        TransferProgressPayload {
                            transfer_id: tid.clone(),
                            session_id: sid.clone(),
                            filename: fname.clone(),
                            transferred,
                            total,
                            direction: "upload".to_string(),
                            method: None,
                            destination_path: None,
                        },
                    );
                },
            )
            .await
            {
                Ok(()) => {}
                Err(err) if err.is_cancelled() => {
                    let _ = sftp::remove_remote_file(&handle, &remote_path).await;
                    return Err(err);
                }
                Err(err) if preview_sudo::is_permission_denied(&err) => {
                    let app_sudo = app.clone();
                    let sid_sudo = session_id.clone();
                    let tid_sudo = transfer_id.to_string();
                    let fname_sudo = file_name.to_string();
                    let dest_sudo = remote_path.clone();
                    preview_sudo::install_remote_file_via_sudo(
                        &handle,
                        &local,
                        &remote_path,
                        sudo_password.as_deref(),
                        cancel.clone(),
                        move |transferred| {
                            let _ = app_sudo.emit(
                                "transfer-progress",
                                TransferProgressPayload {
                                    transfer_id: tid_sudo.clone(),
                                    session_id: sid_sudo.clone(),
                                    filename: fname_sudo.clone(),
                                    transferred,
                                    total,
                                    direction: "upload".to_string(),
                                    method: Some("sudo".to_string()),
                                    destination_path: Some(dest_sudo.clone()),
                                },
                            );
                        },
                    )
                    .await?;
                }
                Err(err) => {
                    return Err(err);
                }
            }

            results.push(UploadFileResult {
                filename: file_name.to_string(),
                remote_path,
                local_path,
            });
        }

        Ok(results)
    }

    pub async fn resolve_remote_path(&self, remote_path: &str) -> AppResult<String> {
        let path = normalize_remote_path_input(remote_path)
            .ok_or_else(|| AppError::msg("Path is empty"))?;

        let home = self
            .info
            .remote_home
            .clone()
            .unwrap_or_else(|| "/".to_string());

        if path.starts_with("~/") {
            return Ok(format!("{}/{}", home.trim_end_matches('/'), &path[2..]));
        }
        if path == "~" {
            return Ok(home);
        }
        if path.starts_with('/') {
            return Ok(path);
        }
        if path == ".." {
            let cwd = self.remote_cwd.lock().await.clone();
            let trimmed = cwd.trim_end_matches('/');
            if trimmed.is_empty() || trimmed == "/" {
                return Ok("/".to_string());
            }
            if let Some((parent, _)) = trimmed.rsplit_once('/') {
                return Ok(if parent.is_empty() {
                    "/".to_string()
                } else {
                    parent.to_string()
                });
            }
            return Ok("/".to_string());
        }

        let cwd = self.remote_cwd.lock().await.clone();
        Ok(format!("{}/{}", cwd.trim_end_matches('/'), path))
    }

    pub async fn download_file(
        &self,
        app: AppHandle,
        request: DownloadFileRequest,
        transfer_id: &str,
        cancel: Option<std::sync::Arc<std::sync::atomic::AtomicBool>>,
    ) -> AppResult<String> {
        let remote_path = self.resolve_remote_path(&request.remote_path).await?;

        let file_name = Path::new(&remote_path)
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("download.bin");

        let local_path = if let Some(path) = request.local_path {
            path
        } else {
            let download_dir = crate::session::default_download_dir()?;
            std::fs::create_dir_all(&download_dir)?;
            format!("{download_dir}/{file_name}")
        };

        let local = PathBuf::from(&local_path);
        if let Some(parent) = local.parent() {
            std::fs::create_dir_all(parent)?;
        }

        let transfer = open_transfer_connection(&self.connect_request, cancel.as_deref()).await?;
        let handle = transfer.handle();
        let session_id = self.info.id.clone();
        let fname = file_name.to_string();
        let tid = transfer_id.to_string();
        let sudo_password = request.sudo_password.clone();

        match preview_sudo::download_remote_file_with_sudo(
            &handle,
            &remote_path,
            &local,
            sudo_password.as_deref(),
            cancel,
            move |transferred, total| {
                let _ = app.emit(
                    "transfer-progress",
                    TransferProgressPayload {
                        transfer_id: tid.clone(),
                        session_id: session_id.clone(),
                        filename: fname.clone(),
                        transferred,
                        total,
                        direction: "download".to_string(),
                        method: None,
                        destination_path: None,
                    },
                );
            },
        )
        .await
        {
            Ok(()) => Ok(local_path),
            Err(err) if err.is_cancelled() => {
                let _ = tokio::fs::remove_file(&local).await;
                Err(err)
            }
            Err(err) => Err(err),
        }
    }

    pub async fn download_directory(
        &self,
        app: AppHandle,
        request: DownloadFileRequest,
        transfer_id: &str,
        cancel: Option<std::sync::Arc<std::sync::atomic::AtomicBool>>,
    ) -> AppResult<String> {
        let remote_path = self.resolve_remote_path(&request.remote_path).await?;
        if !sftp::is_remote_directory(&self.handle, &remote_path).await? {
            return Err(AppError::msg("请选择目录"));
        }

        let dir_name = Path::new(&remote_path)
            .file_name()
            .and_then(|n| n.to_str())
            .unwrap_or("folder");

        let local_path = if let Some(path) = request.local_path {
            path
        } else {
            let download_dir = crate::session::default_download_dir()?;
            std::fs::create_dir_all(&download_dir)?;
            format!("{download_dir}/{dir_name}.tar.gz")
        };

        let local = PathBuf::from(&local_path);
        if let Some(parent) = local.parent() {
            std::fs::create_dir_all(parent)?;
        }

        let transfer = open_transfer_connection(&self.connect_request, cancel.as_deref()).await?;
        let handle = transfer.handle();
        let session_id = self.info.id.clone();
        let archive_name = format!("{dir_name}.tar.gz");
        let tid = transfer_id.to_string();
        let sudo_password = request.sudo_password.clone();

        match preview_sudo::download_remote_directory_with_sudo(
            &handle,
            &remote_path,
            &local,
            sudo_password.as_deref(),
            cancel,
            move |transferred, total| {
                let _ = app.emit(
                    "transfer-progress",
                    TransferProgressPayload {
                        transfer_id: tid.clone(),
                        session_id: session_id.clone(),
                        filename: archive_name.clone(),
                        transferred,
                        total,
                        direction: "download".to_string(),
                        method: None,
                        destination_path: None,
                    },
                );
            },
        )
        .await
        {
            Ok(()) => Ok(local_path),
            Err(err) if err.is_cancelled() => {
                let _ = tokio::fs::remove_file(&local).await;
                Err(err)
            }
            Err(err) => Err(err),
        }
    }
}

async fn open_shell_channel(
    handle: &Arc<Mutex<client::Handle<ClientHandler>>>,
    cols: u16,
    rows: u16,
) -> AppResult<russh::Channel<client::Msg>> {
    let channel = {
        let handle_guard = handle.lock().await;
        handle_guard.channel_open_session().await?
    };

    channel
        .request_pty(
            false,
            "xterm-256color",
            u32::from(cols),
            u32::from(rows),
            0,
            0,
            &[],
        )
        .await?;
    channel.request_shell(false).await?;
    Ok(channel)
}

async fn run_shell_loop(
    app: AppHandle,
    session_id: String,
    handle: Arc<Mutex<client::Handle<ClientHandler>>>,
    remote_home: Arc<Mutex<String>>,
    remote_cwd: Arc<Mutex<String>>,
    mut input_rx: mpsc::UnboundedReceiver<Vec<u8>>,
    mut resize_rx: mpsc::UnboundedReceiver<(u16, u16)>,
    mut shutdown_rx: watch::Receiver<bool>,
    cols: u16,
    rows: u16,
) -> AppResult<()> {
    let mut cols = cols;
    let mut rows = rows;
    let mut reconnected = false;
    // Keystrokes arrive one chunk at a time; buffer until Enter so `cd` tracking works.
    let input_line_buf = Arc::new(Mutex::new(String::new()));

    loop {
        if *shutdown_rx.borrow() {
            break;
        }

        let mut channel = match open_shell_channel(&handle, cols, rows).await {
            Ok(channel) => channel,
            Err(err) => {
                log::error!("Failed to open SSH shell for {session_id}: {err}");
                crate::session::SessionManager::emit_terminal_message(
                    &app,
                    &session_id,
                    "TW_STATUS:DISCONNECTED",
                );
                break;
            }
        };

        if reconnected {
            let cwd = remote_cwd.lock().await.clone();
            let home = remote_home.lock().await.clone();
            if cwd != home {
                let cd_cmd = format!("cd {}\r", crate::shell::shell_cd_argument(&cwd));
                if channel
                    .data(Cursor::new(cd_cmd.into_bytes()))
                    .await
                    .is_err()
                {
                    continue;
                }
            }
        }

        let should_reconnect = run_single_shell(
            &app,
            &session_id,
            &remote_home,
            &remote_cwd,
            &input_line_buf,
            &mut channel,
            &mut input_rx,
            &mut resize_rx,
            &mut cols,
            &mut rows,
            &mut shutdown_rx,
        )
        .await;

        if *shutdown_rx.borrow() {
            break;
        }

        if should_reconnect {
            reconnected = true;
            crate::session::SessionManager::emit_terminal_message(
                &app,
                &session_id,
                "TW_STATUS:SHELL_RECONNECTING",
            );
            sleep(Duration::from_millis(300)).await;
            continue;
        }

        break;
    }

    Ok(())
}

async fn run_single_shell(
    app: &AppHandle,
    session_id: &str,
    remote_home: &Arc<Mutex<String>>,
    remote_cwd: &Arc<Mutex<String>>,
    input_line_buf: &Arc<Mutex<String>>,
    channel: &mut russh::Channel<client::Msg>,
    input_rx: &mut mpsc::UnboundedReceiver<Vec<u8>>,
    resize_rx: &mut mpsc::UnboundedReceiver<(u16, u16)>,
    cols: &mut u16,
    rows: &mut u16,
    shutdown_rx: &mut watch::Receiver<bool>,
) -> bool {
    loop {
        if *shutdown_rx.borrow() {
            return false;
        }

        tokio::select! {
            biased;
            changed = shutdown_rx.changed() => {
                if changed.is_err() || *shutdown_rx.borrow() {
                    return false;
                }
            }
            Some(data) = input_rx.recv() => {
                update_cwd_from_input(remote_cwd, remote_home, input_line_buf, &data).await;
                if channel.data(Cursor::new(data)).await.is_err() {
                    return true;
                }
            }
            Some((new_cols, new_rows)) = resize_rx.recv() => {
                *cols = new_cols;
                *rows = new_rows;
                if channel
                    .window_change(u32::from(new_cols), u32::from(new_rows), 0, 0)
                    .await
                    .is_err()
                {
                    return true;
                }
            }
            msg = channel.wait() => {
                match msg {
                    Some(ChannelMsg::Data { data }) => {
                        let text = String::from_utf8_lossy(&data).to_string();
                        update_cwd_from_output(remote_cwd, &text).await;
                        let _ = app.emit(
                            "terminal-output",
                            TerminalOutputPayload {
                                session_id: session_id.to_string(),
                                data: text,
                            },
                        );
                    }
                    Some(ChannelMsg::ExitStatus { .. })
                    | Some(ChannelMsg::Close)
                    | Some(ChannelMsg::Eof)
                    | None => {
                        return true;
                    }
                    _ => {}
                }
            }
        }
    }
}

async fn update_cwd_from_input(
    remote_cwd: &Arc<Mutex<String>>,
    remote_home: &Arc<Mutex<String>>,
    line_buf: &Arc<Mutex<String>>,
    data: &[u8],
) {
    let text = String::from_utf8_lossy(data);
    let mut pending_cmds = Vec::new();
    {
        let mut buf = line_buf.lock().await;
        let mut escape = false;
        for ch in text.chars() {
            if escape {
                // Skip CSI / SS3 sequences from arrows, etc.
                if ch.is_ascii_alphabetic() || ch == '~' {
                    escape = false;
                }
                continue;
            }
            match ch {
                '\u{1b}' => {
                    escape = true;
                }
                '\r' | '\n' => {
                    let cmd = buf.trim().to_string();
                    buf.clear();
                    if !cmd.is_empty() {
                        pending_cmds.push(cmd);
                    }
                }
                '\u{7f}' | '\u{08}' => {
                    buf.pop();
                }
                '\u{15}' | '\u{03}' => {
                    // Ctrl-U / Ctrl-C
                    buf.clear();
                }
                c if !c.is_control() => {
                    buf.push(c);
                }
                _ => {}
            }
        }
    }

    for cmd in pending_cmds {
        apply_cwd_command(remote_cwd, remote_home, &cmd).await;
    }
}

async fn apply_cwd_command(
    remote_cwd: &Arc<Mutex<String>>,
    remote_home: &Arc<Mutex<String>>,
    cmd: &str,
) {
    let home = remote_home.lock().await.clone();
    if cmd == "cd" {
        *remote_cwd.lock().await = home;
        return;
    }
    if let Some(rest) = cmd.strip_prefix("cd ") {
        let target = rest.trim().trim_matches(|c| c == '\'' || c == '"');
        let mut cwd = remote_cwd.lock().await;
        apply_cd_target(&mut cwd, &home, target);
    }
}

fn apply_cd_target(cwd: &mut String, remote_home: &str, target: &str) {
    if target.is_empty() {
        *cwd = remote_home.to_string();
        return;
    }
    if target.starts_with('/') {
        *cwd = target.to_string();
        return;
    }
    if target == "~" {
        *cwd = remote_home.to_string();
        return;
    }
    if target.starts_with("~/") {
        *cwd = format!("{}/{}", remote_home.trim_end_matches('/'), &target[2..]);
        return;
    }
    if target == ".." {
        let trimmed = cwd.trim_end_matches('/');
        if trimmed.is_empty() || trimmed == "/" {
            *cwd = "/".to_string();
            return;
        }
        if let Some((parent, _)) = trimmed.rsplit_once('/') {
            *cwd = if parent.is_empty() {
                "/".to_string()
            } else {
                parent.to_string()
            };
        } else {
            *cwd = "/".to_string();
        }
        return;
    }
    *cwd = format!(
        "{}/{}",
        cwd.trim_end_matches('/'),
        target.trim_end_matches('/')
    );
}

async fn update_cwd_from_output(_remote_cwd: &Arc<Mutex<String>>, _text: &str) {
    // MVP: rely on cd tracking from input; OSC7 can be added later.
}

fn extract_command(text: &str) -> Option<String> {
    text.split(['\r', '\n'])
        .last()
        .map(str::trim)
        .filter(|line| !line.is_empty())
        .map(|line| line.to_string())
}

pub async fn insert_local_paths(
    sessions: &SessionManager,
    request: InsertLocalPathsRequest,
) -> AppResult<String> {
    let quoted: Vec<String> = request
        .local_paths
        .iter()
        .map(|path| {
            let escaped = path.replace('\\', "\\\\").replace('"', "\\\"");
            format!("\"{escaped}\"")
        })
        .collect();
    let payload = format!("{} ", quoted.join(" "));
    sessions.write_input(&request.session_id, &payload).await?;
    Ok(payload)
}

pub fn emit_transfer_progress(
    app: &AppHandle,
    transfer_id: &str,
    session_id: &str,
    filename: &str,
    transferred: u64,
    total: u64,
    direction: &str,
    method: Option<&str>,
    destination_path: Option<&str>,
) {
    let _ = app.emit(
        "transfer-progress",
        TransferProgressPayload {
            transfer_id: transfer_id.to_string(),
            session_id: session_id.to_string(),
            filename: filename.to_string(),
            transferred,
            total,
            direction: direction.to_string(),
            method: method.map(str::to_string),
            destination_path: destination_path.map(str::to_string),
        },
    );
}

/// Trim whitespace and trailing slashes from remote path input.
/// Inputs that denote filesystem root (`/`, `//`, etc.) normalize to `"/"`.
fn normalize_remote_path_input(remote_path: &str) -> Option<String> {
    let sanitized = sanitize_shell_path(remote_path);
    let trimmed = sanitized.trim();
    if trimmed.is_empty() {
        return None;
    }
    let stripped = trimmed.trim_end_matches('/');
    if stripped.is_empty() {
        Some("/".to_string())
    } else {
        Some(stripped.to_string())
    }
}

/// Remove spaces inserted by soft-wrap join between path-safe characters
/// (`droi` + `d_sample` → `droi d_sample` → `droid_sample`).
/// Callers must prefer the original path when it already exists (real `my dir`).
fn repair_soft_wrap_spaces(path: &str) -> String {
    let chars: Vec<char> = path.chars().collect();
    let mut result = String::with_capacity(path.len());
    let mut i = 0;
    while i < chars.len() {
        if chars[i] == ' '
            && i > 0
            && i + 1 < chars.len()
            && is_path_token_char(chars[i - 1])
            && is_path_token_char(chars[i + 1])
        {
            i += 1;
            continue;
        }
        result.push(chars[i]);
        i += 1;
    }
    result
}

fn is_path_token_char(c: char) -> bool {
    c.is_ascii_alphanumeric() || c == '_' || c == '-' || c == '.'
}

/// Strip shell-style quotes from path segments, e.g. `~/'下载'` → `~/下载`.
fn sanitize_shell_path(path: &str) -> String {
    let trimmed = path.trim();
    if (trimmed.starts_with('\'') && trimmed.ends_with('\''))
        || (trimmed.starts_with('"') && trimmed.ends_with('"'))
    {
        return trimmed[1..trimmed.len() - 1].to_string();
    }

    let mut out = String::with_capacity(trimmed.len());
    let chars: Vec<char> = trimmed.chars().collect();
    let mut i = 0;
    while i < chars.len() {
        if chars[i] == '/' && i + 1 < chars.len() && (chars[i + 1] == '\'' || chars[i + 1] == '"') {
            let quote = chars[i + 1];
            out.push('/');
            i += 2;
            while i < chars.len() && chars[i] != quote {
                out.push(chars[i]);
                i += 1;
            }
            if i < chars.len() {
                i += 1;
            }
            continue;
        }

        if i == 0 && chars[i] == '~' && i + 1 < chars.len() && chars[i + 1] == '/' {
            out.push('~');
            out.push('/');
            i += 2;
            if i < chars.len() && (chars[i] == '\'' || chars[i] == '"') {
                let quote = chars[i];
                i += 1;
                while i < chars.len() && chars[i] != quote {
                    out.push(chars[i]);
                    i += 1;
                }
                if i < chars.len() {
                    i += 1;
                }
            }
            continue;
        }

        out.push(chars[i]);
        i += 1;
    }

    out
}

#[cfg(test)]
mod path_tests {
    use super::{
        expand_proxy_command, normalize_remote_path_input, parse_proxy_command,
        repair_soft_wrap_spaces, sanitize_shell_path, ssh_client_config, ssh_connect_policy,
        SSH_CONNECT_MAX_ATTEMPTS, SSH_CONNECT_TIMEOUT, SSH_PROXY_CONNECT_TIMEOUT,
    };
    #[cfg(unix)]
    use tokio::io::{AsyncReadExt, AsyncWriteExt};

    #[cfg(unix)]
    #[tokio::test]
    async fn proxy_process_stream_bridges_stdin_and_stdout() {
        let mut stream = super::connect_transport_stream("ignored", 22, "user", Some("cat"))
            .await
            .unwrap();
        stream.write_all(b"proxy-stream-check").await.unwrap();
        let mut echoed = [0; 18];
        tokio::time::timeout(
            tokio::time::Duration::from_secs(2),
            stream.read_exact(&mut echoed),
        )
        .await
        .unwrap()
        .unwrap();
        assert_eq!(&echoed, b"proxy-stream-check");
    }

    #[test]
    fn parses_effective_proxy_command_from_ssh_config_output() {
        assert_eq!(
            parse_proxy_command("user testuser\nproxycommand /usr/bin/proxy %h %p\n"),
            Some("/usr/bin/proxy %h %p".to_string())
        );
        assert_eq!(parse_proxy_command("proxycommand none\n"), None);
    }

    #[test]
    fn expands_proxy_command_tokens_with_shell_quoting() {
        assert_eq!(
            expand_proxy_command(
                "proxy %h %p --user %r %%",
                "host; touch /tmp/not-run",
                22,
                "user's name",
            )
            .unwrap(),
            "proxy 'host; touch /tmp/not-run' 22 --user 'user'\\''s name' %"
        );
    }

    #[test]
    fn rejects_unknown_proxy_command_tokens() {
        assert!(expand_proxy_command("proxy %C", "host", 22, "user").is_err());
    }

    #[test]
    fn proxy_connections_wait_for_authentication_without_retries() {
        assert_eq!(ssh_connect_policy(true), (SSH_PROXY_CONNECT_TIMEOUT, 1));
        assert_eq!(
            ssh_connect_policy(false),
            (SSH_CONNECT_TIMEOUT, SSH_CONNECT_MAX_ATTEMPTS)
        );
    }

    #[test]
    fn advertises_packet_size_within_tcp_packet_limit() {
        assert!(ssh_client_config().maximum_packet_size <= 65_535);
    }

    #[test]
    fn quoted_segment_after_tilde() {
        assert_eq!(sanitize_shell_path("~/'下载'"), "~/下载");
    }

    #[test]
    fn repairs_soft_wrap_space_in_droid_sample() {
        assert_eq!(
            repair_soft_wrap_spaces("~/Isaac-GR00T/demo_data/droi d_sample/videos"),
            "~/Isaac-GR00T/demo_data/droid_sample/videos"
        );
    }

    #[test]
    fn quoted_absolute_segment() {
        assert_eq!(
            sanitize_shell_path("/'My Dir'/file.txt"),
            "/My Dir/file.txt"
        );
    }

    #[test]
    fn normalize_root_path() {
        assert_eq!(normalize_remote_path_input("/"), Some("/".to_string()));
        assert_eq!(normalize_remote_path_input("//"), Some("/".to_string()));
        assert_eq!(normalize_remote_path_input("  /  "), Some("/".to_string()));
    }

    #[test]
    fn normalize_non_root_paths() {
        assert_eq!(
            normalize_remote_path_input("/var/log/"),
            Some("/var/log".to_string())
        );
        assert_eq!(normalize_remote_path_input("foo"), Some("foo".to_string()));
        assert_eq!(normalize_remote_path_input(""), None);
        assert_eq!(normalize_remote_path_input("   "), None);
    }
}

pub fn emit_transfer_complete(
    app: &AppHandle,
    transfer_id: &str,
    session_id: &str,
    direction: &str,
    message: &str,
    success: bool,
    filenames: Vec<String>,
    local_path: Option<String>,
) {
    let _ = app.emit(
        "transfer-complete",
        TransferCompletePayload {
            transfer_id: transfer_id.to_string(),
            session_id: session_id.to_string(),
            message: message.to_string(),
            success,
            direction: direction.to_string(),
            filenames,
            local_path,
        },
    );
}
