export function previewDockVisible(input: {
  minimized: boolean;
  tabCount: number;
  hostedByFileWisely: boolean;
}): boolean {
  return input.minimized && input.tabCount > 0 && !input.hostedByFileWisely;
}
