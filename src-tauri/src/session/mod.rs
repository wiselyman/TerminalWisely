use std::collections::{HashMap, HashSet};
use std::sync::Arc;

use tauri::{AppHandle, Emitter};
use tokio::sync::Mutex;
use uuid::Uuid;

use crate::error::{AppError, AppResult};
use crate::fs_archive;
use crate::preview_sudo;
use crate::shell::shell_quote_remote_path;
use crate::ssh::client::{emit_transfer_complete, emit_transfer_progress, SshSession};
use crate::ssh::port_forward::{PortClaim, PortForwardListener, PortForwardRegistry};
use crate::ssh::{probe, sftp};
use crate::transfer::TransferRegistry;
use crate::types::{
    DeviceRecord, DownloadFileRequest, ProbeRemotePathRequest, SavedConnection, SessionInfo,
    SessionKind, SshConnectRequest, TerminalOutputPayload, TransferProgressPayload,
    TransferRemoteRequest, UploadFileResult, UploadFilesRequest, AuthMethod,
};


pub enum SessionHandle {
    Ssh(SshSession),
}

impl SessionHandle {
    pub fn info(&self) -> SessionInfo {
        match self {
            Self::Ssh(s) => s.info(),
        }
    }

    pub fn write_input(&self, data: &str) -> AppResult<()> {
        match self {
            Self::Ssh(s) => s.write_input(data),
        }
    }

    pub fn resize(&self, cols: u16, rows: u16) -> AppResult<()> {
        match self {
            Self::Ssh(s) => s.resize(cols, rows),
        }
    }

    pub fn close(&mut self) -> AppResult<()> {
        match self {
            Self::Ssh(s) => s.close(),
        }
    }
}

/// Reject SSH reconnect while AI Engineer holds a lease on the session.
pub fn assert_reconnect_allowed(leased: bool) -> AppResult<()> {
    if leased {
        return Err(AppError::code("ERR_AI_SSH_LEASE"));
    }
    Ok(())
}

#[derive(Clone)]
pub struct SessionManager {
    sessions: Arc<Mutex<HashMap<String, SessionHandle>>>,
    transfers: TransferRegistry,
    ai_ssh_leases: Arc<Mutex<HashSet<String>>>,
    port_forwards: PortForwardRegistry,
    /// Last `/proc/stat` jiffies per session for CPU% deltas (no remote sleep).
    host_cpu_samples: Arc<Mutex<HashMap<String, crate::host_stats::CpuJiffies>>>,
}

impl SessionManager {
    pub fn new() -> Self {
        Self {
            sessions: Arc::new(Mutex::new(HashMap::new())),
            transfers: TransferRegistry::new(),
            ai_ssh_leases: Arc::new(Mutex::new(HashSet::new())),
            port_forwards: PortForwardRegistry::new(),
            host_cpu_samples: Arc::new(Mutex::new(HashMap::new())),
        }
    }

    pub async fn set_ai_ssh_lease(&self, session_id: &str, active: bool) {
        let mut g = self.ai_ssh_leases.lock().await;
        if active {
            g.insert(session_id.to_string());
        } else {
            g.remove(session_id);
        }
    }

    pub async fn is_ai_ssh_leased(&self, session_id: &str) -> bool {
        self.ai_ssh_leases.lock().await.contains(session_id)
    }


    pub async fn cancel_transfer(&self, transfer_id: &str) -> bool {
        self.transfers.cancel(transfer_id).await
    }


    pub async fn create_ssh(
        &self,
        app: AppHandle,
        request: SshConnectRequest,
        cols: u16,
        rows: u16,
    ) -> AppResult<(SessionInfo, Option<crate::ssh::probe::ServerOsProfile>)> {
        let id = Uuid::new_v4().to_string();
        let (session, os_profile) =
            SshSession::connect(app, id.clone(), request, cols, rows).await?;
        let info = session.info();
        self.sessions
            .lock()
            .await
            .insert(id, SessionHandle::Ssh(session));
        Ok((info, os_profile))
    }

    pub async fn probe_ssh_metadata(
        &self,
        session_id: &str,
    ) -> AppResult<Option<probe::ServerOsProfile>> {
        let handle = {
            let sessions = self.sessions.lock().await;
            let session = sessions
                .get(session_id)
                .ok_or_else(|| AppError::msg("Session not found"))?;
            match session {
                SessionHandle::Ssh(s) => s.handle(),
            }
        };

        let (remote_home, os_profile) = {
            let guard = handle.lock().await;
            let home = sftp::resolve_remote_home(&guard).await?;
            let os = probe::probe_remote_os(&guard).await.ok();
            (home, os)
        };

        let mut sessions = self.sessions.lock().await;
        let session = sessions
            .get_mut(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        match session {
            SessionHandle::Ssh(s) => {
                s.update_metadata(remote_home, os_profile.clone()).await;
            }
        }

        Ok(os_profile)
    }

    pub async fn write_input(&self, session_id: &str, data: &str) -> AppResult<()> {
        let sessions = self.sessions.lock().await;
        let session = sessions
            .get(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        session.write_input(data)
    }

    pub async fn resize(&self, session_id: &str, cols: u16, rows: u16) -> AppResult<()> {
        let sessions = self.sessions.lock().await;
        let session = sessions
            .get(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        session.resize(cols, rows)
    }

    pub async fn close(&self, session_id: &str) -> AppResult<()> {
        self.set_ai_ssh_lease(session_id, false).await;
        self.port_forwards.stop_session(session_id).await;
        self.host_cpu_samples.lock().await.remove(session_id);
        let mut sessions = self.sessions.lock().await;
        if let Some(mut session) = sessions.remove(session_id) {
            session.close()?;
        }
        Ok(())
    }

    pub async fn list_port_forwards(&self) -> Vec<PortForwardListener> {
        self.port_forwards.list().await
    }

    pub async fn start_port_forward(
        &self,
        session_id: &str,
        server_label: &str,
        remote_host: &str,
        remote_port: u16,
        local_port: u16,
        kind: crate::ssh::port_forward::ForwardKind,
    ) -> AppResult<PortForwardListener> {
        let remote_host = remote_host.trim();
        let ports_ok = match kind {
            crate::ssh::port_forward::ForwardKind::Dynamic => (1..=65535).contains(&local_port),
            crate::ssh::port_forward::ForwardKind::Remote => {
                (1..=65535).contains(&remote_port) && (1..=65535).contains(&local_port)
            }
            crate::ssh::port_forward::ForwardKind::Local => {
                !remote_host.is_empty()
                    && (1..=65535).contains(&remote_port)
                    && (1..=65535).contains(&local_port)
            }
        };
        if !ports_ok {
            return Err(crate::ssh::port_forward::PortForwardError::Range.into());
        }
        let handle = self.ssh_handle(session_id).await?;
        let routes = if kind == crate::ssh::port_forward::ForwardKind::Remote {
            Some(self.ssh_remote_routes(session_id).await?)
        } else {
            None
        };
        let label = {
            let trimmed = server_label.trim();
            if trimmed.is_empty() {
                session_id.to_string()
            } else {
                trimmed.to_string()
            }
        };
        let host = if kind == crate::ssh::port_forward::ForwardKind::Local && !remote_host.is_empty()
        {
            remote_host.to_string()
        } else {
            "127.0.0.1".to_string()
        };
        self.port_forwards
            .start(
                handle,
                local_port,
                PortClaim {
                    session_id: session_id.to_string(),
                    server_label: label,
                    remote_host: host,
                    remote_port,
                    kind,
                },
                routes,
            )
            .await
            .map_err(Into::into)
    }

    pub async fn stop_port_forward(
        &self,
        session_id: &str,
        kind: crate::ssh::port_forward::ForwardKind,
        local_port: u16,
        remote_port: u16,
    ) -> AppResult<()> {
        self.port_forwards
            .stop(session_id, kind, local_port, remote_port)
            .await
            .map_err(Into::into)
    }

    pub async fn ssh_handle(
        &self,
        session_id: &str,
    ) -> AppResult<std::sync::Arc<tokio::sync::Mutex<russh::client::Handle<crate::ssh::client::ClientHandler>>>>
    {
        let sessions = self.sessions.lock().await;
        let session = sessions
            .get(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        match session {
            SessionHandle::Ssh(ssh) => Ok(ssh.handle()),
        }
    }

    pub async fn ssh_remote_routes(
        &self,
        session_id: &str,
    ) -> AppResult<crate::ssh::client::RemoteForwardRoutes> {
        let sessions = self.sessions.lock().await;
        let session = sessions
            .get(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        match session {
            SessionHandle::Ssh(ssh) => Ok(ssh.remote_routes()),
        }
    }

    pub async fn reconnect_ssh(
        &self,
        app: AppHandle,
        session_id: &str,
        cols: u16,
        rows: u16,
    ) -> AppResult<()> {
        assert_reconnect_allowed(self.is_ai_ssh_leased(session_id).await)?;
        let mut sessions = self.sessions.lock().await;
        let session = sessions
            .get_mut(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        match session {
            SessionHandle::Ssh(s) => s.reconnect(app, cols, rows).await,
        }
    }

    pub async fn list(&self) -> Vec<SessionInfo> {
        self.sessions
            .lock()
            .await
            .values()
            .map(|s| s.info())
            .collect()
    }

    /// Live SSH tab for a saved host key (`user@host:port`), if any.
    pub async fn find_ssh_session_by_server_id(&self, server_id: &str) -> Option<String> {
        let needle = server_id.trim();
        if needle.is_empty() {
            return None;
        }
        self.sessions
            .lock()
            .await
            .values()
            .find_map(|handle| {
                let info = handle.info();
                if info.kind == SessionKind::Ssh && info.server_id.as_deref() == Some(needle) {
                    Some(info.id)
                } else {
                    None
                }
            })
    }

    pub async fn session_info(&self, session_id: &str) -> AppResult<SessionInfo> {
        let sessions = self.sessions.lock().await;
        let session = sessions
            .get(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        Ok(session.info())
    }

    pub async fn session_kind(&self, session_id: &str) -> AppResult<SessionKind> {
        let sessions = self.sessions.lock().await;
        let _session = sessions
            .get(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        Ok(SessionKind::Ssh)
    }

    pub async fn ssh_snapshot(&self, session_id: &str) -> AppResult<crate::ssh::client::SshSessionSnapshot> {
        let sessions = self.sessions.lock().await;
        let session = sessions
            .get(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        match session {
            SessionHandle::Ssh(s) => Ok(s.snapshot()),
        }
    }

    pub async fn upload_files(
        &self,
        app: AppHandle,
        request: UploadFilesRequest,
    ) -> AppResult<Vec<UploadFileResult>> {
        let session_id = request.session_id.clone();
        let transfer_id = TransferRegistry::resolve_transfer_id(request.transfer_id.clone());
        let handle = self
            .transfers
            .begin(transfer_id.clone(), session_id.clone(), "upload")
            .await;

        if let Some(first) = request.local_paths.first() {
            let filename = std::path::Path::new(first)
                .file_name()
                .and_then(|name| name.to_str())
                .unwrap_or("upload");
            emit_transfer_progress(
                &app,
                &transfer_id,
                &session_id,
                filename,
                0,
                0,
                "upload",
                None,
                None,
            );
        }

        let ssh = {
            let sessions = self.sessions.lock().await;
            let session = sessions
                .get(&session_id)
                .ok_or_else(|| AppError::msg("Session not found"))?;
            match session {
                SessionHandle::Ssh(s) => s.snapshot(),
            }
        };

        let result = ssh
            .upload_files(app, request, &transfer_id, Some(handle.cancel))
            .await;
        self.transfers.clear(&transfer_id).await;
        result
    }

    pub async fn download_file(
        &self,
        app: AppHandle,
        request: DownloadFileRequest,
    ) -> AppResult<String> {
        let session_id = request.session_id.clone();
        let transfer_id = TransferRegistry::resolve_transfer_id(request.transfer_id.clone());
        let handle = self
            .transfers
            .begin(transfer_id.clone(), session_id.clone(), "download")
            .await;

        let filename = std::path::Path::new(&request.remote_path)
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("download");
        emit_transfer_progress(
            &app,
            &transfer_id,
            &session_id,
            filename,
            0,
            0,
            "download",
            None,
            None,
        );

        let ssh = {
            let sessions = self.sessions.lock().await;
            let session = sessions
                .get(&session_id)
                .ok_or_else(|| AppError::msg("Session not found"))?;
            match session {
                SessionHandle::Ssh(s) => s.snapshot(),
            }
        };

        let result = ssh
            .download_file(app, request, &transfer_id, Some(handle.cancel))
            .await;
        self.transfers.clear(&transfer_id).await;
        result
    }

    pub async fn download_directory(
        &self,
        app: AppHandle,
        request: DownloadFileRequest,
    ) -> AppResult<String> {
        let session_id = request.session_id.clone();
        let transfer_id = TransferRegistry::resolve_transfer_id(request.transfer_id.clone());
        let handle = self
            .transfers
            .begin(transfer_id.clone(), session_id.clone(), "download")
            .await;

        let dir_name = std::path::Path::new(&request.remote_path)
            .file_name()
            .and_then(|name| name.to_str())
            .unwrap_or("folder");

        emit_transfer_progress(
            &app,
            &transfer_id,
            &session_id,
            &format!("{dir_name}.tar.gz"),
            0,
            0,
            "download",
            None,
            None,
        );

        let ssh = {
            let sessions = self.sessions.lock().await;
            let session = sessions
                .get(&session_id)
                .ok_or_else(|| AppError::msg("Session not found"))?;
            match session {
                SessionHandle::Ssh(s) => s.snapshot(),
            }
        };

        let result = ssh
            .download_directory(app, request, &transfer_id, Some(handle.cancel))
            .await;
        self.transfers.clear(&transfer_id).await;
        result
    }

    pub async fn enter_directory(&self, session_id: &str, path: &str) -> AppResult<()> {
        let mut sessions = self.sessions.lock().await;
        let session = sessions
            .get_mut(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        match session {
            SessionHandle::Ssh(s) => s.enter_remote_directory(path).await,
        }
    }

    pub async fn probe_remote_path(&self, request: ProbeRemotePathRequest) -> AppResult<String> {
        let ssh = {
            let sessions = self.sessions.lock().await;
            let session = sessions
                .get(&request.session_id)
                .ok_or_else(|| AppError::msg("Session not found"))?;
            match session {
                SessionHandle::Ssh(s) => s.snapshot(),
            }
        };
        let resolved = ssh.resolve_remote_path(&request.path).await?;
        // Fast path: one exec on the live session (avoid SFTP handshake for right-click).
        let quoted = crate::shell::shell_quote_remote_path(&resolved);
        let command = format!(
            r#"if [ -d {quoted} ]; then printf directory; elif [ -e {quoted} ] || [ -L {quoted} ]; then printf file; else printf missing; fi"#
        );
        match crate::ssh::client::exec_command(&ssh.handle(), &command).await {
            Ok(stdout) => {
                let kind = stdout.trim();
                if kind == "directory" {
                    Ok("directory".to_string())
                } else if kind == "missing" {
                    Ok("missing".to_string())
                } else {
                    Ok("file".to_string())
                }
            }
            Err(_) => match sftp::remote_path_kind(&ssh.handle(), &resolved).await? {
                Some(true) => Ok("directory".to_string()),
                Some(false) => Ok("file".to_string()),
                None => Ok("missing".to_string()),
            },
        }
    }

    pub async fn get_path_size(
        &self,
        request: crate::types::PathSizeRequest,
    ) -> AppResult<crate::types::PathSizeResult> {
        let sudo_password = request.sudo_password.as_deref();
        let ssh = self.ssh_snapshot(&request.session_id).await?;
        let resolved = ssh.resolve_remote_path(&request.path).await?;
        let is_dir = sftp::is_remote_directory(&ssh.handle(), &resolved).await?;
        let size_bytes = crate::path_size::remote_path_size(
            &ssh.handle(),
            &resolved,
            is_dir,
            sudo_password,
        )
        .await?;
        Ok(crate::types::PathSizeResult {
            path: request.path,
            kind: if is_dir {
                "directory".to_string()
            } else {
                "file".to_string()
            },
            size_bytes,
        })
    }

    pub async fn list_processes(
        &self,
        session_id: &str,
        mode: crate::types::ProcessListMode,
    ) -> AppResult<crate::types::ProcessListResult> {
        let handle = {
            let sessions = self.sessions.lock().await;
            let session = sessions
                .get(session_id)
                .ok_or_else(|| AppError::msg("Session not found"))?;
            match session {
                SessionHandle::Ssh(s) => s.handle(),
            }
        };
        crate::process::list_remote_processes(handle, mode).await
    }

    pub async fn list_systemd_units(&self, session_id: &str) -> AppResult<Vec<String>> {
        let handle = {
            let sessions = self.sessions.lock().await;
            let session = sessions
                .get(session_id)
                .ok_or_else(|| AppError::msg("Session not found"))?;
            match session {
                SessionHandle::Ssh(s) => s.handle(),
            }
        };
        crate::systemd::list_remote_systemd_units(handle).await
    }

    pub async fn list_passwd_accounts(
        &self,
        session_id: &str,
    ) -> AppResult<crate::types::PasswdAccountsResult> {
        let handle = {
            let sessions = self.sessions.lock().await;
            let session = sessions
                .get(session_id)
                .ok_or_else(|| AppError::msg("Session not found"))?;
            match session {
                SessionHandle::Ssh(s) => s.handle(),
            }
        };
        crate::passwd::list_remote_passwd_accounts(handle).await
    }

    pub async fn complete_path(&self, session_id: &str, partial: &str) -> AppResult<Vec<String>> {
        let ssh = self.ssh_snapshot(session_id).await?;
        crate::path_complete::complete_remote_path_from_partial(ssh, partial).await
    }

    pub async fn kill_process(
        &self,
        session_id: &str,
        pid: u32,
        force: bool,
    ) -> AppResult<()> {
        let handle = {
            let sessions = self.sessions.lock().await;
            let session = sessions
                .get(session_id)
                .ok_or_else(|| AppError::msg("Session not found"))?;
            match session {
                SessionHandle::Ssh(s) => s.handle(),
            }
        };
        crate::process::kill_remote_process(handle, pid, force).await
    }

    pub async fn get_session_cwd(&self, session_id: &str) -> AppResult<String> {
        let sessions = self.sessions.lock().await;
        let session = sessions
            .get(session_id)
            .ok_or_else(|| AppError::msg("Session not found"))?;
        match session {
            SessionHandle::Ssh(s) => Ok(s.current_remote_cwd().await),
        }
    }

    pub async fn find_files(
        &self,
        request: crate::types::FindFilesRequest,
    ) -> AppResult<crate::types::FindFilesResult> {
        let normalized = crate::find::normalize_request(&request)?;
        let ssh = self.ssh_snapshot(&normalized.session_id).await?;
        let start_path = if normalized.path == "." {
            ssh.current_remote_cwd().await
        } else {
            ssh.resolve_remote_path(&normalized.path).await?
        };
        crate::find::find_remote_files(ssh.handle(), &start_path, normalized).await
    }

    pub async fn get_host_stats(
        &self,
        session_id: &str,
    ) -> AppResult<crate::types::HostStatsSnapshot> {
        let handle = {
            let sessions = self.sessions.lock().await;
            let session = sessions
                .get(session_id)
                .ok_or_else(|| AppError::msg("Session not found"))?;
            match session {
                SessionHandle::Ssh(s) => s.handle(),
            }
        };
        let mut snapshot = crate::host_stats::collect_remote(handle).await?;
        if let (Some(idle), Some(total)) = (snapshot.cpu_idle_jiffies, snapshot.cpu_total_jiffies) {
            let next = crate::host_stats::CpuJiffies { idle, total };
            let mut samples = self.host_cpu_samples.lock().await;
            if let Some(prev) = samples.get(session_id).copied() {
                if let Some(pct) = crate::host_stats::cpu_usage_from_jiffies(prev, next) {
                    snapshot.cpu_usage_percent = pct;
                }
            }
            samples.insert(session_id.to_string(), next);
        }
        Ok(snapshot)
    }

    pub async fn transfer_remote_file(
        &self,
        app: AppHandle,
        request: TransferRemoteRequest,
    ) -> AppResult<()> {
        if request.from_session_id == request.to_session_id {
            return Err(AppError::code("ERR_SAME_SESSION"));
        }

        let from_snap = self.ssh_snapshot(&request.from_session_id).await?;
        let from_path = from_snap.resolve_remote_path(&request.remote_path).await?;
        let recursive = sftp::is_remote_directory(&from_snap.handle(), &from_path)
            .await
            .unwrap_or(false);
        let size = if recursive {
            crate::path_size::remote_path_size(
                &from_snap.handle(),
                &from_path,
                true,
                None,
            )
            .await
            .unwrap_or(0)
        } else {
            crate::ssh::sftp::remote_file_size(&from_snap.handle(), &from_path)
                .await
                .unwrap_or(0)
        };
        let from_request = from_snap.connect_request().clone();

        let filename = std::path::Path::new(&from_path)
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| AppError::msg("无效的文件名"))?
            .to_string();

        let to_snap = {
            let sessions = self.sessions.lock().await;
            let to = sessions
                .get(&request.to_session_id)
                .ok_or_else(|| AppError::msg("目标会话不存在"))?;
            match to {
                SessionHandle::Ssh(s) => s.snapshot(),
            }
        };

        let to_dir = match request.remote_dir.filter(|d| !d.is_empty()) {
            Some(dir) => to_snap.resolve_remote_path(&dir).await?,
            None => to_snap.current_remote_cwd().await,
        };
        let to_path = format!("{}/{}", to_dir.trim_end_matches('/'), filename);
        let to_request = enrich_connect_request_from_bookmarks(&app, &to_snap.connect_request());
        let to_session_id = to_snap.session_id();

        let transfer_id =
            TransferRegistry::resolve_transfer_id(request.transfer_id.clone());
        let handle = self
            .transfers
            .begin(transfer_id.clone(), to_session_id.clone(), "send")
            .await;
        emit_transfer_progress(
            &app,
            &transfer_id,
            &to_session_id,
            &filename,
            0,
            size,
            "send",
            None,
            Some(&to_path),
        );
        let manager = self.clone();
        let app_bg = app.clone();
        let app_progress = app.clone();
        let progress_session_id = to_session_id.clone();
        let progress_transfer_id = transfer_id.clone();
        let registry_transfer_id = transfer_id.clone();
        let fname = filename.clone();
        let to_path_progress = to_path.clone();
        let cancel = handle.cancel;
        let sudo_password = request.sudo_password.clone();

        tokio::spawn(async move {
            let transfer_result = async {
                let from_request =
                    enrich_connect_request_from_bookmarks(&app_progress, &from_request);
                let to_request =
                    enrich_connect_request_from_bookmarks(&app_progress, &to_request);
                let from_conn = crate::ssh::client::open_transfer_connection(
                    &from_request,
                    Some(cancel.as_ref()),
                )
                .await?;
                let to_conn = crate::ssh::client::open_transfer_connection(
                    &to_request,
                    Some(cancel.as_ref()),
                )
                .await?;

                // Keyless cross-server send: relay through the already-authenticated
                // app sessions (cat for files, tar for directories). No source→dest
                // SSH keys or passwords required.
                let app_for_stream = app_progress.clone();
                let tid = progress_transfer_id.clone();
                let sid = progress_session_id.clone();
                let fname_progress = fname.clone();
                let dest = to_path_progress.clone();
                let sudo_password_send = sudo_password.clone();

                let relay = crate::ssh::stream_transfer::transfer_remote_path(
                    &from_conn.handle(),
                    &to_conn.handle(),
                    &from_path,
                    &to_path,
                    size,
                    recursive,
                    Some(cancel.clone()),
                    move |transferred, total| {
                        let _ = app_for_stream.emit(
                            "transfer-progress",
                            TransferProgressPayload {
                                transfer_id: tid.clone(),
                                session_id: sid.clone(),
                                filename: fname_progress.clone(),
                                transferred,
                                total,
                                method: Some(
                                    crate::ssh::stream_transfer::TRANSFER_METHOD_STREAM
                                        .to_string(),
                                ),
                                direction: "send".to_string(),
                                destination_path: Some(dest.clone()),
                            },
                        );
                    },
                )
                .await;

                match relay {
                    Ok(()) => Ok(()),
                    Err(err) if err.is_cancelled() => Err(err),
                    Err(err)
                        if preview_sudo::is_permission_denied(&err)
                            || err.to_string().to_lowercase().contains("permission denied") =>
                    {
                        // Directory tar extracts by archive entry name, so stage
                        // under /tmp/.tw-<id>/<basename> to keep the leaf name.
                        let tmp_dest = if recursive {
                            format!("/tmp/.tw-{}/{}", Uuid::new_v4(), fname)
                        } else {
                            format!("/tmp/.tw-{}", Uuid::new_v4())
                        };
                        crate::ssh::stream_transfer::transfer_remote_path(
                            &from_conn.handle(),
                            &to_conn.handle(),
                            &from_path,
                            &tmp_dest,
                            size,
                            recursive,
                            Some(cancel),
                            |_, _| {},
                        )
                        .await?;
                        let quoted_tmp = shell_quote_remote_path(&tmp_dest);
                        let quoted_dest = shell_quote_remote_path(&to_path);
                        preview_sudo::exec_remote_sudo(
                            &to_conn.handle(),
                            &format!("mv -f {quoted_tmp} {quoted_dest}"),
                            sudo_password_send.as_deref(),
                            "发送",
                            &to_path,
                        )
                        .await
                    }
                    Err(err) => Err(err),
                }
            }
            .await;

            manager.transfers.clear(&registry_transfer_id).await;

            if let Err(err) = transfer_result {
                if err.is_cancelled() {
                    if let Ok(to_conn) =
                        crate::ssh::client::open_transfer_connection(&to_request, None).await
                    {
                        let _ = crate::ssh::sftp::remove_remote_path(
                            &to_conn.handle(),
                            &to_path,
                        )
                        .await;
                    }
                    emit_transfer_complete(
                        &app_bg,
                        &registry_transfer_id,
                        &to_session_id,
                        "send",
                        crate::transfer::CANCELLED_MSG,
                        false,
                        vec![filename.clone()],
                        None,
                    );
                    return;
                }

                emit_transfer_complete(
                    &app_bg,
                    &registry_transfer_id,
                    &to_session_id,
                    "send",
                    &err.to_string(),
                    false,
                    vec![filename.clone()],
                    None,
                );
                return;
            }

            let success_message = format!("已发送到 {to_path}");

            emit_transfer_complete(
                &app_bg,
                &registry_transfer_id,
                &to_session_id,
                "send",
                &success_message,
                true,
                vec![filename],
                None,
            );

            let manager_refresh = manager.clone();
            let refresh_session_id = to_session_id.clone();
            tokio::spawn(async move {
                let _ = manager_refresh
                    .write_input(&refresh_session_id, "ls\r")
                    .await;
            });
        });

        Ok(())
    }

    pub async fn rename_path(
        &self,
        session_id: &str,
        path: &str,
        new_name: &str,
        sudo_password: Option<&str>,
    ) -> AppResult<()> {
        validate_fs_name(new_name)?;

        let ssh = self.ssh_snapshot(session_id).await?;
        let resolved = ssh.resolve_remote_path(path).await?;
        let parent = remote_parent_path(&resolved)?;
        let new_path = remote_join_path(&parent, new_name.trim());
        if let Err(err) =
            sftp::rename_remote_path(&ssh.handle(), &resolved, &new_path).await
        {
            if preview_sudo::is_permission_denied(&err) {
                let quoted_src = shell_quote_remote_path(&resolved);
                let quoted_dest = shell_quote_remote_path(&new_path);
                preview_sudo::exec_remote_sudo(
                    &ssh.handle(),
                    &format!("mv {quoted_src} {quoted_dest}"),
                    sudo_password,
                    "重命名",
                    &resolved,
                )
                .await?;
            } else {
                return Err(err);
            }
        }

        // Host tree reloads via SFTP; do not inject `ls` into the interactive PTY.
        Ok(())
    }

    pub async fn delete_path(
        &self,
        session_id: &str,
        path: &str,
        sudo_password: Option<&str>,
    ) -> AppResult<()> {
        let ssh = self.ssh_snapshot(session_id).await?;
        let resolved = ssh.resolve_remote_path(path).await?;
        if let Err(err) = sftp::remove_remote_path(&ssh.handle(), &resolved).await {
            if preview_sudo::is_permission_denied(&err) {
                let quoted = shell_quote_remote_path(&resolved);
                preview_sudo::exec_remote_sudo(
                    &ssh.handle(),
                    &format!("rm -rf {quoted}"),
                    sudo_password,
                    "删除",
                    &resolved,
                )
                .await?;
            } else {
                return Err(err);
            }
        }

        Ok(())
    }

    pub async fn move_path(
        &self,
        session_id: &str,
        path: &str,
        dest_dir: &str,
        sudo_password: Option<&str>,
    ) -> AppResult<()> {
        let ssh = self.ssh_snapshot(session_id).await?;
        let resolved = ssh.resolve_remote_path(path).await?;
        let dest = ssh.resolve_remote_path(dest_dir).await?;
        if !sftp::is_remote_directory(&ssh.handle(), &dest).await? {
            return Err(AppError::msg("目标必须是目录"));
        }
        if is_same_or_descendant_path(&resolved, &dest) {
            return Err(AppError::msg("不能移动到自身或其子目录"));
        }
        let file_name = remote_basename(&resolved)
            .ok_or_else(|| AppError::msg("无效的文件名"))?;
        let new_path = remote_join_path(&dest, file_name);
        if new_path == resolved {
            return Ok(());
        }
        if sftp::rename_remote_path(&ssh.handle(), &resolved, &new_path)
            .await
            .is_ok()
        {
            return Ok(());
        }

        let quoted_src = shell_quote_remote_path(&resolved);
        let quoted_dest = shell_quote_remote_path(&new_path);
        // SFTP rename often fails across mounts (EXDEV) or on odd names — use shell.
        // Cross-device `mv` may still fail; fall back to copy + remove.
        let mv_cmd = format!("mv -- {quoted_src} {quoted_dest}");
        let copy_rm_cmd =
            format!("cp -a -- {quoted_src} {quoted_dest} && rm -rf -- {quoted_src}");

        match crate::ssh::client::exec_command(&ssh.handle(), &mv_cmd).await {
            Ok(_) => Ok(()),
            Err(err) if preview_sudo::is_permission_denied(&err) => {
                match preview_sudo::exec_remote_sudo(
                    &ssh.handle(),
                    &mv_cmd,
                    sudo_password,
                    "移动",
                    &resolved,
                )
                .await
                {
                    Ok(()) => Ok(()),
                    Err(sudo_err) if is_cross_device_move_error(&sudo_err) => {
                        preview_sudo::exec_remote_sudo(
                            &ssh.handle(),
                            &copy_rm_cmd,
                            sudo_password,
                            "移动",
                            &resolved,
                        )
                        .await
                    }
                    Err(sudo_err) => Err(sudo_err),
                }
            }
            Err(err) if is_cross_device_move_error(&err) => {
                match crate::ssh::client::exec_command(&ssh.handle(), &copy_rm_cmd).await
                {
                    Ok(_) => Ok(()),
                    Err(copy_err) if preview_sudo::is_permission_denied(&copy_err) => {
                        preview_sudo::exec_remote_sudo(
                            &ssh.handle(),
                            &copy_rm_cmd,
                            sudo_password,
                            "移动",
                            &resolved,
                        )
                        .await
                    }
                    Err(copy_err) => Err(copy_err),
                }
            }
            Err(err) => Err(err),
        }
    }

    pub async fn create_path(
        &self,
        session_id: &str,
        parent_dir: &str,
        name: &str,
        kind: &str,
        sudo_password: Option<&str>,
    ) -> AppResult<()> {
        validate_fs_name(name)?;
        let kind = kind.trim().to_ascii_lowercase();
        if kind != "file" && kind != "directory" {
            return Err(AppError::msg("kind 必须是 file 或 directory"));
        }
        let ssh = self.ssh_snapshot(session_id).await?;
        let parent = ssh.resolve_remote_path(parent_dir).await?;
        if !sftp::is_remote_directory(&ssh.handle(), &parent).await? {
            return Err(AppError::msg("父路径必须是目录"));
        }
        let new_path = remote_join_path(&parent, name.trim());
        let result = if kind == "directory" {
            sftp::create_remote_directory(&ssh.handle(), &new_path).await
        } else {
            sftp::create_remote_empty_file(&ssh.handle(), &new_path).await
        };
        if let Err(err) = result {
            if preview_sudo::is_permission_denied(&err) {
                let quoted = shell_quote_remote_path(&new_path);
                let cmd = if kind == "directory" {
                    format!("mkdir -- {quoted}")
                } else {
                    format!("touch -- {quoted}")
                };
                preview_sudo::exec_remote_sudo(
                    &ssh.handle(),
                    &cmd,
                    sudo_password,
                    if kind == "directory" {
                        "新建文件夹"
                    } else {
                        "新建文件"
                    },
                    &parent,
                )
                .await?;
            } else {
                return Err(err);
            }
        }
        Ok(())
    }

    pub async fn copy_path(
        &self,
        session_id: &str,
        path: &str,
        dest_dir: &str,
        sudo_password: Option<&str>,
    ) -> AppResult<()> {
        let ssh = self.ssh_snapshot(session_id).await?;
        let resolved = ssh.resolve_remote_path(path).await?;
        let dest = ssh.resolve_remote_path(dest_dir).await?;
        if !sftp::is_remote_directory(&ssh.handle(), &dest).await? {
            return Err(AppError::msg("目标必须是目录"));
        }
        if is_same_or_descendant_path(&resolved, &dest) {
            return Err(AppError::msg("不能复制到自身或其子目录"));
        }
        let file_name = std::path::Path::new(&resolved)
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| AppError::msg("无效的文件名"))?;
        let new_path = remote_join_path(&dest, file_name);
        if new_path == resolved {
            return Err(AppError::msg("目标与源相同"));
        }
        let quoted_src = shell_quote_remote_path(&resolved);
        let quoted_dest = shell_quote_remote_path(&new_path);
        let cmd = format!("cp -a -- {quoted_src} {quoted_dest}");
        if let Err(err) = crate::ssh::client::exec_command(&ssh.handle(), &cmd).await {
            if preview_sudo::is_permission_denied(&err) {
                preview_sudo::exec_remote_sudo(
                    &ssh.handle(),
                    &cmd,
                    sudo_password,
                    "复制",
                    &resolved,
                )
                .await?;
            } else {
                return Err(err);
            }
        }
        Ok(())
    }

    pub async fn duplicate_path(
        &self,
        session_id: &str,
        path: &str,
        sudo_password: Option<&str>,
    ) -> AppResult<()> {
        let ssh = self.ssh_snapshot(session_id).await?;
        let resolved = ssh.resolve_remote_path(path).await?;
        let parent = remote_parent_path(&resolved)?;
        let base_name = std::path::Path::new(&resolved)
            .file_name()
            .and_then(|n| n.to_str())
            .ok_or_else(|| AppError::msg("无效的文件名"))?;
        let candidate = unique_copy_name(base_name);
        let dest = remote_join_path(&parent, &candidate);
        let quoted_src = shell_quote_remote_path(&resolved);
        let quoted_dest = shell_quote_remote_path(&dest);
        let cmd = format!("cp -a -- {quoted_src} {quoted_dest}");
        if let Err(err) = crate::ssh::client::exec_command(&ssh.handle(), &cmd).await {
            if preview_sudo::is_permission_denied(&err) {
                preview_sudo::exec_remote_sudo(
                    &ssh.handle(),
                    &cmd,
                    sudo_password,
                    "复制副本",
                    &resolved,
                )
                .await?;
            } else {
                return Err(err);
            }
        }
        Ok(())
    }

    pub async fn compress_path(
        &self,
        session_id: &str,
        path: &str,
        sudo_password: Option<&str>,
    ) -> AppResult<()> {
        let ssh = self.ssh_snapshot(session_id).await?;
        let resolved = ssh.resolve_remote_path(path).await?;
        let parent = remote_parent_path(&resolved)?;
        let basename = resolved
            .rsplit('/')
            .next()
            .filter(|name| !name.is_empty())
            .ok_or_else(|| AppError::msg("无效路径"))?;
        let archive_path = fs_archive::archive_output_path(&parent, basename);
        let cmd =
            fs_archive::remote_compress_command(&parent, basename, &archive_path);
        if let Err(err) = crate::ssh::client::exec_command(&ssh.handle(), &cmd).await {
            if preview_sudo::is_permission_denied(&err) {
                preview_sudo::exec_remote_sudo(
                    &ssh.handle(),
                    &cmd,
                    sudo_password,
                    "压缩",
                    &resolved,
                )
                .await?;
            } else {
                return Err(err);
            }
        }

        Ok(())
    }

    pub async fn extract_archive(
        &self,
        session_id: &str,
        path: &str,
        sudo_password: Option<&str>,
    ) -> AppResult<()> {
        let ssh = self.ssh_snapshot(session_id).await?;
        let resolved = ssh.resolve_remote_path(path).await?;
        let basename = resolved
            .rsplit('/')
            .next()
            .filter(|name| !name.is_empty())
            .ok_or_else(|| AppError::msg("无效路径"))?;
        let archive_kind = fs_archive::archive_kind_from_name(basename)
            .ok_or_else(|| AppError::msg("不支持的压缩格式"))?;
        let parent = remote_parent_path(&resolved)?;
        let cmd =
            fs_archive::remote_extract_command(archive_kind, &resolved, &parent)?;
        if let Err(err) = crate::ssh::client::exec_command(&ssh.handle(), &cmd).await {
            if preview_sudo::is_permission_denied(&err) {
                preview_sudo::exec_remote_sudo(
                    &ssh.handle(),
                    &cmd,
                    sudo_password,
                    "解压",
                    &resolved,
                )
                .await?;
            } else {
                return Err(err);
            }
        }

        Ok(())
    }

    pub fn emit_terminal_message(app: &AppHandle, session_id: &str, message: &str) {
        let _ = app.emit(
            "terminal-output",
            TerminalOutputPayload {
                session_id: session_id.to_string(),
                data: format!("\r\n\x1b[36m{message}\x1b[0m\r\n"),
            },
        );
    }
}

pub fn expand_path(path: &str) -> AppResult<String> {
    if path.starts_with("~/") {
        let home = dirs::home_dir().ok_or_else(|| AppError::msg("Home directory not found"))?;
        Ok(home.join(&path[2..]).to_string_lossy().to_string())
    } else if path == "~" {
        Ok(dirs::home_dir()
            .ok_or_else(|| AppError::msg("Home directory not found"))?
            .to_string_lossy()
            .to_string())
    } else {
        Ok(path.to_string())
    }
}

pub fn enrich_connect_request_from_bookmarks(
    app: &AppHandle,
    request: &SshConnectRequest,
) -> SshConnectRequest {
    let mut req = request.clone();
    let Ok(connections) = load_connections(app) else {
        return req;
    };
    let Some(saved) = connections.iter().find(|saved| {
        saved.host == req.host && saved.port == req.port && saved.username == req.username
    }) else {
        return req;
    };
    if let Some(password) = saved.password.clone().filter(|value| !value.is_empty()) {
        req.auth_method = AuthMethod::Password;
        req.password = Some(password);
    }
    req
}

pub fn default_download_dir() -> AppResult<String> {
    dirs::download_dir()
        .or_else(dirs::home_dir)
        .map(|p| p.join("TerminalWisely").to_string_lossy().to_string())
        .ok_or_else(|| AppError::msg("Download directory not found"))
}

pub fn saved_connection_from_request(
    name: &str,
    request: &SshConnectRequest,
) -> SavedConnection {
    SavedConnection {
        id: Uuid::new_v4().to_string(),
        name: name.to_string(),
        host: request.host.clone(),
        port: request.port,
        username: request.username.clone(),
        auth_method: request.auth_method.clone(),
        private_key_path: request.private_key_path.clone(),
        password: None,
        secret_id: None,
        os_id: None,
        os_name: None,
    }
}

pub fn seal_saved_passwords(
    connections: &mut [crate::types::SavedConnection],
    secrets: &dyn crate::secrets::SecretStore,
) -> Result<(), String> {
    for connection in connections {
        if let Some(password) = connection
            .password
            .clone()
            .filter(|value| !value.is_empty())
        {
            let id = connection
                .secret_id
                .clone()
                .filter(|value| !value.is_empty())
                .unwrap_or_else(|| format!("ssh-{}", connection.id));
            secrets.put(&id, &password)?;
            connection.secret_id = Some(id);
        }
        connection.password = None;
    }
    Ok(())
}

pub fn open_saved_passwords(
    connections: &mut [crate::types::SavedConnection],
    secrets: &dyn crate::secrets::SecretStore,
) -> Result<bool, String> {
    let mut migrated = false;
    for connection in connections {
        if let Some(password) = connection
            .password
            .clone()
            .filter(|value| !value.is_empty())
        {
            let id = connection
                .secret_id
                .clone()
                .filter(|value| !value.is_empty())
                .unwrap_or_else(|| format!("ssh-{}", connection.id));
            secrets.put(&id, &password)?;
            connection.secret_id = Some(id);
            migrated = true;
        }
        if let Some(id) = connection.secret_id.clone() {
            connection.password = secrets.get(&id)?;
        }
    }
    Ok(migrated)
}

pub fn update_matching_saved_connections_os(
    app: &AppHandle,
    request: &SshConnectRequest,
    os: &crate::ssh::probe::ServerOsProfile,
) -> AppResult<()> {
    let mut connections = load_connections(app)?;
    let mut changed = false;
    for conn in connections.iter_mut() {
        if conn.host == request.host
            && conn.port == request.port
            && conn.username == request.username
        {
            conn.os_id = Some(os.os_id.clone());
            conn.os_name = os.os_name.clone();
            changed = true;
        }
    }
    if changed {
        store_connections(app, &connections, crate::durable::WriteMode::KeepRecords)?;
    }
    Ok(())
}

pub fn request_from_saved(saved: &SavedConnection, password: Option<String>) -> SshConnectRequest {
    SshConnectRequest {
        host: saved.host.clone(),
        port: saved.port,
        username: saved.username.clone(),
        auth_method: saved.auth_method.clone(),
        password: password.or_else(|| saved.password.clone()),
        private_key_path: saved.private_key_path.clone(),
        passphrase: None,
        session_title: Some(saved.name.clone()),
    }
}

pub fn store_connections(
    app: &AppHandle,
    connections: &[SavedConnection],
    mode: crate::durable::WriteMode,
) -> AppResult<()> {
    let mut disk = connections.to_vec();
    let secrets = crate::secrets::FileVault::open(
        &crate::durable::app_roots(app).primary,
        crate::secrets::SSH_KEYCHAIN_SERVICE,
    )?;
    seal_saved_passwords(&mut disk, &secrets)?;
    let value = serde_json::json!({ "connections": disk });
    crate::durable::save_value(&crate::durable::app_roots(app), "connections.json", &value, mode)
        .map_err(AppError::msg)
}

pub fn load_connections(app: &AppHandle) -> AppResult<Vec<SavedConnection>> {
    let roots = crate::durable::app_roots(app);
    let value = crate::durable::load_value(&roots, "connections.json").map_err(AppError::msg)?;
    let mut connections: Vec<SavedConnection> = match value.get("connections") {
        Some(item) => serde_json::from_value(item.clone())?,
        None => Vec::new(),
    };
    let dir = crate::durable::app_roots(app).primary;
    let ids = connections
        .iter()
        .filter_map(|item| item.secret_id.clone().filter(|id| !id.is_empty()))
        .collect::<Vec<_>>();
    crate::secrets::FileVault::import_legacy_once(
        &dir,
        crate::secrets::SSH_KEYCHAIN_SERVICE,
        &ids,
        &crate::secrets::KeyringSecretStore::ssh(),
    )
    .map_err(AppError::msg)?;
    let secrets = crate::secrets::FileVault::open(&dir, crate::secrets::SSH_KEYCHAIN_SERVICE)
        .map_err(AppError::msg)?;
    let migrated = open_saved_passwords(&mut connections, &secrets).map_err(AppError::msg)?;
    if migrated {
        store_connections(app, &connections, crate::durable::WriteMode::KeepRecords)?;
    }
    Ok(connections)
}

fn device_key(host: &str, port: u16, username: &str) -> String {
    format!("{username}@{host}:{port}")
}

pub fn device_record_from_request(request: &SshConnectRequest) -> DeviceRecord {
    let now = chrono::Local::now().to_rfc3339();
    DeviceRecord {
        id: device_key(&request.host, request.port, &request.username),
        host: request.host.clone(),
        port: request.port,
        username: request.username.clone(),
        auth_method: request.auth_method.clone(),
        private_key_path: request.private_key_path.clone(),
        last_connected_at: now,
        connect_count: 1,
    }
}

pub fn request_from_device(device: &DeviceRecord, password: Option<String>) -> SshConnectRequest {
    SshConnectRequest {
        host: device.host.clone(),
        port: device.port,
        username: device.username.clone(),
        auth_method: device.auth_method.clone(),
        password,
        private_key_path: device.private_key_path.clone(),
        passphrase: None,
        session_title: None,
    }
}

pub fn record_device_history(app: &AppHandle, request: &SshConnectRequest) -> AppResult<DeviceRecord> {
    let mut devices = load_device_history(app)?;
    let key = device_key(&request.host, request.port, &request.username);
    let now = chrono::Local::now().to_rfc3339();

    if let Some(existing) = devices
        .iter_mut()
        .find(|device| device.id == key)
    {
        existing.last_connected_at = now.clone();
        existing.connect_count = existing.connect_count.saturating_add(1);
        existing.auth_method = request.auth_method.clone();
        existing.private_key_path = request.private_key_path.clone();
        let updated = existing.clone();
        devices.sort_by(|a, b| b.last_connected_at.cmp(&a.last_connected_at));
        store_device_history(app, &devices, crate::durable::WriteMode::KeepRecords)?;
        return Ok(updated);
    }

    let record = device_record_from_request(request);
    devices.insert(0, record.clone());
    store_device_history(app, &devices, crate::durable::WriteMode::KeepRecords)?;
    Ok(record)
}

pub fn store_device_history(
    app: &AppHandle,
    devices: &[DeviceRecord],
    mode: crate::durable::WriteMode,
) -> AppResult<()> {
    let value = serde_json::json!({ "devices": devices });
    crate::durable::save_value(
        &crate::durable::app_roots(app),
        "device-history.json",
        &value,
        mode,
    )
    .map_err(AppError::msg)
}

pub fn load_device_history(app: &AppHandle) -> AppResult<Vec<DeviceRecord>> {
    let value = crate::durable::load_value(
        &crate::durable::app_roots(app),
        "device-history.json",
    )
    .map_err(AppError::msg)?;
    match value.get("devices") {
        Some(item) => Ok(serde_json::from_value(item.clone())?),
        None => Ok(Vec::new()),
    }
}

fn validate_fs_name(name: &str) -> AppResult<()> {
    let trimmed = name.trim();
    if trimmed.is_empty() {
        return Err(AppError::msg("名称不能为空"));
    }
    if trimmed == "." || trimmed == ".." {
        return Err(AppError::msg("无效的名称"));
    }
    if trimmed.contains('/') || trimmed.contains('\\') {
        return Err(AppError::msg("名称不能包含路径分隔符"));
    }
    Ok(())
}

/// True when `candidate` is the same as `source` or nested under it.
pub fn is_same_or_descendant_path(source: &str, candidate: &str) -> bool {
    let src = normalize_remote_path(source);
    let cand = normalize_remote_path(candidate);
    if src.is_empty() || cand.is_empty() {
        return false;
    }
    if cand == src {
        return true;
    }
    let prefix = if src.ends_with('/') {
        src.clone()
    } else {
        format!("{src}/")
    };
    cand.starts_with(&prefix)
}

fn normalize_remote_path(path: &str) -> String {
    let mut out = path.trim().replace('\\', "/");
    while out.contains("//") {
        out = out.replace("//", "/");
    }
    if out.len() > 1 {
        out = out.trim_end_matches('/').to_string();
    }
    out
}

fn is_cross_device_move_error(err: &AppError) -> bool {
    let s = err.to_string().to_ascii_lowercase();
    s.contains("inter-device")
        || s.contains("cross-device")
        || s.contains("exdev")
        || s.contains("invalid cross-device link")
}

fn unique_copy_name(base_name: &str) -> String {
    // Prefer "name copy" / "name copy 2" before extension when present.
    let (stem, ext) = match base_name.rsplit_once('.') {
        Some((s, e)) if !s.is_empty() && !e.is_empty() && !s.contains('/') => {
            (s, Some(e))
        }
        _ => (base_name, None),
    };
    let with_ext = |label: &str| -> String {
        match ext {
            Some(e) => format!("{label}.{e}"),
            None => label.to_string(),
        }
    };
    // Backend always picks "… copy"; collision handled by cp failing (rare).
    with_ext(&format!("{stem} copy"))
}

#[cfg(test)]
mod fs_path_tests {
    use super::{
        is_cross_device_move_error, is_same_or_descendant_path, remote_basename,
        unique_copy_name, validate_fs_name,
    };
    use crate::error::AppError;

    #[test]
    fn rejects_bad_names() {
        assert!(validate_fs_name("").is_err());
        assert!(validate_fs_name("..").is_err());
        assert!(validate_fs_name("a/b").is_err());
        assert!(validate_fs_name("ok.txt").is_ok());
    }

    #[test]
    fn descendant_detection() {
        assert!(is_same_or_descendant_path("/a/b", "/a/b"));
        assert!(is_same_or_descendant_path("/a/b", "/a/b/c"));
        assert!(!is_same_or_descendant_path("/a/b", "/a/bc"));
        assert!(!is_same_or_descendant_path("/a/b", "/a"));
    }

    #[test]
    fn copy_name_keeps_extension() {
        assert_eq!(unique_copy_name("note.txt"), "note copy.txt");
        assert_eq!(unique_copy_name("README"), "README copy");
    }

    #[test]
    fn basename_keeps_brackets_and_spaces() {
        assert_eq!(
            remote_basename(
                "/media/Movies/Talkshow/Jimmy O. Yang Good Deal (2020) [1080p] [YTS.MX]"
            ),
            Some("Jimmy O. Yang Good Deal (2020) [1080p] [YTS.MX]")
        );
        assert_eq!(
            remote_basename("/media/a/Jimmy.O.Yang.Guess[TGx]/"),
            Some("Jimmy.O.Yang.Guess[TGx]")
        );
        assert_eq!(remote_basename("/"), None);
    }

    #[test]
    fn detects_cross_device_mv_errors() {
        assert!(is_cross_device_move_error(&AppError::msg(
            "远程命令失败，退出码 1: mv: inter-device move failed: '/a' to '/b'"
        )));
        assert!(is_cross_device_move_error(&AppError::msg("EXDEV: Invalid cross-device link")));
        assert!(!is_cross_device_move_error(&AppError::msg("Permission denied")));
    }
}

fn remote_parent_path(path: &str) -> AppResult<String> {
    let trimmed = path.trim_end_matches('/');
    if trimmed.is_empty() || trimmed == "/" {
        return Err(AppError::msg("无法操作根目录"));
    }
    if let Some((parent, _)) = trimmed.rsplit_once('/') {
        Ok(if parent.is_empty() {
            "/".to_string()
        } else {
            parent.to_string()
        })
    } else {
        Err(AppError::msg("无效的路径"))
    }
}

/// Basename of a remote Unix path (keeps spaces / `[]` / `()` intact).
fn remote_basename(path: &str) -> Option<&str> {
    let trimmed = path.trim_end_matches('/');
    if trimmed.is_empty() || trimmed == "/" {
        return None;
    }
    Some(match trimmed.rsplit_once('/') {
        Some((_, name)) if !name.is_empty() => name,
        _ => trimmed,
    })
}

fn remote_join_path(base: &str, segment: &str) -> String {
    format!(
        "{}/{}",
        base.trim_end_matches('/'),
        segment.trim_matches('/')
    )
}


#[cfg(test)]
mod ai_ssh_lease_tests {
    use super::assert_reconnect_allowed;

    #[test]
    fn reconnect_blocked_when_ai_lease_active() {
        assert!(assert_reconnect_allowed(true).is_err());
        assert!(assert_reconnect_allowed(false).is_ok());
    }
}

#[cfg(test)]
mod saved_password_tests {
    use super::{open_saved_passwords, seal_saved_passwords};
    use crate::secrets::{MemorySecretStore, SecretStore};
    use crate::types::{AuthMethod, SavedConnection};

    #[test]
    fn password_round_trip_keeps_bytes_out_of_json() {
        let secrets = MemorySecretStore::default();
        let mut connections = vec![SavedConnection {
            id: "h1".into(),
            name: "home".into(),
            host: "10.0.0.1".into(),
            port: 22,
            username: "me".into(),
            auth_method: AuthMethod::Password,
            private_key_path: None,
            password: Some(" pw ".into()),
            secret_id: None,
            os_id: None,
            os_name: None,
        }];
        assert!(open_saved_passwords(&mut connections, &secrets).unwrap());
        assert_eq!(connections[0].password.as_deref(), Some(" pw "));
        seal_saved_passwords(&mut connections, &secrets).unwrap();
        let raw = serde_json::to_string(&connections).unwrap();
        assert!(!raw.contains(" pw "));
        assert!(raw.contains("ssh-h1"));
        assert_eq!(secrets.get("ssh-h1").unwrap().as_deref(), Some(" pw "));
    }
}

#[cfg(test)]
mod port_forward_tests {
    use super::SessionManager;
    use crate::ssh::port_forward::PortClaim;

    fn claim(session: &str, label: &str, remote_port: u16) -> PortClaim {
        PortClaim {
            session_id: session.into(),
            server_label: label.into(),
            remote_host: "127.0.0.1".into(),
            remote_port,
            kind: crate::ssh::port_forward::ForwardKind::Local,
        }
    }

    #[tokio::test]
    async fn close_releases_only_that_sessions_local_ports() {
        let manager = SessionManager::new();
        manager
            .port_forwards
            .claim_for_test(3306, claim("sess-a", "db-a", 3306))
            .await
            .unwrap();
        manager
            .port_forwards
            .claim_for_test(5432, claim("sess-b", "db-b", 5432))
            .await
            .unwrap();
        manager.close("sess-a").await.unwrap();
        let left = manager.list_port_forwards().await;
        assert_eq!(left.len(), 1);
        assert_eq!(left[0].local_port, 5432);
        assert_eq!(left[0].server_label, "db-b");
    }

    #[tokio::test]
    async fn start_without_a_session_does_not_claim_the_port() {
        let manager = SessionManager::new();
        let err = manager
            .start_port_forward(
                "missing",
                "db-prod",
                "127.0.0.1",
                3306,
                3306,
                crate::ssh::port_forward::ForwardKind::Local,
            )
            .await
            .unwrap_err();
        assert!(err.to_string().contains("Session not found"));
        assert!(manager.list_port_forwards().await.is_empty());
    }
}
