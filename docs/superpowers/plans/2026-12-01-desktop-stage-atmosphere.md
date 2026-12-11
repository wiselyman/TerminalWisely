# Desktop stage atmosphere (no wallpaper)

**Goal:** Desktop stage looks intentional without a user wallpaper image.

## 要保住的旧行为

- Dock / menubar / float window behavior and testids unchanged
- Maximize still flush; stage still hosts icons and windows
- No Apple wallpaper assets or SF Pro

## 架构

- Richer Dual atmosphere lives in `--tw-stage-atmosphere` in `tokens.css`
- `.host-desktop-stage` and host desktop panels use that token
- Optional CSS-only grain via `::before` on `.host-desktop-stage`

## 设计

- Dark: graphite base + cool blue bloom + soft warm corner light + vignette
- Light: soft sky / cream mesh with gentle depth, not flat gray
- Glass chrome should read against a living field, not empty canvas
