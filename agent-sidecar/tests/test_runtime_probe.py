"""Runtime probe endpoint tests (local CLI install-gate)."""

from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.state import STORE


@pytest.fixture(autouse=True)
def _token(monkeypatch: pytest.MonkeyPatch, tmp_path) -> None:
    monkeypatch.setenv("TW_AI_TOKEN", "test-token")
    monkeypatch.setenv("TW_AI_DATA_DIR", str(tmp_path))
    STORE._runs.clear()


def _auth() -> dict[str, str]:
    return {"Authorization": "Bearer test-token"}


def test_runtime_probe_cursor_fake(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TW_AI_CURSOR_FAKE", "1")
    with TestClient(app) as client:
        r = client.get("/v1/runtime/probe?kind=cursor", headers=_auth())
        assert r.status_code == 200, r.text
        body = r.json()
        assert body["kind"] == "cursor"
        assert body["installed"] is True
        assert body.get("fake") is True


def test_runtime_probe_cursor_install_needed(monkeypatch, tmp_path) -> None:
    monkeypatch.setenv("PATH", str(tmp_path))
    monkeypatch.delenv("TW_AI_CURSOR_FAKE", raising=False)
    import app.runtime.local_cli as local_cli

    monkeypatch.setattr(local_cli, "_extra_user_bin_dirs", lambda: [])
    monkeypatch.setattr(local_cli, "_codex_fallback_binaries", lambda: [])
    monkeypatch.setattr(local_cli, "_cursor_versioned_agent", lambda: None)
    with TestClient(app) as client:
        r = client.get("/v1/runtime/probe?kind=cursor", headers=_auth())
        assert r.status_code == 200
        body = r.json()
        assert body["installed"] is False
        assert body["code"] == "install_needed"
        assert body.get("install_url")


def test_runtime_probe_builtin() -> None:
    with TestClient(app) as client:
        r = client.get("/v1/runtime/probe?kind=builtin", headers=_auth())
        assert r.status_code == 200
        body = r.json()
        assert body["kind"] == "builtin"
        assert body["installed"] is True


def test_runtime_probe_claude_fake(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("TW_AI_CLAUDE_FAKE", "1")
    with TestClient(app) as client:
        r = client.get("/v1/runtime/probe?kind=claude", headers=_auth())
        assert r.status_code == 200
        body = r.json()
        assert body["kind"] == "claude"
        assert body["installed"] is True
        assert body.get("fake") is True


def test_runtime_probe_unknown() -> None:
    with TestClient(app) as client:
        r = client.get("/v1/runtime/probe?kind=nope", headers=_auth())
        assert r.status_code == 422


# --- optional per-agent install directory -----------------------------------


def _fake_cli(directory, name: str):
    directory.mkdir(parents=True, exist_ok=True)
    path = directory / name
    path.write_text("#!/bin/sh\nexit 0\n")
    path.chmod(0o755)
    return path


@pytest.fixture
def isolated_search(monkeypatch, tmp_path):
    """No PATH / user-dir / known-location hits: only an override dir can find a CLI."""
    import app.runtime.local_cli as local_cli

    empty = tmp_path / "empty-path"
    empty.mkdir()
    monkeypatch.setenv("PATH", str(empty))
    monkeypatch.delenv("TW_AI_AGENT_BIN_DIRS", raising=False)
    for key in ("TW_AI_CURSOR_FAKE", "TW_AI_CODEX_FAKE", "TW_AI_CLAUDE_FAKE"):
        monkeypatch.delenv(key, raising=False)
    monkeypatch.setattr(local_cli, "_extra_user_bin_dirs", lambda: [])
    monkeypatch.setattr(local_cli, "_codex_fallback_binaries", lambda: [])
    monkeypatch.setattr(local_cli, "_cursor_versioned_agent", lambda: None)
    monkeypatch.setattr(local_cli, "_BIN_DIR_OVERRIDES", {})
    monkeypatch.setattr(local_cli, "_auth_status", lambda resolved: (True, "ready"))
    return local_cli


def test_override_dir_is_searched_for_each_cli(isolated_search, tmp_path) -> None:
    local_cli = isolated_search
    install = tmp_path / "custom"
    cli = _fake_cli(install, "codex")
    assert local_cli.resolve_codex_cli() is None
    resolved = local_cli.resolve_codex_cli(bin_dir=str(install))
    assert resolved is not None
    assert resolved.binary == str(cli)

    claude = _fake_cli(install, "claude")
    assert local_cli.resolve_local_cli("claude", bin_dir=str(install)).binary == str(claude)
    agent = _fake_cli(install, "cursor-agent")
    assert local_cli.resolve_local_cli("cursor", bin_dir=str(install)).binary == str(agent)


def test_override_dir_also_checks_its_bin_subfolder(isolated_search, tmp_path) -> None:
    local_cli = isolated_search
    cli = _fake_cli(tmp_path / "root" / "bin", "claude")
    resolved = local_cli.resolve_claude_cli(bin_dir=str(tmp_path / "root"))
    assert resolved is not None and resolved.binary == str(cli)


def test_missing_override_dir_falls_back_to_normal_search(
    isolated_search, monkeypatch, tmp_path
) -> None:
    local_cli = isolated_search
    on_path = _fake_cli(tmp_path / "on-path", "codex")
    monkeypatch.setenv("PATH", str(on_path.parent))
    resolved = local_cli.resolve_codex_cli(bin_dir=str(tmp_path / "does-not-exist"))
    assert resolved is not None and resolved.binary == str(on_path)


def test_override_dir_beats_path_hit(isolated_search, monkeypatch, tmp_path) -> None:
    local_cli = isolated_search
    on_path = _fake_cli(tmp_path / "on-path", "codex")
    chosen = _fake_cli(tmp_path / "chosen", "codex")
    monkeypatch.setenv("PATH", str(on_path.parent))
    resolved = local_cli.resolve_codex_cli(bin_dir=str(chosen.parent))
    assert resolved is not None and resolved.binary == str(chosen)


def test_set_bin_dir_overrides_cleans_input_and_drives_resolution(
    isolated_search, tmp_path
) -> None:
    local_cli = isolated_search
    cli = _fake_cli(tmp_path / "saved", "codex")
    local_cli.set_bin_dir_overrides(
        {"codex": f"  {cli.parent}  ", "claude": "", "nope": "/x", "cursor": None}
    )
    assert local_cli.bin_dir_overrides() == {"codex": str(cli.parent)}
    assert local_cli.resolve_local_cli("codex").binary == str(cli)


def test_bin_dir_overrides_load_from_env_json(isolated_search, monkeypatch, tmp_path) -> None:
    local_cli = isolated_search
    cli = _fake_cli(tmp_path / "env", "claude")
    monkeypatch.setattr(local_cli, "_BIN_DIR_OVERRIDES", None)
    monkeypatch.setenv("TW_AI_AGENT_BIN_DIRS", f'{{"claude": "{cli.parent}"}}')
    assert local_cli.resolve_local_cli("claude").binary == str(cli)
    monkeypatch.setattr(local_cli, "_BIN_DIR_OVERRIDES", None)
    monkeypatch.setenv("TW_AI_AGENT_BIN_DIRS", "not json")
    assert local_cli.bin_dir_overrides() == {}


def test_runtime_probe_uses_dir_query(isolated_search, tmp_path) -> None:
    cli = _fake_cli(tmp_path / "picked", "codex")
    with TestClient(app) as client:
        miss = client.get("/v1/runtime/probe?kind=codex", headers=_auth()).json()
        assert miss["installed"] is False
        hit = client.get(
            "/v1/runtime/probe",
            params={"kind": "codex", "dir": str(cli.parent)},
            headers=_auth(),
        ).json()
        assert hit["installed"] is True
        assert hit["binary"] == str(cli)
        assert hit["authenticated"] is True


def test_runtime_config_accepts_agent_bin_dirs(isolated_search, tmp_path) -> None:
    local_cli = isolated_search
    cli = _fake_cli(tmp_path / "cfg", "claude")
    with TestClient(app) as client:
        r = client.post(
            "/v1/runtime/config",
            json={"agent_bin_dirs": {"claude": str(cli.parent)}},
            headers=_auth(),
        )
        assert r.status_code == 200, r.text
        probe = client.get("/v1/runtime/probe?kind=claude", headers=_auth()).json()
        assert probe["installed"] is True and probe["binary"] == str(cli)
        cleared = client.post(
            "/v1/runtime/config", json={"agent_bin_dirs": {}}, headers=_auth()
        )
        assert cleared.status_code == 200
        assert local_cli.resolve_claude_cli() is None
