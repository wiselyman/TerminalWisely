export function isWindowsHost(): boolean {
  const ua = navigator.userAgent.toLowerCase();
  const platform = navigator.platform?.toLowerCase() ?? "";
  return platform.includes("win") || ua.includes("windows");
}

export function isMacHost(): boolean {
  const ua = navigator.userAgent.toLowerCase();
  const platform = navigator.platform?.toLowerCase() ?? "";
  return platform.includes("mac") || ua.includes("macintosh");
}

/** OS id for the running desktop, matching `logoForOsId` keys (macos/windows/linux). */
export function localOsId(): string {
  if (isMacHost()) return "macos";
  if (isWindowsHost()) return "windows";
  return "linux";
}

/** CSS hook on `.app-shell` for platform-specific chrome (tabs, spacing). */
export function getPlatformShellClass(): string {
  if (isMacHost()) return "platform-macos";
  if (isWindowsHost()) return "platform-windows";
  return "platform-linux";
}
