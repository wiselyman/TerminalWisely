import type { PortForwardKind } from "./portForwardRules";

/** Address the user pastes into a client after a forward is listening. */
export function connectAddress(
  kind: PortForwardKind,
  localPort: number,
  remotePort: number,
): string {
  if (kind === "dynamic") return `socks5://127.0.0.1:${localPort}`;
  if (kind === "remote") return `127.0.0.1:${remotePort}`;
  return `127.0.0.1:${localPort}`;
}
