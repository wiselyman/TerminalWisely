# Remove Kubernetes and Database Features Implementation Plan

> **For agentic workers:** Execute inline in this session, task-by-task. Keep all existing user changes. Each task uses test-first changes and ends with its focused verification.

**Goal:** Remove Kubernetes and database features and their historical artifacts while preserving Home, SSH Hosts, local/remote Terminal and Desktop, Linux AI, SSH credentials, and external kubeconfig files.

**Architecture:** Remove feature UI, stores, command surfaces, sidecar tools, dedicated backend modules, dependencies, test wiring, and history. Move the shared secret-store implementation out of the database namespace before deleting DB code. Add an idempotent startup cleanup for app-owned K8s/DB records and DB-only secrets; cleanup failures are reported and retried without blocking startup.

**Tech Stack:** React, TypeScript, Zustand, Tauri, Rust, Python sidecar, Vitest, pytest, Cargo tests, Playwright, repository smoke checks.

**Spec:** Approved conversation plan for removing K8s/Database while retaining local and remote Terminal/Desktop.

## Global Constraints

- Develop on `main`; preserve unrelated existing working-tree changes.
- Never remove SSH Hosts, SSH/AI credentials, Home/Hosts Terminal, Desktop applications, EditorWisely, or MarkWisely.
- Never remove user-owned external kubeconfig files such as `~/.kube/config`; remove only files under TerminalWisely app data that it imported or created.
- DB/K8s cleanup is best-effort, reports failed items, retries on next startup, and must not block app launch.
- Run `node scripts/check-no-agent-hardcoding.mjs` and `./scripts/run-all-tests.sh` before reporting completion.

## Review Focus

- Existing app data from the primary and legacy catalog roots — test cleanup of each app-owned record and retry after partial failure.
- Secret namespace overlap — test that SSH/AI secret namespaces and values survive DB cleanup.
- User kubeconfig outside app data — assert it remains untouched.
- Persisted navigation pointing at removed scopes — test startup falls back to Hosts without breaking saved hosts.
- Remote shell still working after removal of cluster-specific SSH-kubectl integration — test ordinary SSH terminal/API wiring remains registered.

---

## 要保住的旧行为

- Home opens the local interactive Terminal and local chat; Hosts opens the selected SSH session's Terminal, SFTP files, and remote Desktop.
- Home and SSH host sessions keep Terminal, file, and chat context isolated.
- Removing K8s/DB does not remove SSH host records, SSH/AI secrets, user kubeconfig outside app-owned directories, EditorWisely, or MarkWisely.
- On a startup cleanup failure, the app still opens and retries the failed cleanup on a later launch.

## 架构

- Frontend: `src/App.tsx`, `src/stores/sidebarViewStore.ts`, `src/stores/aiEngineerStore.ts`, `ConnectionPanel`, and shared AI/session scope components lose K8s/DB branches; delete feature-only `src/components/{k8s,db}`, `src/lib/{k8s,db}`, and K8s/DB stores while retaining generic host/local desktop and terminal code.
- Rust: move `src-tauri/src/db/secrets.rs` shared SecretStore, FileVault, KeyringSecretStore, and shared service constants to `src-tauri/src/secrets.rs`; update SSH and AI imports; implement idempotent K8s/DB data cleanup in `durable.rs`; remove `src-tauri/src/{db,k8s}` and their command registrations.
- Sidecar: remove K8s and database-only tools, prompts, dispatch and tests; preserve generic Linux terminal/SSH AI behavior.
- Product records: remove dedicated feature history from docs/images and feature-only tests/scripts/CI; rewrite current README, HANDOFF, TEST_MATRIX and smoke checks around Home, Hosts, Terminal and Desktop.

## 设计

- Main navigation contains Home and Hosts only. No K8s/Database tabs, sidebars, workbenches, AI modes, or specialized status bars remain.
- Local and remote Terminal/Desktop entry points remain in their existing places and preserve current behavior.
- At startup, the app silently performs cleanup when successful. On partial failure it reports the failed cleanup category using the existing app error/notification surface, launches normally, and retries on the next launch.

## Tasks

### Task 1: Extract shared secrets and safely clear app-owned legacy data

**Files:** `src-tauri/src/db/secrets.rs`, new `src-tauri/src/secrets.rs`, `src-tauri/src/durable.rs`, `src-tauri/src/lib.rs`, `src-tauri/src/session/mod.rs`, `src-tauri/src/ai_engineer/secrets.rs`.

- [x] Add Rust tests proving startup cleanup removes `db-connections.json`, `db-queries.json`, K8s catalogs/bindings and app-owned imported kubeconfigs from primary, mirror, and legacy data roots; does not remove connections/hosts, SSH/AI secret vaults, or external kubeconfig; and retries after a simulated per-item failure.
- [x] Run the focused tests and observe the missing cleanup behavior.
- [x] Move reusable SecretStore/FileVault/keyring implementation to `secrets`; keep DB-only service cleanup scoped to `com.wangyunfei.terminalwisely.db` and DB vault files. Add one-time cleanup marker only after successful full cleanup; preserve failure items for retry.
- [x] Wire cleanup at app initialization without blocking launch; update all shared SSH/AI secret imports to the neutral module.
- [x] Run focused Cargo tests and verify cleanup and secret preservation pass.

### Task 2: Remove K8s/DB navigation, state, and workspace UI

**Files:** `src/App.tsx`, `src/stores/sidebarViewStore.ts`, `src/stores/aiEngineerStore.ts`, `src/components/ConnectionPanel.tsx`, `src/components/WorkspaceWelcome.tsx`, relevant shared AI/session components and their tests.

- [x] Add failing tests that only Home/Hosts are valid sidebar scopes, invalid persisted K8s/DB scopes fall back to Hosts, AI workspace scope remains local/SSH Linux, and Home/Hosts Terminal/Desktop entrypoints remain present.
- [x] Run the focused Vitest tests and observe failures.
- [x] Remove K8s/DB workspace selection, saved scope migration, specialized AI modes/bindings, chat dispatch branches, sidebars, tabs, toolbars, and welcome content while preserving local/SSH functionality.
- [x] Run affected frontend unit tests; confirm Home/Hosts and Desktop tests pass.

### Task 3: Remove K8s/DB backend and sidecar APIs

**Files:** `src-tauri/src/{db,k8s}`, `src-tauri/src/commands/mod.rs`, `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml`, `agent-sidecar/app/k8s`, sidecar agent/tools/prompts modules and tests.

- [x] Add regression checks that the registered Tauri command surface contains ordinary SSH/SFTP/local terminal operations and does not require K8s/DB APIs; add a sidecar test asserting Linux/SSH tools still initialize without K8s/DB modules.
- [x] Run focused Rust/Python tests and observe missing/removal expectations.
- [x] Remove all K8s/DB commands, modules, schemas, tools, prompts, modes and dedicated tests. Remove database-only Cargo dependencies after confirming no non-DB references. Keep `serde_yaml` only if the remaining code still uses it.
- [x] Run `cargo test` and sidecar pytest; verify normal SSH, local Terminal, and Linux AI remain wired.

### Task 4: Remove feature-specific frontend modules, E2E, scripts, and CI

**Files:** feature-only `src/components/k8s`, `src/components/db`, `src/lib/k8s`, `src/lib/db`, related stores; `e2e/*k8s*`, `e2e/db-workbench.spec.ts`, feature snapshots; K8s scripts and workflow steps.

- [x] Add/update smoke assertions for Home/Hosts-only navigation, retained local/remote Terminal and Desktop entries, and absence of K8s/DB feature wiring.
- [x] Run the smoke check and observe failures on current feature wiring.
- [x] Delete feature-only modules and tests, remove K8s live cluster fixture/integration and CI steps, and keep/update `host-desktop`, `local-fs`, and Home Terminal E2E flows.
- [x] Run static smoke and relevant Playwright tests; verify the test runner no longer references removed suites or live-cluster prerequisites.

### Task 5: Remove historical feature artifacts and refresh current documentation

**Files:** K8s/DB-only files under `docs/superpowers/plans`, `docs/superpowers/specs`, and `docs/images`; `README.md`, `README.zh-CN.md`, `docs/HANDOFF.md`, `docs/TEST_MATRIX.md`.

- [x] Add static documentation checks that current product docs describe Home/Hosts local/remote Terminal and Desktop and contain no K8s/Database product sections or test rows.
- [x] Remove historical K8s/DB plans, specs, screenshots, and mixed history that only records the K8s/DB-specific UX; retain documents that describe shared SSH/Linux AI behavior.
- [x] Rewrite current README/HANDOFF/TEST_MATRIX to match the remaining product and test coverage in both languages.
- [x] Run docs/smoke checks, `node scripts/check-no-agent-hardcoding.mjs`, then `./scripts/run-all-tests.sh`; ensure Playwright Home/Hosts Terminal, Desktop and file paths pass.

## Acceptance

- App starts with only Home and Hosts navigation; local and SSH Terminal/Desktop workflows remain usable.
- No K8s or Database feature commands, modules, UI, tools, dependencies, tests, CI jobs, current-doc sections, or requested historical artifacts remain.
- Startup removes only app-owned K8s/DB state and DB-owned secrets; SSH/AI state and external kubeconfig files remain.
- Cleanup failures do not block startup and are retried.
- Static hardcoding check and full test suite pass.
