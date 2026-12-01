// Builds src/lib/fileTypeIconData.json from the MIT vscode-icons set.
import { readFileSync, writeFileSync } from "node:fs";
import vm from "node:vm";

const languagesSource = readFileSync(new URL("./vendor/vscode-icons-languages.ts", import.meta.url), "utf8")
  .replace(/import[\s\S]*?;\n/, "")
  .replace("export const languages = ", "languages = ")
  .replace(/satisfies Record<string, Language>;?\s*$/, ";");
const extensionsSource = readFileSync(new URL("./vendor/vscode-icons-supportedExtensions.ts", import.meta.url), "utf8")
  .replace(/import[\s\S]*?;\n/g, "")
  .replace("export const extensions: FileCollection = ", "extensions = ");
const context = { languages: null, extensions: null };
vm.runInNewContext(`${languagesSource}\n${extensionsSource}`, context);

const iconSet = JSON.parse(readFileSync(new URL("../node_modules/@iconify-json/vscode-icons/icons.json", import.meta.url), "utf8"));
const entries = context.extensions.supported
  .filter((entry) => entry?.icon && !entry.disabled)
  .sort((left, right) => left.icon < right.icon ? -1 : left.icon > right.icon ? 1 : 0);

const languageFiles = {};
const languageExtensions = {};
const namedFiles = {};
const namedExtensions = {};
const missing = new Set();

function iconName(entry) {
  const slug = entry.icon.replaceAll("_", "-").toLowerCase();
  return entry.light ? `file-type-light-${slug}` : `file-type-${slug}`;
}

function languageIds(language) {
  const ids = Array.isArray(language.ids) ? language.ids : [language.ids];
  return ids.map((id) => String(id).toLowerCase());
}

function remember(map, key, name, score) {
  if (!iconSet.icons[name]) {
    missing.add(name);
    return;
  }
  const normalized = key.toLowerCase();
  const previous = map[normalized];
  if (!previous || score >= previous.score) map[normalized] = { name, score };
}

for (const entry of entries) {
  const name = iconName(entry);
  const slug = entry.icon.replaceAll("_", "-").toLowerCase();
  for (const language of entry.languages ?? []) {
    const ids = languageIds(language);
    for (const id of ids) {
      if (!/^[a-z0-9]+$/.test(id) || languageExtensions[id]) continue;
      remember(languageExtensions, id, name, 2);
    }
    for (const extension of language.knownExtensions ?? []) {
      const raw = String(extension);
      if (raw.startsWith(".")) {
        remember(languageFiles, raw, name, 2);
        continue;
      }
      const dedicated = ids.includes(raw.toLowerCase()) || slug === raw.toLowerCase();
      remember(languageExtensions, raw, name, dedicated ? 2 : 1);
    }
    for (const filename of language.knownFilenames ?? []) remember(languageFiles, filename, name, 2);
  }
  for (const extension of entry.extensions ?? []) {
    const raw = String(extension);
    if (entry.filename) remember(namedFiles, raw, name, 2);
    else remember(namedExtensions, raw.replace(/^\./, ""), name, 2);
  }
  for (const stem of entry.filenamesGlob ?? []) {
    for (const extension of entry.extensionsGlob ?? []) remember(namedFiles, `${stem}.${extension}`, name, 2);
  }
}

const files = {};
const extensions = {};
for (const [key, value] of Object.entries(languageFiles)) files[key] = value.name;
for (const [key, value] of Object.entries(namedFiles)) files[key] = value.name;
for (const [key, value] of Object.entries(languageExtensions)) extensions[key] = value.name;
for (const [key, value] of Object.entries(namedExtensions)) extensions[key] = value.name;

const used = new Set(["default-file", ...Object.values(files), ...Object.values(extensions)]);
const icons = {};
for (const name of used) {
  if (iconSet.icons[name]) icons[name] = iconSet.icons[name].body;
}

const data = { files, extensions, icons };
writeFileSync(new URL("../src/lib/fileTypeIconData.json", import.meta.url), JSON.stringify(data));
console.log(`files ${Object.keys(files).length}, extensions ${Object.keys(extensions).length}, icons ${Object.keys(icons).length}, missing ${missing.size}`);
if (missing.size) console.log([...missing].slice(0, 20).join(", "));
