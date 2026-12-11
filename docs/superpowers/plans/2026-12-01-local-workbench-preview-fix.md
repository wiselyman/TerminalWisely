# Local Workbench PDF/Office preview fix

**Goal:** Local Workbench PDF opens via the WebView native engine; Office dynamic-import failures get a one-shot recovery path.

## 要保住的旧行为

- PreviewPanel floating PDF still uses NativePdfPreview
- Word/PPT/Excel still use OfficePackagePreview with parked nodes
- FileWisely PDF test id stays `filewisely-native-pdf`

## 架构

- `FileWiselyDocumentPreview` routes `pdf` to `NativePdfPreview` with bytes→blob URL (Chinese paths safe)
- `NativePdfPreview` accepts optional `bytes`
- `main.tsx` listens for `vite:preloadError` and reloads once

## 设计

- PDF: iframe native preview, not OFV pdf.js in Workbench
- If Excel/PPT chunk load fails after a hot rebuild, reload once instead of a dead empty pane
