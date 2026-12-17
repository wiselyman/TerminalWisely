import type { PortForwardKind } from "./portForwardRules";

export type PortForwardListener = {
  kind?: PortForwardKind;
  local_port: number;
  session_id: string;
  server_label: string;
  remote_host: string;
  remote_port: number;
};

export type PortForwardFailure =
  | { kind: "held"; port: number; holder: string }
  | { kind: "busy"; port: number };

export function holderOfLocalPort(
  listeners: readonly PortForwardListener[],
  localPort: number,
): PortForwardListener | null {
  return (
    listeners.find((item) => (item.kind ?? "local") !== "remote" && item.local_port === localPort) ??
    null
  );
}

export function parsePortForwardError(message: string): PortForwardFailure | null {
  const held = message.match(/^ERR_PORT_HELD (\d+) ([\s\S]+)$/);
  if (held) {
    return { kind: "held", port: Number(held[1]), holder: held[2] };
  }
  const busy = message.match(/^ERR_PORT_BUSY (\d+)$/);
  if (busy) return { kind: "busy", port: Number(busy[1]) };
  return null;
}

export function formatPortForwardFailure(
  failure: PortForwardFailure,
  t: (key: string, options?: Record<string, unknown>) => string,
): string {
  if (failure.kind === "held") {
    return t("portForward.held", { port: failure.port, holder: failure.holder });
  }
  return t("portForward.busy", { port: failure.port });
}
