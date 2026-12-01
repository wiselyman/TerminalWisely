export type LocalFileOpenActions = {
  activateLocalDesktop: () => void;
  openInFileWisely: (path: string) => void;
};

export async function openLocalFileInDesktop(path: string, actions: LocalFileOpenActions): Promise<void> {
  actions.activateLocalDesktop();
  actions.openInFileWisely(path);
}
