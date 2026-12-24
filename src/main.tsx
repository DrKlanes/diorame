
  import { createRoot } from "react-dom/client";
  import { LazyMotion, domAnimation } from "framer-motion";
  import App from "./App";
  import { AppErrorBoundary } from "./components/AppErrorBoundary";
  import { LanguageProvider } from "./i18n";
  import { getInitialLanguage } from "./i18n/detectLanguage";
  import { dictionaries } from "./i18n/dictionary";
  import { installAnalytics } from "./analytics/analytics";
  import { isSendWindowLaunch } from "./utils/sendWindow";
  import { installRangeTouch } from "./utils/rangeTouch";
  import "./fonts";
  import "./index.css";

  declare global {
    interface Window {
      /** index.html: «Diorame no se ha cargado», with a button to reload. */
      diorameLoadFailed?: () => void;
    }
  }

  // Una sola vez, antes del primer render: registra los listeners de salida
  // (visibilitychange / pagehide) que emiten session_depth. No envía nada aquí.
  // La ventana de «Enviar al móvil» no cuenta como otra visita.
  if (!isSendWindowLaunch(window.location.search)) installAnalytics();

  installRangeTouch();

  // Not painted without its words. index.html asks for their file at the same time as for this one: there is no wait in between.
  const language = getInitialLanguage();
  dictionaries[language].ask().then(() => createRoot(document.getElementById("root")!).render(
    <LanguageProvider initial={language}>
      <AppErrorBoundary>
        {/* Appearing and leaving, which is all the app's windows do (`m`). Moving by layout (`motion`) comes with FrameList. */}
        <LazyMotion features={domAnimation}>
          <App />
        </LazyMotion>
      </AppErrorBoundary>
    </LanguageProvider>
  ), () => window.diorameLoadFailed?.());
