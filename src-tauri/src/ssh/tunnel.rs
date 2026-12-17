//! Local TCP tunnel over an existing russh session (one remote host:port → local port).
//!
//! Two modes:
//! - `start`: direct `channel_open_direct_tcpip` (can RST under handle lock contention)
//! - `start_via_socks`: local accept → SOCKS5 CONNECT to our SocksBridge (proven path)

use std::io::ErrorKind;
use std::net::SocketAddr;
use std::sync::Arc;
use std::sync::Mutex as StdMutex;

use russh::client;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{oneshot, Mutex};
use tokio::task::JoinHandle;

use crate::error::{AppError, AppResult};
use crate::ssh::client::ClientHandler;

pub struct TcpTunnel {
    pub local_port: u16,
    pub remote_host: String,
    pub remote_port: u16,
    shutdown_tx: Option<oneshot::Sender<()>>,
    accept_task: Option<JoinHandle<()>>,
    children: Arc<StdMutex<Vec<JoinHandle<()>>>>,
}

impl Drop for TcpTunnel {
    fn drop(&mut self) {
        if let Some(tx) = self.shutdown_tx.take() {
            let _ = tx.send(());
        }
        if let Some(task) = self.accept_task.take() {
            task.abort();
        }
        if let Ok(mut children) = self.children.lock() {
            for task in children.drain(..) {
                task.abort();
            }
        }
    }
}

fn track_child(children: &Arc<StdMutex<Vec<JoinHandle<()>>>>, task: JoinHandle<()>) {
    if let Ok(mut guard) = children.lock() {
        guard.push(task);
    } else {
        task.abort();
    }
}

impl TcpTunnel {
    /// Prefer this: relay each accept through the in-process SOCKS5 bridge.
    /// Binds an ephemeral local port. Browser tunnels keep using this path.
    pub async fn start_via_socks(
        socks_port: u16,
        remote_host: String,
        remote_port: u16,
    ) -> AppResult<Self> {
        Self::start_via_socks_on(socks_port, remote_host, remote_port, 0).await
    }

    /// Prefer the same local port as the remote one so the page's `Host` header
    /// (`127.0.0.1:<port>`) matches what the user typed; many servers reject other ports.
    /// Falls back to an ephemeral port when that port is already taken on this computer.
    pub async fn start_via_socks_preferring(
        socks_port: u16,
        remote_host: String,
        remote_port: u16,
    ) -> AppResult<Self> {
        match Self::start_via_socks_on(socks_port, remote_host.clone(), remote_port, remote_port)
            .await
        {
            Ok(tunnel) => Ok(tunnel),
            Err(err) if err.to_string().contains("ERR_PORT_BUSY") => {
                Self::start_via_socks_on(socks_port, remote_host, remote_port, 0).await
            }
            Err(err) => Err(err),
        }
    }

    /// Same relay as [`Self::start_via_socks`], bound to `local_port` (`0` = ephemeral).
    pub async fn start_via_socks_on(
        socks_port: u16,
        remote_host: String,
        remote_port: u16,
        local_port: u16,
    ) -> AppResult<Self> {
        let listener = match TcpListener::bind(SocketAddr::from(([127, 0, 0, 1], local_port))).await
        {
            Ok(listener) => listener,
            Err(err) if err.kind() == ErrorKind::AddrInUse => {
                return Err(AppError::msg(format!("ERR_PORT_BUSY {local_port}")));
            }
            Err(err) => return Err(AppError::msg(format!("tunnel bind failed: {err}"))),
        };
        let local_port = listener
            .local_addr()
            .map_err(|e| AppError::msg(format!("tunnel local_addr: {e}")))?
            .port();

        let (shutdown_tx, mut shutdown_rx) = oneshot::channel::<()>();
        let remote_host_task = remote_host.clone();
        let children = Arc::new(StdMutex::new(Vec::new()));
        let children_task = children.clone();
        let accept_task = tokio::spawn(async move {
            loop {
                tokio::select! {
                    _ = &mut shutdown_rx => break,
                    accepted = listener.accept() => {
                        match accepted {
                            Ok((stream, _)) => {
                                let host = remote_host_task.clone();
                                let task = tokio::spawn(async move {
                                    if let Err(e) =
                                        relay_via_socks(stream, socks_port, &host, remote_port).await
                                    {
                                        log::warn!("host-browser tunnel via socks: {e}");
                                    }
                                });
                                track_child(&children_task, task);
                            }
                            Err(_) => break,
                        }
                    }
                }
            }
        });

        Ok(Self {
            local_port,
            remote_host,
            remote_port,
            shutdown_tx: Some(shutdown_tx),
            accept_task: Some(accept_task),
            children,
        })
    }

    pub async fn start(
        handle: Arc<Mutex<client::Handle<ClientHandler>>>,
        remote_host: String,
        remote_port: u16,
    ) -> AppResult<Self> {
        let listener = TcpListener::bind(SocketAddr::from(([127, 0, 0, 1], 0)))
            .await
            .map_err(|e| AppError::msg(format!("tunnel bind failed: {e}")))?;
        let local_port = listener
            .local_addr()
            .map_err(|e| AppError::msg(format!("tunnel local_addr: {e}")))?
            .port();

        let (shutdown_tx, mut shutdown_rx) = oneshot::channel::<()>();
        let remote_host_task = remote_host.clone();
        let children = Arc::new(StdMutex::new(Vec::new()));
        let children_task = children.clone();
        let accept_task = tokio::spawn(async move {
            loop {
                tokio::select! {
                    _ = &mut shutdown_rx => break,
                    accepted = listener.accept() => {
                        match accepted {
                            Ok((stream, _)) => {
                                let h = handle.clone();
                                let host = remote_host_task.clone();
                                let task = tokio::spawn(async move {
                                    if let Err(e) = relay_direct(stream, h, host, remote_port).await
                                    {
                                        log::warn!("host-browser tunnel direct: {e}");
                                    }
                                });
                                track_child(&children_task, task);
                            }
                            Err(_) => break,
                        }
                    }
                }
            }
        });

        Ok(Self {
            local_port,
            remote_host,
            remote_port,
            shutdown_tx: Some(shutdown_tx),
            accept_task: Some(accept_task),
            children,
        })
    }
}

async fn relay_via_socks(
    client: TcpStream,
    socks_port: u16,
    dest_host: &str,
    dest_port: u16,
) -> Result<(), String> {
    let mut socks = TcpStream::connect(("127.0.0.1", socks_port))
        .await
        .map_err(|e| format!("socks connect: {e}"))?;

    // Greeting: VER=5 NMETHODS=1 METHOD=0
    socks
        .write_all(&[0x05, 0x01, 0x00])
        .await
        .map_err(|e| e.to_string())?;
    socks.flush().await.map_err(|e| e.to_string())?;
    let mut greet = [0u8; 2];
    socks
        .read_exact(&mut greet)
        .await
        .map_err(|e| format!("socks greet: {e}"))?;
    if greet != [0x05, 0x00] {
        return Err(format!("socks greet bad: {greet:?}"));
    }

    // CONNECT domain
    let host_bytes = dest_host.as_bytes();
    if host_bytes.len() > 255 {
        return Err("host too long".into());
    }
    let mut req = Vec::with_capacity(7 + host_bytes.len());
    req.extend_from_slice(&[0x05, 0x01, 0x00, 0x03, host_bytes.len() as u8]);
    req.extend_from_slice(host_bytes);
    req.extend_from_slice(&dest_port.to_be_bytes());
    socks.write_all(&req).await.map_err(|e| e.to_string())?;
    socks.flush().await.map_err(|e| e.to_string())?;

    let mut reply = [0u8; 4];
    socks
        .read_exact(&mut reply)
        .await
        .map_err(|e| format!("socks reply: {e}"))?;
    if reply[0] != 0x05 || reply[1] != 0x00 {
        return Err(format!("socks CONNECT failed: {:?}", &reply[..2]));
    }
    // Consume bind addr
    match reply[3] {
        0x01 => {
            let mut rest = [0u8; 6];
            socks.read_exact(&mut rest).await.map_err(|e| e.to_string())?;
        }
        0x03 => {
            let mut len = [0u8; 1];
            socks.read_exact(&mut len).await.map_err(|e| e.to_string())?;
            let mut skip = vec![0u8; len[0] as usize + 2];
            socks.read_exact(&mut skip).await.map_err(|e| e.to_string())?;
        }
        0x04 => {
            let mut rest = [0u8; 18];
            socks.read_exact(&mut rest).await.map_err(|e| e.to_string())?;
        }
        other => return Err(format!("socks bad atyp {other}")),
    }

    // Full-duplex until either peer closes (select!+copy aborted TLS early).
    let mut client = client;
    let mut socks = socks;
    let _ = tokio::io::copy_bidirectional(&mut client, &mut socks).await;
    Ok(())
}

async fn relay_direct(
    stream: TcpStream,
    handle: Arc<Mutex<client::Handle<ClientHandler>>>,
    remote_host: String,
    remote_port: u16,
) -> Result<(), String> {
    let channel = {
        let guard = handle.lock().await;
        guard
            .channel_open_direct_tcpip(remote_host, remote_port as u32, "127.0.0.1", 0)
            .await
            .map_err(|e| format!("direct-tcpip: {e}"))?
    };

    let mut stream = stream;
    let mut channel_stream = channel.into_stream();
    let _ = tokio::io::copy_bidirectional(&mut stream, &mut channel_stream).await;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::TcpTunnel;

    #[test]
    fn rewrite_url_uses_local_port() {
        let local = 54321u16;
        let original = "http://127.0.0.1:8096/app?x=1";
        let rewritten = format!(
            "http://127.0.0.1:{local}{}",
            original
                .strip_prefix("http://127.0.0.1:8096")
                .unwrap_or("/")
        );
        assert_eq!(rewritten, "http://127.0.0.1:54321/app?x=1");
    }

    #[tokio::test]
    async fn ephemeral_bind_still_picks_a_port() {
        let tunnel = TcpTunnel::start_via_socks(1, "127.0.0.1".into(), 9)
            .await
            .unwrap();
        assert_ne!(tunnel.local_port, 0);
    }

    #[tokio::test]
    async fn specified_local_port_is_bound() {
        let probe = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = probe.local_addr().unwrap().port();
        drop(probe);
        let tunnel = TcpTunnel::start_via_socks_on(1, "127.0.0.1".into(), 9, port)
            .await
            .unwrap();
        assert_eq!(tunnel.local_port, port);
    }

    #[tokio::test]
    async fn preferring_uses_the_remote_port_when_free() {
        let probe = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = probe.local_addr().unwrap().port();
        drop(probe);
        let tunnel = TcpTunnel::start_via_socks_preferring(1, "127.0.0.1".into(), port)
            .await
            .unwrap();
        assert_eq!(tunnel.local_port, port, "Host header port should match the typed URL");
    }

    #[tokio::test]
    async fn preferring_falls_back_when_the_remote_port_is_busy_locally() {
        let probe = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = probe.local_addr().unwrap().port();
        let tunnel = TcpTunnel::start_via_socks_preferring(1, "127.0.0.1".into(), port)
            .await
            .expect("fallback to an ephemeral port");
        assert_ne!(tunnel.local_port, port);
        assert_ne!(tunnel.local_port, 0);
    }

    #[tokio::test]
    async fn occupied_local_port_is_busy_not_a_server() {
        let probe = tokio::net::TcpListener::bind("127.0.0.1:0").await.unwrap();
        let port = probe.local_addr().unwrap().port();
        let text = match TcpTunnel::start_via_socks_on(1, "127.0.0.1".into(), 9, port).await {
            Err(err) => err.to_string(),
            Ok(_) => panic!("occupied port should not bind"),
        };
        assert!(text.contains(&format!("ERR_PORT_BUSY {port}")));
        assert!(!text.contains("db-"));
    }
}
