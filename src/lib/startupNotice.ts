const CLEANUP_FAILURE_PREFIX = "cleanup-failed:";
const VAULT_RESET = "vault-reset";

export function splitStartupNotice(names: readonly string[]): {
  restored: string[];
  cleanupFailures: string[];
  vaultReset: boolean;
} {
  const restored: string[] = [];
  const cleanupFailures: string[] = [];
  let vaultReset = false;
  for (const name of names) {
    if (name === VAULT_RESET) {
      vaultReset = true;
    } else if (name.startsWith(CLEANUP_FAILURE_PREFIX)) {
      cleanupFailures.push(name.slice(CLEANUP_FAILURE_PREFIX.length).trim());
    } else {
      restored.push(name);
    }
  }
  return { restored, cleanupFailures, vaultReset };
}
