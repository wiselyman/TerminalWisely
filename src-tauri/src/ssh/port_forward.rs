//! Local port forwards (`ssh -L`) on an existing SSH session.
//!
//! One local port can be listening for only one forward at a time. A second
//! server, or a second forward on the same server, is refused with the name of
//! the holder. A port already taken by another program is a different error.

use std::collections::HashMap;
use std::sync::Arc;

use serde::Serialize;
use tokio::sync::Mutex;

use crate::error::AppError;
use crate::ssh::client::{ClientHandler, RemoteForwardRoutes};
use crate::ssh::socks::SocksBridge;
use crate::ssh::tunnel::TcpTunnel;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ForwardKind {
    Local,
    Remote,
    Dynamic,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PortClaim {
    pub session_id: String,
    pub server_label: String,
    pub remote_host: String,
    pub remote_port: u16,
    pub kind: ForwardKind,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ClaimOutcome {
    New,
    Already,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PortForwardError {
    Held { port: u16, holder: String },
    Busy { port: u16 },
    Range,
    Other(String),
}

impl std::fmt::Display for PortForwardError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::Held { port, holder } => write!(f, "ERR_PORT_HELD {port} {holder}"),
            Self::Busy { port } => write!(f, "ERR_PORT_BUSY {port}"),
            Self::Range => write!(f, "ERR_PORT_RANGE"),
            Self::Other(message) => write!(f, "{message}"),
        }
    }
}

impl From<PortForwardError> for AppError {
    fn from(value: PortForwardError) -> Self {
        AppError::msg(value.to_string())
    }
}

fn port_in_range(port: u16) -> bool {
    (1..=65535).contains(&port)
}

fn same_forward(left: &PortClaim, right: &PortClaim) -> bool {
    left.session_id == right.session_id
        && left.kind == right.kind
        && left.remote_host == right.remote_host
        && left.remote_port == right.remote_port
}

#[derive(Default)]
pub struct PortTable {
    holds: HashMap<u16, PortClaim>,
}

impl PortTable {
    pub fn try_claim(
        &mut self,
        local_port: u16,
        claim: PortClaim,
    ) -> Result<ClaimOutcome, PortForwardError> {
        if !port_in_range(local_port) {
            return Err(PortForwardError::Range);
        }
        if claim.kind != ForwardKind::Dynamic && !port_in_range(claim.remote_port) {
            return Err(PortForwardError::Range);
        }
        if let Some(existing) = self.holds.get(&local_port) {
            if same_forward(existing, &claim) {
                return Ok(ClaimOutcome::Already);
            }
            return Err(PortForwardError::Held {
                port: local_port,
                holder: existing.server_label.clone(),
            });
        }
        self.holds.insert(local_port, claim);
        Ok(ClaimOutcome::New)
    }

    pub fn release(&mut self, local_port: u16) -> Option<PortClaim> {
        self.holds.remove(&local_port)
    }

    pub fn release_session(&mut self, session_id: &str) -> Vec<u16> {
        let mut ports: Vec<u16> = self
            .holds
            .iter()
            .filter(|(_, claim)| claim.session_id == session_id)
            .map(|(port, _)| *port)
            .collect();
        ports.sort_unstable();
        for port in &ports {
            self.holds.remove(port);
        }
        ports
    }

    pub fn list(&self) -> Vec<(u16, PortClaim)> {
        let mut items: Vec<_> = self
            .holds
            .iter()
            .map(|(port, claim)| (*port, claim.clone()))
            .collect();
        items.sort_by_key(|(port, _)| *port);
        items
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct RemoteClaim {
    pub session_id: String,
    pub server_label: String,
    pub local_port: u16,
    pub server_port: u16,
}

#[derive(Default)]
pub struct RemoteTable {
    holds: HashMap<(String, u16), RemoteClaim>,
}

impl RemoteTable {
    pub fn try_claim(&mut self, claim: RemoteClaim) -> Result<ClaimOutcome, PortForwardError> {
        if !port_in_range(claim.local_port) || !port_in_range(claim.server_port) {
            return Err(PortForwardError::Range);
        }
        let key = (claim.session_id.clone(), claim.server_port);
        if let Some(existing) = self.holds.get(&key) {
            if existing.local_port == claim.local_port {
                return Ok(ClaimOutcome::Already);
            }
            return Err(PortForwardError::Held {
                port: claim.server_port,
                holder: existing.server_label.clone(),
            });
        }
        self.holds.insert(key, claim);
        Ok(ClaimOutcome::New)
    }

    pub fn release(&mut self, session_id: &str, server_port: u16) -> Option<RemoteClaim> {
        self.holds.remove(&(session_id.to_string(), server_port))
    }

    pub fn release_session(&mut self, session_id: &str) -> Vec<RemoteClaim> {
        let keys: Vec<_> = self
            .holds
            .keys()
            .filter(|(session, _)| session == session_id)
            .cloned()
            .collect();
        let mut claims = Vec::new();
        for key in keys {
            if let Some(claim) = self.holds.remove(&key) {
                claims.push(claim);
            }
        }
        claims
    }

    pub fn list(&self) -> Vec<RemoteClaim> {
        let mut items: Vec<_> = self.holds.values().cloned().collect();
        items.sort_by(|left, right| {
            left.session_id
                .cmp(&right.session_id)
                .then(left.server_port.cmp(&right.server_port))
        });
        items
    }
}

#[derive(Debug, Clone, Serialize, PartialEq, Eq)]
pub struct PortForwardListener {
    pub kind: ForwardKind,
    pub local_port: u16,
    pub session_id: String,
    pub server_label: String,
    pub remote_host: String,
    pub remote_port: u16,
}

impl PortForwardListener {
    fn from_claim(local_port: u16, claim: &PortClaim) -> Self {
        Self {
            kind: claim.kind,
            local_port,
            session_id: claim.session_id.clone(),
            server_label: claim.server_label.clone(),
            remote_host: claim.remote_host.clone(),
            remote_port: claim.remote_port,
        }
    }
}

struct LiveForward {
    tunnel: Option<TcpTunnel>,
    socks: SocksBridge,
}

struct RemoteLive {
    handle: Arc<Mutex<russh::client::Handle<ClientHandler>>>,
    routes: RemoteForwardRoutes,
    server_port: u16,
}

struct Inner {
    table: PortTable,
    live: HashMap<u16, LiveForward>,
    remote: RemoteTable,
    remote_live: HashMap<(String, u16), RemoteLive>,
}

impl Default for Inner {
    fn default() -> Self {
        Self {
            table: PortTable::default(),
            live: HashMap::new(),
            remote: RemoteTable::default(),
            remote_live: HashMap::new(),
        }
    }
}

#[derive(Clone, Default)]
pub struct PortForwardRegistry {
    inner: Arc<Mutex<Inner>>,
}

fn map_tunnel_error(err: AppError, local_port: u16) -> PortForwardError {
    let text = err.to_string();
    if text.contains("ERR_PORT_BUSY")
        || text.contains("AddrInUse")
        || text.contains("Address already in use")
    {
        PortForwardError::Busy { port: local_port }
    } else {
        PortForwardError::Other(text)
    }
}

impl PortForwardRegistry {
    pub fn new() -> Self {
        Self::default()
    }

    pub async fn list(&self) -> Vec<PortForwardListener> {
        let guard = self.inner.lock().await;
        let mut items: Vec<_> = guard
            .table
            .list()
            .into_iter()
            .map(|(port, claim)| PortForwardListener::from_claim(port, &claim))
            .collect();
        items.extend(guard.remote.list().into_iter().map(|claim| PortForwardListener {
            kind: ForwardKind::Remote,
            local_port: claim.local_port,
            session_id: claim.session_id,
            server_label: claim.server_label,
            remote_host: "127.0.0.1".into(),
            remote_port: claim.server_port,
        }));
        items
    }

    pub async fn start(
        &self,
        handle: Arc<Mutex<russh::client::Handle<ClientHandler>>>,
        local_port: u16,
        claim: PortClaim,
        routes: Option<RemoteForwardRoutes>,
    ) -> Result<PortForwardListener, PortForwardError> {
        match claim.kind {
            ForwardKind::Remote => {
                let routes = routes.ok_or_else(|| PortForwardError::Other("remote routes missing".into()))?;
                self.start_remote(handle, routes, local_port, claim).await
            }
            ForwardKind::Dynamic => self.start_dynamic(handle, local_port, claim).await,
            ForwardKind::Local => self.start_local(handle, local_port, claim).await,
        }
    }

    async fn start_local(
        &self,
        handle: Arc<Mutex<russh::client::Handle<ClientHandler>>>,
        local_port: u16,
        claim: PortClaim,
    ) -> Result<PortForwardListener, PortForwardError> {
        let mut guard = self.inner.lock().await;
        match guard.table.try_claim(local_port, claim.clone())? {
            ClaimOutcome::Already => {
                return Ok(PortForwardListener::from_claim(local_port, &claim));
            }
            ClaimOutcome::New => {}
        }
        let socks = match SocksBridge::start(handle).await {
            Ok(socks) => socks,
            Err(err) => {
                guard.table.release(local_port);
                return Err(map_tunnel_error(err, local_port));
            }
        };
        let tunnel = match TcpTunnel::start_via_socks_on(
            socks.port,
            claim.remote_host.clone(),
            claim.remote_port,
            local_port,
        )
        .await
        {
            Ok(tunnel) => tunnel,
            Err(err) => {
                guard.table.release(local_port);
                return Err(map_tunnel_error(err, local_port));
            }
        };
        guard.live.insert(
            local_port,
            LiveForward {
                tunnel: Some(tunnel),
                socks,
            },
        );
        Ok(PortForwardListener::from_claim(local_port, &claim))
    }

    async fn start_dynamic(
        &self,
        handle: Arc<Mutex<russh::client::Handle<ClientHandler>>>,
        local_port: u16,
        mut claim: PortClaim,
    ) -> Result<PortForwardListener, PortForwardError> {
        claim.kind = ForwardKind::Dynamic;
        claim.remote_port = 0;
        let mut guard = self.inner.lock().await;
        match guard.table.try_claim(local_port, claim.clone())? {
            ClaimOutcome::Already => {
                return Ok(PortForwardListener::from_claim(local_port, &claim));
            }
            ClaimOutcome::New => {}
        }
        let socks = match SocksBridge::start_on(handle, local_port).await {
            Ok(socks) => socks,
            Err(err) => {
                guard.table.release(local_port);
                return Err(map_tunnel_error(err, local_port));
            }
        };
        guard.live.insert(
            local_port,
            LiveForward {
                tunnel: None,
                socks,
            },
        );
        Ok(PortForwardListener::from_claim(local_port, &claim))
    }

    async fn start_remote(
        &self,
        handle: Arc<Mutex<russh::client::Handle<ClientHandler>>>,
        routes: RemoteForwardRoutes,
        local_port: u16,
        claim: PortClaim,
    ) -> Result<PortForwardListener, PortForwardError> {
        let remote = RemoteClaim {
            session_id: claim.session_id.clone(),
            server_label: claim.server_label.clone(),
            local_port,
            server_port: claim.remote_port,
        };
        {
            let mut guard = self.inner.lock().await;
            match guard.remote.try_claim(remote.clone())? {
                ClaimOutcome::Already => {
                    return Ok(PortForwardListener {
                        kind: ForwardKind::Remote,
                        local_port,
                        session_id: claim.session_id,
                        server_label: claim.server_label,
                        remote_host: "127.0.0.1".into(),
                        remote_port: claim.remote_port,
                    });
                }
                ClaimOutcome::New => {}
            }
        }
        let forwarded = {
            let mut ssh = handle.lock().await;
            ssh.tcpip_forward("127.0.0.1", u32::from(claim.remote_port)).await
        };
        if let Err(err) = forwarded {
            self.inner
                .lock()
                .await
                .remote
                .release(&claim.session_id, claim.remote_port);
            return Err(PortForwardError::Other(err.to_string()));
        }
        routes.insert(claim.remote_port, local_port);
        let listener = PortForwardListener {
            kind: ForwardKind::Remote,
            local_port,
            session_id: claim.session_id.clone(),
            server_label: claim.server_label,
            remote_host: "127.0.0.1".into(),
            remote_port: claim.remote_port,
        };
        self.inner.lock().await.remote_live.insert(
            (claim.session_id, claim.remote_port),
            RemoteLive {
                handle,
                routes,
                server_port: claim.remote_port,
            },
        );
        Ok(listener)
    }

    pub async fn stop(
        &self,
        session_id: &str,
        kind: ForwardKind,
        local_port: u16,
        remote_port: u16,
    ) -> Result<(), PortForwardError> {
        if kind == ForwardKind::Remote {
            return self.stop_remote(session_id, remote_port).await;
        }
        let mut guard = self.inner.lock().await;
        match guard.table.list().into_iter().find(|(port, _)| *port == local_port) {
            None => Ok(()),
            Some((_, claim)) if claim.session_id == session_id && claim.kind == kind => {
                guard.table.release(local_port);
                guard.live.remove(&local_port);
                Ok(())
            }
            Some((_, claim)) => Err(PortForwardError::Held {
                port: local_port,
                holder: claim.server_label,
            }),
        }
    }

    async fn stop_remote(&self, session_id: &str, server_port: u16) -> Result<(), PortForwardError> {
        let live = {
            let mut guard = self.inner.lock().await;
            let Some(existing) = guard.remote.list().into_iter().find(|claim| {
                claim.session_id == session_id && claim.server_port == server_port
            }) else {
                return Ok(());
            };
            let _ = existing;
            guard.remote_live.remove(&(session_id.to_string(), server_port))
        };
        if let Some(live) = live {
            let cancelled = {
                let ssh = live.handle.lock().await;
                ssh.cancel_tcpip_forward("127.0.0.1", u32::from(live.server_port))
                    .await
            };
            live.routes.remove(live.server_port);
            if let Err(err) = cancelled {
                if !matches!(err, russh::Error::RequestDenied) {
                    self.inner.lock().await.remote.release(session_id, server_port);
                    return Err(PortForwardError::Other(err.to_string()));
                }
            }
        }
        self.inner.lock().await.remote.release(session_id, server_port);
        Ok(())
    }

    pub async fn stop_session(&self, session_id: &str) {
        let (ports, remotes) = {
            let mut guard = self.inner.lock().await;
            let ports = guard.table.release_session(session_id);
            let remotes = guard.remote.release_session(session_id);
            let lives: Vec<_> = remotes
                .iter()
                .filter_map(|claim| {
                    guard
                        .remote_live
                        .remove(&(claim.session_id.clone(), claim.server_port))
                })
                .collect();
            (ports, lives)
        };
        {
            let mut guard = self.inner.lock().await;
            for port in ports {
                guard.live.remove(&port);
            }
        }
        for live in remotes {
            live.routes.remove(live.server_port);
            let ssh = live.handle.lock().await;
            let _ = ssh
                .cancel_tcpip_forward("127.0.0.1", u32::from(live.server_port))
                .await;
        }
    }

    #[cfg(test)]
    pub async fn claim_for_test(
        &self,
        local_port: u16,
        claim: PortClaim,
    ) -> Result<(), PortForwardError> {
        self.inner
            .lock()
            .await
            .table
            .try_claim(local_port, claim)
            .map(|_| ())
    }
}

#[cfg(test)]
mod tests {
    use super::{
        ClaimOutcome, ForwardKind, PortClaim, PortForwardError, PortTable, RemoteClaim, RemoteTable,
    };

    fn claim_kind(
        session: &str,
        label: &str,
        kind: ForwardKind,
        remote_port: u16,
    ) -> PortClaim {
        PortClaim {
            session_id: session.into(),
            server_label: label.into(),
            remote_host: "127.0.0.1".into(),
            remote_port,
            kind,
        }
    }

    fn remote_claim(session: &str, label: &str, local_port: u16, server_port: u16) -> RemoteClaim {
        RemoteClaim {
            session_id: session.into(),
            server_label: label.into(),
            local_port,
            server_port,
        }
    }

    fn claim(session: &str, label: &str, remote_port: u16) -> PortClaim {
        claim_kind(session, label, ForwardKind::Local, remote_port)
    }

    #[test]
    fn second_server_cannot_claim_the_same_local_port() {
        let mut table = PortTable::default();
        table
            .try_claim(3306, claim("sess-a", "db-a", 3306))
            .unwrap();
        let err = table
            .try_claim(3306, claim("sess-b", "db-prod", 3306))
            .unwrap_err();
        assert_eq!(
            err,
            PortForwardError::Held {
                port: 3306,
                holder: "db-a".into(),
            }
        );
        assert_eq!(err.to_string(), "ERR_PORT_HELD 3306 db-a");
    }

    #[test]
    fn same_server_cannot_claim_one_local_port_twice() {
        let mut table = PortTable::default();
        table
            .try_claim(3306, claim("sess-a", "db-a", 3306))
            .unwrap();
        let err = table
            .try_claim(3306, claim("sess-a", "db-a", 5432))
            .unwrap_err();
        assert_eq!(
            err,
            PortForwardError::Held {
                port: 3306,
                holder: "db-a".into(),
            }
        );
    }

    #[test]
    fn identical_forward_is_already_claimed() {
        let mut table = PortTable::default();
        let first = claim("sess-a", "db-a", 3306);
        assert_eq!(
            table.try_claim(3306, first.clone()).unwrap(),
            ClaimOutcome::New
        );
        assert_eq!(table.try_claim(3306, first).unwrap(), ClaimOutcome::Already);
    }

    #[test]
    fn different_local_ports_can_both_listen() {
        let mut table = PortTable::default();
        table
            .try_claim(3306, claim("sess-a", "db-a", 3306))
            .unwrap();
        table
            .try_claim(5432, claim("sess-b", "db-b", 5432))
            .unwrap();
        assert_eq!(table.list().len(), 2);
    }

    #[test]
    fn release_lets_another_server_claim_the_port() {
        let mut table = PortTable::default();
        table
            .try_claim(3306, claim("sess-a", "db-a", 3306))
            .unwrap();
        table.release(3306);
        assert_eq!(
            table
                .try_claim(3306, claim("sess-b", "db-prod", 3306))
                .unwrap(),
            ClaimOutcome::New
        );
    }

    #[test]
    fn release_session_frees_only_that_session() {
        let mut table = PortTable::default();
        table
            .try_claim(3306, claim("sess-a", "db-a", 3306))
            .unwrap();
        table
            .try_claim(5432, claim("sess-b", "db-b", 5432))
            .unwrap();
        let freed = table.release_session("sess-a");
        assert_eq!(freed, vec![3306]);
        assert_eq!(
            table
                .try_claim(3306, claim("sess-c", "db-c", 3306))
                .unwrap(),
            ClaimOutcome::New
        );
        assert!(table.try_claim(5432, claim("sess-c", "db-c", 1)).is_err());
    }

    #[test]
    fn held_and_busy_are_different_errors() {
        let held = PortForwardError::Held {
            port: 3306,
            holder: "db-prod".into(),
        };
        let busy = PortForwardError::Busy { port: 3306 };
        assert_ne!(held.to_string(), busy.to_string());
        assert_eq!(busy.to_string(), "ERR_PORT_BUSY 3306");
        assert!(!busy.to_string().contains("db-prod"));
    }

    #[test]
    fn local_and_dynamic_cannot_share_one_local_port() {
        let mut table = PortTable::default();
        table
            .try_claim(1080, claim_kind("sess-a", "db-a", ForwardKind::Local, 80))
            .unwrap();
        let err = table
            .try_claim(1080, claim_kind("sess-a", "db-a", ForwardKind::Dynamic, 0))
            .unwrap_err();
        assert_eq!(
            err,
            PortForwardError::Held {
                port: 1080,
                holder: "db-a".into(),
            }
        );
    }

    #[test]
    fn second_remote_port_on_the_same_session_is_refused() {
        let mut table = RemoteTable::default();
        table
            .try_claim(remote_claim("sess-a", "db-a", 3000, 9000))
            .unwrap();
        let err = table
            .try_claim(remote_claim("sess-a", "db-a", 4000, 9000))
            .unwrap_err();
        assert!(matches!(err, PortForwardError::Held { port: 9000, .. }));
    }

    #[test]
    fn different_sessions_can_open_the_same_remote_port() {
        let mut table = RemoteTable::default();
        table
            .try_claim(remote_claim("sess-a", "db-a", 3000, 9000))
            .unwrap();
        assert_eq!(
            table
                .try_claim(remote_claim("sess-b", "db-b", 3000, 9000))
                .unwrap(),
            ClaimOutcome::New
        );
    }

    #[test]
    fn user_ports_must_be_in_range() {
        let mut table = PortTable::default();
        assert_eq!(
            table
                .try_claim(0, claim("sess-a", "db-a", 3306))
                .unwrap_err(),
            PortForwardError::Range
        );
        assert_eq!(
            table
                .try_claim(3306, claim("sess-a", "db-a", 0))
                .unwrap_err(),
            PortForwardError::Range
        );
    }
}
