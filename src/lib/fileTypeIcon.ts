import data from "./fileTypeIconData.json";

type FileTypeIconData = {
  files: Record<string, string>;
  extensions: Record<string, string>;
  icons: Record<string, string>;
};

const icons = data as FileTypeIconData;

/** vscode-icons name for a file, matching its default extension and filename table. */
export function fileTypeIconName(name: string): string {
  const base = (name.split(/[/\\]/).pop() ?? name).toLowerCase();
  const named = icons.files[base];
  if (named) return named;
  if (!base.includes(".") && icons.extensions[base]) return icons.extensions[base];
  const parts = base.split(".");
  for (let index = 1; index < parts.length; index += 1) {
    const extension = parts.slice(index).join(".");
    const match = icons.extensions[extension];
    if (match) return match;
  }
  return "default-file";
}

export function fileTypeIconBody(iconName: string): string {
  return icons.icons[iconName] ?? icons.icons["default-file"] ?? "";
}
