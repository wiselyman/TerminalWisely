"""Resolve and probe locally installed agent CLIs (Cursor / Codex / Claude)."""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import threading
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Literal

LocalCliKind = Literal["cursor", "codex", "claude"]

INSTALL_URLS: dict[str, str] = {
    "cursor": "https://cursor.com/docs/cli/installation",
    "codex": "https://chatgpt.com/download/",
    "claude": "https://claude.ai/code",
}

LOGIN_HINTS: dict[str, str] = {
    "cursor": "Sign in with Cursor in TerminalWisely (opens browser)",
    "codex": "Sign in with Codex in TerminalWisely (opens browser)",
    "claude": "Sign in with Claude in TerminalWisely (opens browser)",
}

# Keep auth probes short — bare `claude status` / `whoami` can hang for minutes.
# Windows cold starts (Defender scanning a Node shim) need longer than 3s.
_AUTH_TIMEOUT_SEC = 3.0
_AUTH_TIMEOUT_SEC_WINDOWS = 8.0
_PROBE_BUDGET_SEC = 6.0
_PROBE_BUDGET_SEC_WINDOWS = 12.0


@dataclass(frozen=True)
class ResolvedCli:
    kind: LocalCliKind
    binary: str
    argv_prefix: list[str]


def _is_executable(path: Path) -> bool:
    try:
        if not path.is_file():
            return False
        # Windows: X_OK is unreliable; existence of the file is enough for .exe.
        if _is_windows():
            return True
        return os.access(path, os.X_OK)
    except OSError:
        return False


def _is_windows() -> bool:
    return os.name == "nt"


_SHELL_PATH_CACHE: list[Path] | None = None
_WIN_PATH_CACHE: list[Path] | None = None
_PATH_MARKER = "__TWPATH__"


def _dedupe_paths(paths: list[Path]) -> list[Path]:
    seen: set[str] = set()
    out: list[Path] = []
    for path in paths:
        key = str(path)
        if not key or key in seen:
            continue
        seen.add(key)
        out.append(path)
    return out


def _static_user_bin_dirs() -> list[Path]:
    """Bin dirs a Dock / Finder launch usually omits from PATH."""
    home = Path.home()
    dirs: list[Path] = []
    if _is_windows():
        # Installers drop shims here. A GUI process often never inherited them.
        dirs.append(home / ".local" / "bin")
        appdata = (os.environ.get("APPDATA") or "").strip()
        if appdata:
            dirs.append(Path(appdata) / "npm")
        localappdata = (os.environ.get("LOCALAPPDATA") or "").strip()
        if localappdata:
            dirs.append(Path(localappdata) / "Programs" / "OpenAI" / "Codex" / "bin")
        install_dir = (os.environ.get("CODEX_INSTALL_DIR") or "").strip()
        if install_dir:
            dirs.append(Path(install_dir))
        return dirs
    install_dir = (os.environ.get("CODEX_INSTALL_DIR") or "").strip()
    if install_dir:
        dirs.append(Path(install_dir))
    dirs.append(home / ".local" / "bin")
    dirs.append(home / "bin")
    # Homebrew: Apple Silicon vs Intel. Neither is on a GUI app's default PATH.
    dirs.append(Path("/opt/homebrew/bin"))
    dirs.append(Path("/usr/local/bin"))
    return dirs


def _parse_marked_path(text: str) -> list[Path]:
    idx = text.rfind(_PATH_MARKER)
    if idx < 0:
        return []
    line = text[idx + len(_PATH_MARKER) :].split("\n", 1)[0].strip()
    return [Path(part) for part in line.split(":") if part]


def _login_shell() -> str | None:
    shell = (os.environ.get("SHELL") or "").strip()
    if shell and Path(shell).is_file():
        return shell
    for candidate in ("/bin/zsh", "/bin/bash"):
        if Path(candidate).is_file():
            return candidate
    return None


def _login_shell_path_dirs() -> list[Path]:
    """PATH the user's login shell would use (nvm, asdf, brew shellenv, …)."""
    global _SHELL_PATH_CACHE
    if _SHELL_PATH_CACHE is not None:
        return list(_SHELL_PATH_CACHE)
    shell = _login_shell()
    if shell is None or _is_windows():
        _SHELL_PATH_CACHE = []
        return []
    home = str(Path.home())
    env = {
        "HOME": home,
        "USER": os.environ.get("USER") or "",
        "LOGNAME": os.environ.get("LOGNAME") or os.environ.get("USER") or "",
        "SHELL": shell,
        "PATH": os.environ.get("PATH") or "/usr/bin:/bin",
        "TERM": "dumb",
        "LANG": os.environ.get("LANG") or "C",
    }
    try:
        result = subprocess.run(
            [shell, "-lc", f"printf '\\n{_PATH_MARKER}%s\\n' \"$PATH\""],
            capture_output=True,
            text=True,
            timeout=2.0,
            check=False,
            env=env,
        )
    except (OSError, subprocess.TimeoutExpired):
        _SHELL_PATH_CACHE = []
        return []
    dirs = _parse_marked_path(result.stdout or "")
    _SHELL_PATH_CACHE = dirs
    return list(dirs)


def _path_entry_searchable(raw: str) -> bool:
    """Skip entries whose stat can block the probe for a long time."""
    text = (raw or "").strip().strip('"')
    if not text:
        return False
    # Disconnected network shares stall os.stat for tens of seconds.
    if text.startswith("\\\\") or text.startswith("//"):
        return False
    return True


def _sanitized_search_path() -> str:
    kept: list[str] = []
    for raw in (os.environ.get("PATH") or "").split(os.pathsep):
        if _path_entry_searchable(raw):
            kept.append(raw.strip().strip('"'))
    return os.pathsep.join(kept)


def _read_windows_registry_path() -> str:
    """User + machine PATH as stored in the registry (not the process block)."""
    if not _is_windows():
        return ""
    try:
        import winreg
    except ImportError:
        return ""
    chunks: list[str] = []
    locations = (
        (winreg.HKEY_CURRENT_USER, r"Environment", "Path"),
        (
            winreg.HKEY_LOCAL_MACHINE,
            r"SYSTEM\CurrentControlSet\Control\Session Manager\Environment",
            "Path",
        ),
    )
    for hive, subkey, name in locations:
        try:
            with winreg.OpenKey(hive, subkey) as key:
                value, _typ = winreg.QueryValueEx(key, name)
        except OSError:
            continue
        if isinstance(value, str) and value.strip():
            chunks.append(value)
    return os.pathsep.join(chunks)


def _windows_registry_path_dirs() -> list[Path]:
    global _WIN_PATH_CACHE
    if not _is_windows():
        return []
    if _WIN_PATH_CACHE is not None:
        return list(_WIN_PATH_CACHE)
    raw = os.path.expandvars(_read_windows_registry_path())
    dirs: list[Path] = []
    for part in raw.split(os.pathsep):
        text = part.strip().strip('"')
        if _path_entry_searchable(text):
            dirs.append(Path(text))
    _WIN_PATH_CACHE = dirs
    return list(dirs)


def _extra_user_bin_dirs() -> list[Path]:
    """Dirs often missing from GUI-launched process PATH (Finder / Explorer / dock)."""
    return _dedupe_paths(
        _static_user_bin_dirs()
        + _login_shell_path_dirs()
        + _windows_registry_path_dirs()
    )


def _candidate_names(name: str) -> list[str]:
    names = [name]
    if _is_windows() and not name.lower().endswith((".exe", ".cmd", ".bat")):
        # npm / installer shims are often ``name.cmd`` (PATHEXT); also try .exe.
        names.extend([f"{name}.cmd", f"{name}.exe", f"{name}.bat"])
    return names


_KINDS: tuple[str, ...] = ("cursor", "codex", "claude")
# None = not loaded yet (lazy-read from TW_AI_AGENT_BIN_DIRS on first use).
_BIN_DIR_OVERRIDES: dict[str, str] | None = None


def _clean_bin_dirs(mapping: Any) -> dict[str, str]:
    out: dict[str, str] = {}
    if not isinstance(mapping, dict):
        return out
    for kind in _KINDS:
        raw = mapping.get(kind)
        if isinstance(raw, str) and raw.strip():
            out[kind] = raw.strip()
    return out


def set_bin_dir_overrides(mapping: dict[str, Any] | None) -> None:
    """Replace the per-agent install directories chosen in Settings."""
    global _BIN_DIR_OVERRIDES
    _BIN_DIR_OVERRIDES = _clean_bin_dirs(mapping or {})


def bin_dir_overrides() -> dict[str, str]:
    global _BIN_DIR_OVERRIDES
    if _BIN_DIR_OVERRIDES is None:
        try:
            loaded = json.loads(os.environ.get("TW_AI_AGENT_BIN_DIRS") or "{}")
        except ValueError:
            loaded = {}
        _BIN_DIR_OVERRIDES = _clean_bin_dirs(loaded)
    return dict(_BIN_DIR_OVERRIDES)


def _override_dirs(kind: str, bin_dir: str | None = None) -> list[Path]:
    """User-chosen install dir (and its ``bin``) searched before PATH.

    ``bin_dir`` (explicit, e.g. a probe preview) wins over the saved setting; an
    empty string means "no override".
    """
    raw = bin_dir if bin_dir is not None else bin_dir_overrides().get(kind, "")
    text = (raw or "").strip()
    if not text or not _path_entry_searchable(text):
        return []
    base = Path(os.path.expanduser(text))
    return [base, base / "bin"]


def _which_all(name: str, prefer_dirs: list[Path] | tuple[Path, ...] = ()) -> list[str]:
    found: list[str] = []
    seen: set[str] = set()
    for directory in prefer_dirs:
        for n in _candidate_names(name):
            candidate = directory / n
            if not _is_executable(candidate):
                continue
            path = str(candidate)
            if path not in seen:
                seen.add(path)
                found.append(path)
    search = _sanitized_search_path()
    first = shutil.which(name, path=search) if search else None
    if first:
        found.append(first)
        seen.add(first)
    for directory in _extra_user_bin_dirs():
        for n in _candidate_names(name):
            candidate = directory / n
            if not _is_executable(candidate):
                continue
            path = str(candidate)
            if path in seen:
                continue
            seen.add(path)
            found.append(path)
    return found


def _which(name: str, prefer_dirs: list[Path] | tuple[Path, ...] = ()) -> str | None:
    matches = _which_all(name, prefer_dirs)
    return matches[0] if matches else None


def _realpath(path: str) -> str:
    try:
        return str(Path(path).resolve())
    except OSError:
        return path


def _is_cursor_agent_binary(path: str) -> bool:
    """The installer exposes the same binary as ``agent`` and ``cursor-agent``."""
    return "cursor-agent" in _realpath(path)


def _cursor_versioned_agent() -> str | None:
    """Newest versioned binary when the ``~/.local/bin`` symlink was not created."""
    root = Path.home() / ".local" / "share" / "cursor-agent" / "versions"
    try:
        entries = list(root.iterdir()) if root.is_dir() else []
    except OSError:
        return None
    for directory in sorted(entries, key=lambda p: p.name, reverse=True):
        for name in _candidate_names("cursor-agent"):
            binary = directory / name
            if _is_executable(binary):
                return str(binary)
    return None


def _is_cursor_editor_shim(path: str) -> bool:
    """IDE ``cursor`` command opens Electron. It is not the agent CLI."""
    try:
        data = Path(path).read_bytes()[:4096]
    except OSError:
        return False
    text = data.decode("utf-8", errors="ignore")
    return "ELECTRON_RUN_AS_NODE" in text or "out/cli.js" in text


def resolve_cursor_cli(bin_dir: str | None = None) -> ResolvedCli | None:
    prefer = _override_dirs("cursor", bin_dir)
    for agent in _which_all("cursor-agent", prefer):
        return ResolvedCli(kind="cursor", binary=agent, argv_prefix=[agent])
    for named in _which_all("agent", prefer):
        if _is_cursor_agent_binary(named):
            return ResolvedCli(kind="cursor", binary=named, argv_prefix=[named])
    versioned = _cursor_versioned_agent()
    if versioned:
        return ResolvedCli(kind="cursor", binary=versioned, argv_prefix=[versioned])
    for cursor in _which_all("cursor"):
        if _is_cursor_editor_shim(cursor):
            continue
        return ResolvedCli(
            kind="cursor", binary=cursor, argv_prefix=[cursor, "agent"]
        )
    return None


def _codex_home() -> Path:
    raw = (os.environ.get("CODEX_HOME") or "").strip()
    return Path(raw) if raw else Path.home() / ".codex"


def _codex_exe_name() -> str:
    return "codex.exe" if _is_windows() else "codex"


def _codex_fallback_binaries() -> list[Path]:
    """
    Known install locations when `codex` is not on PATH.

    Covers official standalone installer (macOS / Linux / Windows), ChatGPT Desktop
    on macOS, and the plugin-appserver copy under CODEX_HOME.
    """
    exe = _codex_exe_name()
    codex_home = _codex_home()
    standalone_current = codex_home / "packages" / "standalone" / "current"
    candidates: list[Path] = [
        standalone_current / "bin" / exe,
        standalone_current / exe,
    ]

    if _is_windows():
        install_dir = (os.environ.get("CODEX_INSTALL_DIR") or "").strip()
        if install_dir:
            candidates.append(Path(install_dir) / exe)
        localappdata = (os.environ.get("LOCALAPPDATA") or "").strip()
        if localappdata:
            candidates.append(
                Path(localappdata) / "Programs" / "OpenAI" / "Codex" / "bin" / exe
            )
    else:
        install_dir = (os.environ.get("CODEX_INSTALL_DIR") or "").strip()
        if install_dir:
            candidates.append(Path(install_dir) / exe)
        candidates.append(Path.home() / ".local" / "bin" / exe)

    # macOS ChatGPT Desktop embeds the CLI (Dock name is ChatGPT).
    # Newer builds: Resources/codex-cli/bin/codex. Older builds: Resources/codex.
    if sys.platform == "darwin":
        for root in (Path("/Applications"), Path.home() / "Applications"):
            base = root / "ChatGPT.app" / "Contents" / "Resources"
            candidates.append(base / "codex-cli" / "bin" / "codex")
            candidates.append(base / "codex")

    candidates.append(codex_home / "plugins" / ".plugin-appserver" / exe)

    seen: set[str] = set()
    out: list[Path] = []
    for path in candidates:
        key = str(path)
        if key in seen:
            continue
        seen.add(key)
        out.append(path)
    return out


def resolve_codex_cli(bin_dir: str | None = None) -> ResolvedCli | None:
    codex = _which("codex", _override_dirs("codex", bin_dir))
    if codex:
        return ResolvedCli(kind="codex", binary=codex, argv_prefix=[codex])
    for candidate in _codex_fallback_binaries():
        if _is_executable(candidate):
            binary = str(candidate)
            return ResolvedCli(kind="codex", binary=binary, argv_prefix=[binary])
    return None


def resolve_claude_cli(bin_dir: str | None = None) -> ResolvedCli | None:
    claude = _which("claude", _override_dirs("claude", bin_dir))
    if claude:
        return ResolvedCli(kind="claude", binary=claude, argv_prefix=[claude])
    return None


def resolve_local_cli(
    kind: LocalCliKind, bin_dir: str | None = None
) -> ResolvedCli | None:
    if kind == "cursor":
        return resolve_cursor_cli(bin_dir)
    if kind == "codex":
        return resolve_codex_cli(bin_dir)
    if kind == "claude":
        return resolve_claude_cli(bin_dir)
    return None


def explicit_fake_env(kind: LocalCliKind) -> bool:
    key = {
        "cursor": "TW_AI_CURSOR_FAKE",
        "codex": "TW_AI_CODEX_FAKE",
        "claude": "TW_AI_CLAUDE_FAKE",
    }[kind]
    flag = (os.environ.get(key) or "").strip().lower()
    return flag in {"1", "true", "yes"}


def cli_spawn_env() -> dict[str, str]:
    """Env for local CLIs — never inject CURSOR_API_KEY (use CLI login instead)."""
    env = {k: v for k, v in os.environ.items() if isinstance(v, str)}
    env.pop("CURSOR_API_KEY", None)
    return env


def prepare_cli_argv(argv: list[str]) -> list[str]:
    """
    Windows CreateProcess cannot run ``.cmd`` / ``.bat`` directly (WinError 193).
    npm-style shims and our test stubs use those extensions — wrap with ``cmd.exe /c``.
    """
    if not argv or not _is_windows():
        return list(argv)
    first = str(argv[0]).lower()
    if first.endswith(".cmd") or first.endswith(".bat"):
        return ["cmd.exe", "/c", *argv]
    return list(argv)


def looks_like_auth_failure(text: str) -> bool:
    low = (text or "").lower()
    if not low:
        return False
    needles = (
        "authentication required",
        "not logged in",
        "please run 'agent login'",
        "please run \"agent login\"",
        "agent login",
        "cursor-agent login",
        "run 'login'",
        "please login",
        "please log in",
        "unauthorized",
        "cursor_api_key",
        '"loggedin": false',
        '"loggedin":false',
    )
    return any(n in low for n in needles)


def auth_check_argv(resolved: ResolvedCli) -> list[str]:
    """
    Kind-specific fast auth probe.

    Avoid bare `status` / `whoami` for Claude — those can hang indefinitely.
    Codex uses `login status` (not `status`).
    """
    prefix = list(resolved.argv_prefix)
    if resolved.kind == "codex":
        return [*prefix, "login", "status"]
    if resolved.kind == "claude":
        return [*prefix, "auth", "status"]
    return [*prefix, "status"]


def _parse_auth_output(out: str, returncode: int) -> tuple[bool, str]:
    """Map CLI stdout/stderr → (authenticated, detail)."""
    text = out or ""
    if looks_like_auth_failure(text):
        return False, "login_needed"
    stripped = text.strip()
    if stripped.startswith("{") and stripped.endswith("}"):
        try:
            data = json.loads(stripped)
        except json.JSONDecodeError:
            data = None
        if isinstance(data, dict) and "loggedIn" in data:
            ok = bool(data.get("loggedIn"))
            return ok, "ready" if ok else "login_needed"
    low = text.lower()
    if "logged in" in low and returncode == 0:
        return True, "ready"
    # Exit 0 with no login confirmation (common for a Windows .cmd shim) is not
    # proof of a session — otherwise the UI skips the browser sign-in.
    return False, "login_needed"


def _auth_timeout_sec() -> float:
    return _AUTH_TIMEOUT_SEC_WINDOWS if _is_windows() else _AUTH_TIMEOUT_SEC


def _probe_budget_sec() -> float:
    return _PROBE_BUDGET_SEC_WINDOWS if _is_windows() else _PROBE_BUDGET_SEC


def _auth_status(resolved: ResolvedCli) -> tuple[bool, str]:
    """Best-effort login check. Returns (ok, detail)."""
    argv = prepare_cli_argv(auth_check_argv(resolved))
    try:
        r = subprocess.run(
            argv,
            capture_output=True,
            text=True,
            timeout=_auth_timeout_sec(),
            env=cli_spawn_env(),
            check=False,
        )
    except subprocess.TimeoutExpired:
        # Binary exists; the auth command did not answer. Not "missing".
        return False, "probe_inconclusive"
    except OSError:
        return False, "probe_inconclusive"
    out = f"{r.stdout or ''}{r.stderr or ''}"
    return _parse_auth_output(out, r.returncode)


def _inconclusive_probe(kind: LocalCliKind) -> dict[str, Any]:
    return {
        "installed": False,
        "authenticated": False,
        "detail": "probe_inconclusive",
        "fake": False,
        "binary": "",
        "install_url": INSTALL_URLS.get(kind, ""),
        "login_hint": LOGIN_HINTS.get(kind, ""),
        "code": "probe_inconclusive",
    }


def _probe_local_cli_body(
    kind: LocalCliKind, bin_dir: str | None = None
) -> dict[str, Any]:
    """
    Product probe:
    - installed = binary on PATH (or known desktop/standalone locations for Codex)
    - authenticated = CLI login status (not API key)
    - fake only when TW_AI_*_FAKE is explicitly set (CI)
    """
    fake = explicit_fake_env(kind)
    install_url = INSTALL_URLS.get(kind, "")
    login_hint = LOGIN_HINTS.get(kind, "")
    if fake:
        return {
            "installed": True,
            "authenticated": True,
            "detail": "fake",
            "fake": True,
            "binary": "",
            "install_url": install_url,
            "login_hint": login_hint,
            "code": "fake",
        }
    resolved = resolve_local_cli(kind, bin_dir)
    if resolved is None:
        return {
            "installed": False,
            "authenticated": False,
            "detail": "install_needed",
            "fake": False,
            "binary": "",
            "install_url": install_url,
            "login_hint": login_hint,
            "code": "install_needed",
        }
    ok, detail = _auth_status(resolved)
    if detail == "probe_inconclusive":
        return {
            "installed": True,
            "authenticated": False,
            "detail": detail,
            "fake": False,
            "binary": resolved.binary,
            "install_url": install_url,
            "login_hint": login_hint,
            "code": "probe_inconclusive",
            "argv_prefix": list(resolved.argv_prefix),
        }
    if not ok:
        return {
            "installed": True,
            "authenticated": False,
            "detail": detail,
            "fake": False,
            "binary": resolved.binary,
            "install_url": install_url,
            "login_hint": login_hint,
            "code": "login_needed",
            "argv_prefix": list(resolved.argv_prefix),
        }
    return {
        "installed": True,
        "authenticated": True,
        "detail": detail,
        "fake": False,
        "binary": resolved.binary,
        "install_url": install_url,
        "login_hint": login_hint,
        "code": "ready" if detail == "ready" else detail,
        "argv_prefix": list(resolved.argv_prefix),
    }


def probe_local_cli(kind: LocalCliKind, bin_dir: str | None = None) -> dict[str, Any]:
    """Run the probe off a daemon thread so a stuck stat cannot pin the caller."""
    box: dict[str, Any] = {}
    error: list[BaseException] = []

    def _run() -> None:
        try:
            box["value"] = _probe_local_cli_body(kind, bin_dir)
        except BaseException as exc:  # noqa: BLE001 — re-raised on the caller thread
            error.append(exc)

    worker = threading.Thread(target=_run, daemon=True)
    worker.start()
    worker.join(_probe_budget_sec())
    if worker.is_alive():
        return _inconclusive_probe(kind)
    if error:
        raise error[0]
    return box["value"]
