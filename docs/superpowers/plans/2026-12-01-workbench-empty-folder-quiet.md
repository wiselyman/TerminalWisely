# Workbench empty folder matches Files

**Goal:** Expanding an empty folder in Workbench tree shows no "Empty folder" row, same as Files tree.

## 要保住的旧行为

- Loading and permission-error rows under a folder still appear
- Files content pane empty copy unchanged
- Empty-folder expand still loads children (just no placeholder text)

## 架构

- Change only `EditorWiselyTree.renderDirectoryState` empty branch
- Update `e2e/filewisely-workspace.spec.ts` empty-folder assertion

## 设计

- Expanded empty directory: only the folder row; no nested "Empty folder" status
