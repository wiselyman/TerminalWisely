use serde::Deserialize;
use tauri::State;

use crate::session::SessionManager;
use crate::ssh::port_forward::{ForwardKind, PortForwardListener};

#[derive(Debug, Deserialize)]
pub struct PortForwardStartRequest {
    pub session_id: String,
    pub server_label: String,
    pub remote_host: String,
    pub remote_port: u16,
    pub local_port: u16,
    pub kind: ForwardKind,
}

#[tauri::command]
pub async fn port_forward_list(
    sessions: State<'_, SessionManager>,
) -> Result<Vec<PortForwardListener>, String> {
    Ok(sessions.list_port_forwards().await)
}

#[tauri::command]
pub async fn port_forward_start(
    sessions: State<'_, SessionManager>,
    request: PortForwardStartRequest,
) -> Result<PortForwardListener, String> {
    sessions
        .start_port_forward(
            &request.session_id,
            &request.server_label,
            &request.remote_host,
            request.remote_port,
            request.local_port,
            request.kind,
        )
        .await
        .map_err(|err| err.to_string())
}

#[tauri::command]
pub async fn port_forward_stop(
    sessions: State<'_, SessionManager>,
    session_id: String,
    kind: ForwardKind,
    local_port: u16,
    remote_port: u16,
) -> Result<(), String> {
    sessions
        .stop_port_forward(&session_id, kind, local_port, remote_port)
        .await
        .map_err(|err| err.to_string())
}
