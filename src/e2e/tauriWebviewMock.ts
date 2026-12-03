type DragDropPayload =
  | { type: "enter"; paths: string[]; position: { x: number; y: number } }
  | { type: "over"; position: { x: number; y: number } }
  | { type: "drop"; paths: string[]; position: { x: number; y: number } }
  | { type: "leave" };

type DragDropHandler = (event: {
  payload: DragDropPayload;
}) => void | Promise<void>;

const webviewDragDropHandlers = new Set<DragDropHandler>();

export function __e2eDispatchWebviewDragDrop(payload: DragDropPayload) {
  for (const handler of [...webviewDragDropHandlers]) {
    void handler({ payload });
  }
}

export function getCurrentWebview() {
  const noopUnlisten = async () => {};
  return {
    label: "main",
    listen: noopUnlisten,
    onDragDropEvent: async (handler: DragDropHandler) => {
      webviewDragDropHandlers.add(handler);
      return async () => {
        webviewDragDropHandlers.delete(handler);
      };
    },
  };
}
