
  import { createRoot } from "react-dom/client";
  import { LazyMotion, domAnimation } from "framer-motion";
  import App from "./App";
  import { AppErrorBoundary } from "./components/AppErrorBoundary";
  import { LanguageProvider } from "./i18n";
  import { installAnalytics } from "./analytics/analytics";
  import { isSendWindowLaunch } from "./utils/sendWindow";
  import { installRangeTouch } from "./utils/rangeTouch";
  import "./fonts";
  import "./index.css";

  // Una sola vez, antes del primer render: registra los listeners de salida
  // (visibilitychange / pagehide) que emiten session_depth. No envía nada aquí.
  // La ventana de «Enviar al móvil» no cuenta como otra visita.
  if (!isSendWindowLaunch(window.location.search)) installAnalytics();

  installRangeTouch();

  createRoot(document.getElementById("root")!).render(
    <LanguageProvider>
      <AppErrorBoundary>
        {/* Appearing and leaving, which is all the app's windows do (`m`). Moving by layout (`motion`) comes with FrameList. */}
        <LazyMotion features={domAnimation}>
          <App />
        </LazyMotion>
      </AppErrorBoundary>
    </LanguageProvider>
  );
