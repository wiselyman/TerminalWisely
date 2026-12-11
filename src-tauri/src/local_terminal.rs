use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use anyhow::{anyhow, Result};
use once_cell::sync::Lazy;
use portable_pty::{native_pty_system, Child, CommandBuilder, MasterPty, PtySize};
#[cfg(windows)]
use tauri::Manager;
use tauri::{AppHandle, Emitter};
use uuid::Uuid;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum HostPlatform {
    Windows,
    Unix,
}

fn default_shell(platform: HostPlatform, shell_env: Option<&str>) -> PathBuf {
    match platform {
        HostPlatform::Windows => PathBuf::from("powershell.exe"),
        HostPlatform::Unix => shell_env
            .filter(|value| !value.trim().is_empty())
            .map(PathBuf::from)
            .unwrap_or_else(|| PathBuf::from("/bin/sh")),
    }
}

fn host_platform() -> HostPlatform {
    if cfg!(windows) {
        HostPlatform::Windows
    } else {
        HostPlatform::Unix
    }
}

fn coreutils_child_path(bin_dir: &Path, parent_path: Option<&str>) -> String {
    match parent_path.filter(|path| !path.is_empty()) {
        Some(path) => format!("{};{path}", bin_dir.to_string_lossy()),
        None => bin_dir.to_string_lossy().into_owned(),
    }
}

fn strip_powershell_bom(body: &str) -> &str {
    body.strip_prefix('\u{feff}').unwrap_or(body)
}

fn encode_powershell_command(body: &str) -> String {
    use base64::Engine;
    let bytes: Vec<u8> = body
        .encode_utf16()
        .flat_map(|unit| unit.to_le_bytes())
        .collect();
    base64::engine::general_purpose::STANDARD.encode(bytes)
}

/// Startup arguments for the local PowerShell process.
///
/// Alias cleanup is delivered as `-EncodedCommand` so an AllSigned or
/// RemoteSigned policy cannot reject the unsigned `coreutils-aliases.ps1`.
/// The process execution policy is left unchanged.
fn windows_powershell_args(alias_body: Option<&str>) -> Vec<String> {
    let mut args = vec!["-NoLogo".to_string()];
    if let Some(body) = alias_body
        .map(strip_powershell_bom)
        .filter(|body| !body.trim().is_empty())
    {
        args.push("-NoExit".into());
        args.push("-EncodedCommand".into());
        args.push(encode_powershell_command(body));
    }
    args
}

#[cfg(windows)]
fn bundled_coreutils_paths(app: &AppHandle) -> Option<(PathBuf, PathBuf)> {
    let resource_root = app.path().resource_dir().ok()?.join("windows-coreutils");
    let bin = resource_root.join("bin");
    let alias_script = resource_root.join("coreutils-aliases.ps1");
    (bin.join("coreutils.exe").is_file() && alias_script.is_file()).then_some((bin, alias_script))
}

#[derive(Clone, serde::Serialize)]
struct OutputPayload {
    id: String,
    data: String,
}

struct TerminalHandle {
    writer: Box<dyn Write + Send>,
    master: Arc<Mutex<Box<dyn MasterPty + Send>>>,
    child: Box<dyn Child + Send + Sync>,
}

static TERMINALS: Lazy<Mutex<HashMap<String, TerminalHandle>>> =
    Lazy::new(|| Mutex::new(HashMap::new()));

pub fn start(app: AppHandle, cols: u16, rows: u16) -> Result<String> {
    let id = format!("local-terminal:{}", Uuid::new_v4());
    let pair = native_pty_system().openpty(PtySize {
        rows: rows.max(1),
        cols: cols.max(1),
        pixel_width: 0,
        pixel_height: 0,
    })?;
    let shell = default_shell(host_platform(), std::env::var("SHELL").ok().as_deref());
    let mut command = CommandBuilder::new(shell);
    if host_platform() == HostPlatform::Windows {
        #[cfg(windows)]
        let alias_body = if let Some((bin, alias_script)) = bundled_coreutils_paths(&app) {
            let parent_path = std::env::var("PATH").ok();
            command.env("PATH", coreutils_child_path(&bin, parent_path.as_deref()));
            std::fs::read_to_string(&alias_script).ok()
        } else {
            None
        };
        #[cfg(not(windows))]
        let alias_body: Option<String> = None;
        for arg in windows_powershell_args(alias_body.as_deref()) {
            command.arg(arg);
        }
    }
    let child = pair.slave.spawn_command(command)?;
    drop(pair.slave);

    let master = Arc::new(Mutex::new(pair.master));
    let mut reader = master
        .lock()
        .map_err(|_| anyhow!("local terminal pty lock poisoned"))?
        .try_clone_reader()?;
    let writer = master
        .lock()
        .map_err(|_| anyhow!("local terminal pty lock poisoned"))?
        .take_writer()?;
    let id_for_reader = id.clone();
    let app_for_reader = app.clone();
    std::thread::spawn(move || {
        let mut buffer = [0u8; 8192];
        loop {
            match reader.read(&mut buffer) {
                Ok(0) | Err(_) => break,
                Ok(size) => {
                    let _ = app_for_reader.emit(
                        "local-terminal-output",
                        OutputPayload {
                            id: id_for_reader.clone(),
                            data: String::from_utf8_lossy(&buffer[..size]).into_owned(),
                        },
                    );
                }
            }
        }
        let _ = app_for_reader.emit("local-terminal-exit", id_for_reader.clone());
        stop(&id_for_reader);
    });

    TERMINALS.lock().unwrap().insert(
        id.clone(),
        TerminalHandle {
            writer,
            master,
            child,
        },
    );
    Ok(id)
}

pub fn input(id: &str, data: &str) -> Result<()> {
    let mut terminals = TERMINALS.lock().unwrap();
    let terminal = terminals
        .get_mut(id)
        .ok_or_else(|| anyhow!("local terminal not found"))?;
    terminal.writer.write_all(data.as_bytes())?;
    terminal.writer.flush()?;
    Ok(())
}

pub fn resize(id: &str, cols: u16, rows: u16) -> Result<()> {
    let terminals = TERMINALS.lock().unwrap();
    let terminal = terminals
        .get(id)
        .ok_or_else(|| anyhow!("local terminal not found"))?;
    terminal
        .master
        .lock()
        .map_err(|_| anyhow!("local terminal pty lock poisoned"))?
        .resize(PtySize {
            rows: rows.max(1),
            cols: cols.max(1),
            pixel_width: 0,
            pixel_height: 0,
        })?;
    Ok(())
}

pub fn stop(id: &str) {
    if let Some(mut terminal) = TERMINALS.lock().unwrap().remove(id) {
        let _ = terminal.child.kill();
        let _ = terminal.child.wait();
    }
}

#[cfg(test)]
mod tests {
    use super::{coreutils_child_path, default_shell, windows_powershell_args, HostPlatform};
    use base64::Engine;
    use portable_pty::{native_pty_system, CommandBuilder, PtySize};
    use std::io::Read;
    use std::path::Path;

    fn decode_powershell_command(encoded: &str) -> String {
        let bytes = base64::engine::general_purpose::STANDARD
            .decode(encoded)
            .expect("startup command is standard base64");
        let units = bytes
            .chunks(2)
            .map(|chunk| u16::from_le_bytes([chunk[0], chunk[1]]))
            .collect::<Vec<_>>();
        String::from_utf16(&units).expect("startup command is utf-16le")
    }

    #[test]
    fn windows_uses_powershell() {
        assert_eq!(
            default_shell(HostPlatform::Windows, Some("ignored.exe")),
            Path::new("powershell.exe")
        );
    }

    #[test]
    fn unix_uses_configured_shell_and_falls_back_when_missing() {
        assert_eq!(
            default_shell(HostPlatform::Unix, Some("/bin/zsh")),
            Path::new("/bin/zsh")
        );
        assert_eq!(
            default_shell(HostPlatform::Unix, Some("  ")),
            Path::new("/bin/sh")
        );
    }

    #[test]
    fn bundled_coreutils_precedes_parent_path_without_mutating_it() {
        let parent_path = String::from("C:\\Windows\\System32;C:\\Tools");
        let original = parent_path.clone();
        assert_eq!(
            coreutils_child_path(
                Path::new("C:\\App\\windows-coreutils\\bin"),
                Some(&parent_path)
            ),
            "C:\\App\\windows-coreutils\\bin;C:\\Windows\\System32;C:\\Tools"
        );
        assert_eq!(parent_path, original);
    }

    #[test]
    fn bundled_coreutils_path_works_when_parent_path_is_missing() {
        assert_eq!(
            coreutils_child_path(Path::new("C:\\App\\bin"), None),
            "C:\\App\\bin"
        );
    }

    #[test]
    fn windows_powershell_without_alias_script_only_hides_the_logo() {
        assert_eq!(windows_powershell_args(None), vec!["-NoLogo".to_string()]);
    }

    #[test]
    fn windows_powershell_runs_alias_cleanup_without_a_script_file() {
        let body = "\u{feff}$coreutilsNames = @(\r\n    'ls'\r\n)\r\n";
        let args = windows_powershell_args(Some(body));
        assert_eq!(
            args[..3],
            [
                "-NoLogo".to_string(),
                "-NoExit".to_string(),
                "-EncodedCommand".to_string()
            ]
        );
        assert_eq!(args.len(), 4);
        assert_eq!(
            decode_powershell_command(&args[3]),
            "$coreutilsNames = @(\r\n    'ls'\r\n)\r\n"
        );
        assert!(!args
            .iter()
            .any(|arg| arg == "-File" || arg == "-ExecutionPolicy"));
    }

    #[test]
    fn windows_powershell_ignores_an_empty_alias_script() {
        assert_eq!(
            windows_powershell_args(Some("\u{feff}  \r\n")),
            vec!["-NoLogo".to_string()]
        );
    }

    #[cfg(unix)]
    #[test]
    fn local_pty_accepts_input_resizes_and_returns_output() {
        let pair = native_pty_system()
            .openpty(PtySize {
                rows: 24,
                cols: 80,
                pixel_width: 0,
                pixel_height: 0,
            })
            .unwrap();
        let command = CommandBuilder::new("/bin/sh");
        let mut child = pair.slave.spawn_command(command).unwrap();
        drop(pair.slave);
        pair.master
            .resize(PtySize {
                rows: 30,
                cols: 100,
                pixel_width: 0,
                pixel_height: 0,
            })
            .unwrap();
        let size = pair.master.get_size().unwrap();
        assert_eq!((size.cols, size.rows), (100, 30));
        let mut writer = pair.master.take_writer().unwrap();
        writer.write_all(b"echo local-pty-ok\nexit\n").unwrap();
        drop(writer);
        let mut output = String::new();
        pair.master
            .try_clone_reader()
            .unwrap()
            .read_to_string(&mut output)
            .unwrap();
        let _ = child.wait();
        assert!(output.contains("local-pty-ok"));
    }
}
