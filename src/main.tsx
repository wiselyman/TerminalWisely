import ReactDOM from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { applyAppTheme, resolveAppTheme } from "./lib/appTheme";
import { installTextEntryGuard } from "./lib/textEntryCase";
import "./i18n";
import { runE2eBootstrap } from "./e2eBootstrap";

applyAppTheme(resolveAppTheme());
installTextEntryGuard();
runE2eBootstrap();

// WKWebView wording for a stale Vite chunk after tauri/vite rebuild:
// "Importing a module script failed." Reload once so Office lazy chunks resolve.
window.addEventListener("vite:preloadError", (event) => {
  const key = "tw-chunk-reload-at";
  const last = Number(sessionStorage.getItem(key) ?? "0");
  if (Date.now() - last < 10_000) return;
  sessionStorage.setItem(key, String(Date.now()));
  event.preventDefault();
  window.location.reload();
});

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
