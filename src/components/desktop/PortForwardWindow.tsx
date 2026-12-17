import { Fragment, useCallback, useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useTranslation } from "react-i18next";
import {
  formatPortForwardFailure,
  holderOfLocalPort,
  parsePortForwardError,
  type PortForwardListener,
} from "../../lib/portForwardConflict";
import { connectAddress } from "../../lib/portForwardAddress";
import {
  DEFAULT_REMOTE_HOST,
  loadPortForwardRules,
  parsePort,
  savePortForwardRules,
  type PortForwardKind,
  type PortForwardRule,
} from "../../lib/portForwardRules";
import { ChromePlusIcon } from "../SidebarIcons";
import { PortForwardIcon } from "../WorkspaceToolIcons";
import { DesktopAppWindow } from "./DesktopAppWindow";
import "./PortForwardWindow.css";

type Props = {
  sessionId: string;
  serverId: string;
  serverLabel: string;
  connected: boolean;
};

type RowEdit = {
  id: string;
  name: string;
  remoteHost: string;
  remotePort: string;
  localPort: string;
  localTouched: boolean;
  kind: PortForwardKind;
};

type PickerState = null | { mode: "new" } | { mode: "edit"; rowId: string };

function fromRule(rule: PortForwardRule): RowEdit {
  return {
    id: rule.id,
    name: rule.name,
    remoteHost: rule.remoteHost,
    remotePort: String(rule.remotePort),
    localPort: String(rule.localPort),
    localTouched: true,
    kind: rule.kind,
  };
}

function blankRow(kind: PortForwardKind): RowEdit {
  return {
    id: crypto.randomUUID(),
    name: "",
    remoteHost: DEFAULT_REMOTE_HOST,
    remotePort: "",
    localPort: "",
    localTouched: false,
    kind,
  };
}

function toRule(row: RowEdit): PortForwardRule | null {
  const localPort = parsePort(row.localPort);
  if (localPort == null) return null;
  if (row.kind === "dynamic") {
    return {
      id: row.id,
      name: row.name.trim(),
      remoteHost: DEFAULT_REMOTE_HOST,
      remotePort: localPort,
      localPort,
      kind: "dynamic",
    };
  }
  const remotePort = parsePort(row.remotePort);
  if (remotePort == null) return null;
  return {
    id: row.id,
    name: row.name.trim(),
    remoteHost: row.kind === "remote" ? DEFAULT_REMOTE_HOST : row.remoteHost.trim() || DEFAULT_REMOTE_HOST,
    remotePort,
    localPort,
    kind: row.kind,
  };
}

function rulesFromRows(rows: RowEdit[]): PortForwardRule[] {
  return rows.flatMap((row) => {
    const rule = toRule(row);
    return rule ? [rule] : [];
  });
}

function activeListener(
  listeners: readonly PortForwardListener[],
  rule: PortForwardRule,
  sessionId: string,
): PortForwardListener | null {
  if (rule.kind === "remote") {
    return (
      listeners.find(
        (item) =>
          (item.kind ?? "local") === "remote" &&
          item.session_id === sessionId &&
          item.remote_port === rule.remotePort,
      ) ?? null
    );
  }
  return holderOfLocalPort(listeners, rule.localPort);
}

function sameListener(rule: PortForwardRule, holder: PortForwardListener, sessionId: string) {
  if ((holder.kind ?? "local") !== rule.kind || holder.session_id !== sessionId) return false;
  if (rule.kind === "dynamic") return holder.local_port === rule.localPort;
  if (rule.kind === "remote") {
    return holder.remote_port === rule.remotePort && holder.local_port === rule.localPort;
  }
  return (
    holder.local_port === rule.localPort &&
    holder.remote_host === rule.remoteHost &&
    holder.remote_port === rule.remotePort
  );
}

function shortKindKey(kind: PortForwardKind): string {
  if (kind === "remote") return "portForward.shortRemote";
  if (kind === "dynamic") return "portForward.shortDynamic";
  return "portForward.shortLocal";
}

function hintKey(kind: PortForwardKind): string {
  if (kind === "remote") return "portForward.hintRemote";
  if (kind === "dynamic") return "portForward.hintDynamic";
  return "portForward.hintLocal";
}

function IntentFlow({
  kind,
  t,
}: {
  kind: PortForwardKind;
  t: (key: string) => string;
}) {
  if (kind === "remote") {
    return (
      <div className="port-forward-intent-flow" aria-hidden="true">
        <span className="port-forward-intent-node">{t("portForward.nodeLocal")}</span>
        <span className="port-forward-intent-arrow">←</span>
        <span className="port-forward-intent-node">{t("portForward.nodeServer")}</span>
      </div>
    );
  }
  if (kind === "dynamic") {
    return (
      <div className="port-forward-intent-flow" aria-hidden="true">
        <span className="port-forward-intent-node">{t("portForward.nodeLocal")}</span>
        <span className="port-forward-intent-arrow">→</span>
        <span className="port-forward-intent-node">{t("portForward.nodeWeb")}</span>
      </div>
    );
  }
  return (
    <div className="port-forward-intent-flow" aria-hidden="true">
      <span className="port-forward-intent-node">{t("portForward.nodeServer")}</span>
      <span className="port-forward-intent-arrow">→</span>
      <span className="port-forward-intent-node">{t("portForward.nodeLocal")}</span>
    </div>
  );
}

function flowCaptionKey(kind: PortForwardKind): string {
  if (kind === "remote") return "portForward.cardRemoteFlow";
  if (kind === "dynamic") return "portForward.cardDynamicFlow";
  return "portForward.cardLocalFlow";
}

export function PortForwardWindow({ sessionId, serverId, serverLabel, connected }: Props) {
  const { t } = useTranslation("tools");
  const [rows, setRows] = useState<RowEdit[]>(() =>
    loadPortForwardRules(localStorage, serverId, sessionId).map(fromRule),
  );
  const [listeners, setListeners] = useState<PortForwardListener[]>([]);
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({});
  const [focusId, setFocusId] = useState<string | null>(null);
  const [picker, setPicker] = useState<PickerState>(null);

  useEffect(() => {
    setRows(loadPortForwardRules(localStorage, serverId, sessionId).map(fromRule));
    setRowErrors({});
    setPicker(null);
  }, [serverId, sessionId]);

  useEffect(() => {
    if (!focusId) return;
    document
      .querySelector<HTMLInputElement>(
        `[data-testid="port-forward-row"][data-row-id="${focusId}"] input[data-testid="port-forward-local-port"], [data-testid="port-forward-row"][data-row-id="${focusId}"] input[data-testid="port-forward-remote-port"]`,
      )
      ?.focus();
    setFocusId(null);
  }, [focusId]);

  const refresh = useCallback(async () => {
    try {
      const listed = await invoke<PortForwardListener[]>("port_forward_list");
      setListeners(Array.isArray(listed) ? listed : []);
    } catch {
      setListeners([]);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh, sessionId]);

  function commit(next: RowEdit[]) {
    setRows(next);
    savePortForwardRules(localStorage, serverId, sessionId, rulesFromRows(next));
  }

  function patch(id: string, update: (row: RowEdit) => RowEdit) {
    commit(rows.map((row) => (row.id === id ? update(row) : row)));
    setRowErrors((current) => {
      if (!current[id]) return current;
      const next = { ...current };
      delete next[id];
      return next;
    });
  }

  function openPickerForNew() {
    setPicker({ mode: "new" });
  }

  function pickIntent(kind: PortForwardKind) {
    if (!picker) return;
    if (picker.mode === "edit") {
      patch(picker.rowId, (current) => ({ ...current, kind }));
      setPicker(null);
      return;
    }
    const row = blankRow(kind);
    setRows((current) => [...current, row]);
    savePortForwardRules(
      localStorage,
      serverId,
      sessionId,
      rulesFromRows([...rows, row]),
    );
    setFocusId(row.id);
    setPicker(null);
  }

  async function start(row: RowEdit) {
    if (!connected) return;
    const rule = toRule(row);
    if (!rule) {
      setRowErrors((current) => ({ ...current, [row.id]: t("portForward.invalidPort") }));
      return;
    }
    const holder = activeListener(listeners, rule, sessionId);
    if (holder && sameListener(rule, holder, sessionId)) return;
    if (holder) {
      setRowErrors((current) => ({
        ...current,
        [row.id]: formatPortForwardFailure(
          {
            kind: "held",
            port: rule.kind === "remote" ? rule.remotePort : rule.localPort,
            holder: holder.server_label,
          },
          (key, options) => t(key, options),
        ),
      }));
      return;
    }
    try {
      await invoke("port_forward_start", {
        request: {
          session_id: sessionId,
          server_label: serverLabel.trim() || serverId.trim() || sessionId,
          remote_host: rule.remoteHost,
          remote_port: rule.remotePort,
          local_port: rule.localPort,
          kind: rule.kind,
        },
      });
      setRowErrors((current) => {
        const next = { ...current };
        delete next[row.id];
        return next;
      });
      await refresh();
    } catch (err) {
      const parsed = parsePortForwardError(String(err));
      const message = parsed
        ? formatPortForwardFailure(parsed, (key, options) => t(key, options))
        : String(err);
      setRowErrors((current) => ({ ...current, [row.id]: message }));
    }
  }

  async function stop(rule: PortForwardRule) {
    try {
      await invoke("port_forward_stop", {
        session_id: sessionId,
        kind: rule.kind,
        local_port: rule.localPort,
        remote_port: rule.remotePort,
      });
      setRowErrors((current) => {
        const next = { ...current };
        delete next[rule.id];
        return next;
      });
      await refresh();
    } catch (err) {
      const parsed = parsePortForwardError(String(err));
      const message = parsed
        ? formatPortForwardFailure(parsed, (key, options) => t(key, options))
        : String(err);
      setRowErrors((current) => ({ ...current, [rule.id]: message }));
    }
  }

  async function remove(row: RowEdit) {
    const rule = toRule(row);
    if (rule) {
      const holder = activeListener(listeners, rule, sessionId);
      if (holder && sameListener(rule, holder, sessionId)) await stop(rule);
    }
    commit(rows.filter((item) => item.id !== row.id));
  }

  return (
    <DesktopAppWindow
      appId="portforward"
      title={t("desktop.appPortForward")}
      showWindowTitle
      leading={<PortForwardIcon />}
      panelTestId="port-forward-window"
      floatTestId="port-forward-window-float"
      minimizeTestId="port-forward-minimize"
      maximizeTestId="port-forward-maximize"
      closeTestId="port-forward-close"
      bodyClassName="port-forward-body"
      preferredFrame={{ width: 640, height: 280 }}
      frameMin={{ width: 520, height: 200 }}
    >
      <div className="port-forward-window" data-testid="port-forward-body">
        {!connected ? (
          <p className="port-forward-meta">{t("portForward.disconnected")}</p>
        ) : null}
        {picker ? (
          <div className="port-forward-intent-picker" data-testid="port-forward-intent-picker">
            <div className="port-forward-intent-cards">
              <button
                type="button"
                className="port-forward-intent-card"
                data-testid="port-forward-intent-local"
                onClick={() => pickIntent("local")}
              >
                <IntentFlow kind="local" t={t} />
                <span className="port-forward-intent-title">{t("portForward.shortLocal")}</span>
                <span className="port-forward-intent-caption">{t(flowCaptionKey("local"))}</span>
              </button>
              <button
                type="button"
                className="port-forward-intent-card"
                data-testid="port-forward-intent-remote"
                onClick={() => pickIntent("remote")}
              >
                <IntentFlow kind="remote" t={t} />
                <span className="port-forward-intent-title">{t("portForward.shortRemote")}</span>
                <span className="port-forward-intent-caption">{t(flowCaptionKey("remote"))}</span>
              </button>
              <button
                type="button"
                className="port-forward-intent-card"
                data-testid="port-forward-intent-dynamic"
                onClick={() => pickIntent("dynamic")}
              >
                <IntentFlow kind="dynamic" t={t} />
                <span className="port-forward-intent-title">{t("portForward.shortDynamic")}</span>
                <span className="port-forward-intent-caption">{t(flowCaptionKey("dynamic"))}</span>
              </button>
            </div>
            <button
              type="button"
              className="port-forward-intent-cancel"
              data-testid="port-forward-intent-cancel"
              onClick={() => setPicker(null)}
            >
              {t("portForward.pickCancel")}
            </button>
          </div>
        ) : null}
        {!picker ? (
          <>
            <div className="port-forward-table-wrap">
              <table className="port-forward-table" data-testid="port-forward-table">
                <thead>
                  <tr>
                    <th className="port-forward-col-kind">{t("portForward.goal")}</th>
                    <th>{t("portForward.name")}</th>
                    <th className="port-forward-col-port">{t("portForward.remotePort")}</th>
                    <th className="port-forward-col-port">{t("portForward.localPort")}</th>
                    <th className="port-forward-col-actions" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => {
                    const rule = toRule(row);
                    const holder = rule ? activeListener(listeners, rule, sessionId) : null;
                    const listening =
                      holder != null && rule != null && sameListener(rule, holder, sessionId);
                    const blocked = holder != null && !listening;
                    const failure =
                      rowErrors[row.id] ||
                      (blocked && rule
                        ? formatPortForwardFailure(
                            {
                              kind: "held",
                              port: rule.kind === "remote" ? rule.remotePort : rule.localPort,
                              holder: holder.server_label,
                            },
                            (key, options) => t(key, options),
                          )
                        : "");
                    return (
                      <Fragment key={row.id}>
                        <tr data-testid="port-forward-row" data-row-id={row.id}>
                          <td>
                            <button
                              type="button"
                              className="port-forward-kind-chip"
                              data-testid="port-forward-kind"
                              data-kind={row.kind}
                              aria-label={t("portForward.goal")}
                              disabled={listening}
                              onClick={() => setPicker({ mode: "edit", rowId: row.id })}
                            >
                              {t(shortKindKey(row.kind))}
                            </button>
                          </td>
                          <td>
                            <input
                              aria-label={t("portForward.name")}
                              value={row.name}
                              onChange={(event) =>
                                patch(row.id, (current) => ({ ...current, name: event.target.value }))
                              }
                            />
                          </td>
                          <td>
                            <div className="port-forward-port">
                              {row.kind === "local" && row.remoteHost !== DEFAULT_REMOTE_HOST ? (
                                <span className="port-forward-meta">{row.remoteHost}</span>
                              ) : null}
                              {row.kind === "remote" ? (
                                <span className="port-forward-meta">{t("portForward.loopbackOnly")}</span>
                              ) : null}
                              <input
                                data-testid="port-forward-remote-port"
                                aria-label={t("portForward.remotePort")}
                                inputMode="numeric"
                                disabled={listening || row.kind === "dynamic"}
                                value={row.kind === "dynamic" ? "" : row.remotePort}
                                onChange={(event) => {
                                  const remotePort = event.target.value;
                                  patch(row.id, (current) => ({
                                    ...current,
                                    remotePort,
                                    localPort:
                                      current.kind === "local" && !current.localTouched
                                        ? remotePort
                                        : current.localPort,
                                  }));
                                }}
                              />
                            </div>
                          </td>
                          <td>
                            <input
                              data-testid="port-forward-local-port"
                              aria-label={t("portForward.localPort")}
                              inputMode="numeric"
                              disabled={listening}
                              value={row.localPort}
                              onChange={(event) =>
                                patch(row.id, (current) => ({
                                  ...current,
                                  localPort: event.target.value,
                                  localTouched: true,
                                }))
                              }
                            />
                          </td>
                          <td>
                            <div className="port-forward-actions">
                              {listening && rule ? (
                                <button
                                  type="button"
                                  data-testid="port-forward-stop"
                                  onClick={() => void stop(rule)}
                                >
                                  {t("portForward.stop")}
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  data-testid="port-forward-start"
                                  disabled={!connected}
                                  onClick={() => void start(row)}
                                >
                                  {t("portForward.start")}
                                </button>
                              )}
                              <button type="button" onClick={() => void remove(row)}>
                                {t("portForward.delete")}
                              </button>
                            </div>
                          </td>
                        </tr>
                        {listening && rule ? (
                          <tr>
                            <td colSpan={5}>
                              <div className="port-forward-result">
                                <div className="port-forward-result-text">
                                  <span
                                    className="port-forward-address-value"
                                    data-testid="port-forward-address"
                                  >
                                    {connectAddress(rule.kind, rule.localPort, rule.remotePort)}
                                  </span>
                                  <span className="port-forward-meta" data-testid="port-forward-hint">
                                    {t(hintKey(rule.kind))}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  data-testid="port-forward-copy"
                                  onClick={() => {
                                    const address = connectAddress(
                                      rule.kind,
                                      rule.localPort,
                                      rule.remotePort,
                                    );
                                    void navigator.clipboard.writeText(address).catch((err) => {
                                      setRowErrors((current) => ({
                                        ...current,
                                        [row.id]: String(err),
                                      }));
                                    });
                                  }}
                                >
                                  {t("portForward.copy")}
                                </button>
                              </div>
                            </td>
                          </tr>
                        ) : null}
                        {failure ? (
                          <tr>
                            <td className="port-forward-error" colSpan={5}>
                              {failure}
                            </td>
                          </tr>
                        ) : null}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <button
              type="button"
              className="port-forward-add"
              data-testid="port-forward-add"
              aria-label={t("portForward.add")}
              onClick={openPickerForNew}
            >
              <ChromePlusIcon />
            </button>
          </>
        ) : null}
      </div>
    </DesktopAppWindow>
  );
}
