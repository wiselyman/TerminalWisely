import { useId } from "react";
import { fileTypeIconBody, fileTypeIconName } from "../lib/fileTypeIcon";

function scopeSvgIds(body: string, prefix: string) {
  return body
    .replace(/\bid=(["'])(.*?)\1/g, (_, quote: string, id: string) => `id=${quote}${prefix}${id}${quote}`)
    .replace(/url\(#(.*?)\)/g, (_, id: string) => `url(#${prefix}${id})`)
    .replace(/((?:xlink:)?href)=(["'])#(.*?)\2/g, (_, attr: string, quote: string, id: string) => `${attr}=${quote}#${prefix}${id}${quote}`);
}

export function FileTypeIcon({ name }: { name: string }) {
  const iconName = fileTypeIconName(name);
  const prefix = useId().replace(/:/g, "");
  return (
    <svg
      className="local-fs-entry-icon is-file-type"
      data-file-icon={iconName}
      viewBox="0 0 32 32"
      width={18}
      height={18}
      aria-hidden
      dangerouslySetInnerHTML={{ __html: scopeSvgIds(fileTypeIconBody(iconName), prefix) }}
    />
  );
}
