
  import { createRoot } from "react-dom/client";
  import App from "./App";
  import { AppErrorBoundary } from "./components/AppErrorBoundary";
  import { LanguageProvider } from "./i18n";
  import { installAnalytics } from "./analytics/analytics";
  import { isSendWindowLaunch } from "./utils/sendWindow";
  import { platform } from "./platform";
  import { installRangeTouch } from "./utils/rangeTouch";
  import "./fonts";
  import "./index.css";

  // Una sola vez, antes del primer render: registra los listeners de salida
  // (visibilitychange / pagehide) que emiten session_depth. No envía nada aquí.
  // La ventana de «Enviar al móvil» (v3.31.57) no cuenta como otra visita.
  if (platform.analytics && !isSendWindowLaunch(window.location.search)) installAnalytics();

  installRangeTouch();

  createRoot(document.getElementById("root")!).render(
    <LanguageProvider>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
    </LanguageProvider>
  );
