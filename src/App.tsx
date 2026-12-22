import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { del } from 'idb-keyval';
import { readAutosave } from './utils/autosaveImages';
import { StrataProvider, useStrata } from './components/strata/StrataContext';
import { StrataCanvas } from './components/strata/StrataCanvas';
import { ControlsV2 } from './components/strata/ControlsV2';
import { useIsMobile } from './hooks/useIsMobile';
import { useLoadExampleScene } from './hooks/useLoadExampleScene';
import { MobileBlockScreenV2, ExportProgressV2, WelcomeModalV2, TourModalV2 } from './components/strata/modals';
import { TimelapseProgressV2 } from './components/strata/modals/TimelapseProgressV2';
import { timelapseProgress } from './components/strata/canvas/timelapseProgress';
import { ToastProvider } from './components/ui/toast-provider';
import { PwaQuietRegister, PwaUpdatePrompt } from './components/PwaUpdatePrompt';
import { isConnectionTestLaunch, isViewerAddress } from './constants/viewerScenes';
import { isSendWindowLaunch } from './utils/sendWindow';
import { PreviewPage } from './preview/PreviewPage';
import { useAutoSave, AUTOSAVE_KEY } from './hooks/useAutoSave';
import { clearAutosaveCopy, readAutosaveCopy } from './utils/autosaveCopy';
import { useMarkerPrewarm } from './hooks/useMarkerPrewarm';
import { initSoundsFromStorage } from './utils/soundManager';
import { analytics } from './analytics/analytics';
import { useIsStandalone } from './hooks/useIsStandalone';
import { useSaveLoad } from './hooks/useSaveLoad';
import { launchHub } from './utils/launchConsumer';
import { dropPendingOpen } from './hooks/useOpenPrompt';
import { useFileDrop } from './hooks/useFileDrop';
import { useImageImport, useImageAssetsPrune } from './hooks/useImageImport';
import { isPictureFile } from './constants/imageImport';
import { isPsdFile } from './utils/psdImport';
import { FileDropOverlay } from './components/strata/modals/FileDropOverlay';
import { ImageAdjustHost } from './components/strata/modals/ImageAdjustHost';
import { claimTourFirstRun, setTourOpen, useTourOpen } from './utils/tourFirstRun';
import { isViewerOpen, openViewerAt, setViewerOpen, useViewer } from './utils/viewerOpen';
import { pauseLiveViewWhileCovered } from './components/strata/canvas/idleGuard';
import { orbitTake } from './components/strata/canvas/orbitTake';
import { ViewerBoundary } from './components/strata/viewer/ViewerBoundary';
import { toast } from 'sonner@2.0.3';
import { useTranslation } from './i18n';
import { useGalleryOpen, isGalleryOpen, openFromOutside, showLaunchedFiles } from './hooks/useGalleryOpen';
import { dropAllowed } from './utils/fileDropGate';
import { isDiorLoadSlow, subscribeDiorLoadSlow } from './utils/diorLoader';

function AppContent() {
  const { state, dispatch } = useStrata();
  // The CINEMA video (v3.29.9) shows the timelapse's progress modal once its frames start (until then, a Super Riso wait
  // shows in ExportProgressV2).
  const encoding = useSyncExternalStore(timelapseProgress.subscribe, () => timelapseProgress.get() !== null);
  const loadExampleScene = useLoadExampleScene();
  const isStandalone = useIsStandalone();
  const [autosaveData, setAutosaveData] = useState<any>(null);
  const tourOpen = useTourOpen();
  const { t } = useTranslation();
  const { open: viewerOpen, project: viewerProject, focalLength: viewerFocalLength, address: viewerAddress, times: viewerTimes } = useViewer();
  // The viewer covers the editor: the live view underneath stops repainting until it closes (idleGuard.ts, v3.31.27).
  useEffect(() => (viewerOpen ? pauseLiveViewWhileCovered() : undefined), [viewerOpen]);
  const galleryOpen = useGalleryOpen();
  // A .dior that takes more than a second to open (v3.27.4): the welcome steps aside for the canvas wait.
  const openingSlow = useSyncExternalStore(subscribeDiorLoadSlow, isDiorLoadSlow);

  // Leer autosave al montar (si existe)
  useEffect(() => {
    // The safe copy (utils/autosaveCopy.ts) only when IndexedDB has no autosave, or cannot be read. On the web there is none.
    readAutosave(AUTOSAVE_KEY)
      .catch(() => null)
      .then(data => data ?? readAutosaveCopy())
      .then(data => { if (data) setAutosaveData(data); })
      .catch(() => {});
  }, []);

  // Sincronizar preferencia de sonidos desde localStorage al state
  useEffect(() => {
    const enabled = initSoundsFromStorage();
    if (enabled) dispatch({ type: 'SET_SOUNDS_ENABLED', payload: true });
  }, []);

  // Fondo de html/body sincronizado con el tema (claro #f8fafc / oscuro #050505 = canvas).
  // Defensa belt-and-suspenders contra overscroll/rubber-band iOS y pre-pintado del body:
  // el root es 100vh estático en standalone (100dvh en navegador, ver .app-root) y no debería asomar body en uso normal, pero en gestos de
  // overscroll o antes del primer paint puede asomar brevemente. Tema = estado JS
  // (no hay clase .dark en el DOM), por eso se cablea aquí.
  useEffect(() => {
    const bg = state.isDarkMode ? '#050505' : '#f8fafc';
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
  }, [state.isDarkMode]);

  // Mantiene al día el nº de capas que viaja como parámetro en artwork_exported
  // y session_depth. Dependencia escalar (un número, no estado del canvas): no
  // se re-dispara por dibujar. No emite ningún evento.
  useEffect(() => {
    analytics.layerCount(state.totalLayers);
  }, [state.totalLayers]);

  // Contexto del evento `exception` (modo y herramienta). Escalares; no emite nada.
  useEffect(() => {
    analytics.errorContext(state.mode, state.tool);
  }, [state.mode, state.tool]);

  // .dior abierto desde el sistema (doble clic) en la PWA instalada de escritorio: manifest file_handlers (v3.21.0).
  // Con launch_handler (v3.27.1) cada doble clic llega a esta misma ventana (utils/launchConsumer.ts). Queda enlazado para que «Guardar» escriba sobre él. El autoguardado pendiente no se borra.
  const { handleLoadProject } = useSaveLoad();
  const launchRef = useRef({ handleLoadProject, welcomeOpen: state.isWelcomeModalOpen, t });
  launchRef.current = { handleLoadProject, welcomeOpen: state.isWelcomeModalOpen, t };
  // A viewer link handed to this window (v3.31.60). It waits for what it would spoil: an export or a take (the viewer stops
  // the view being recorded), or a dialog, which would go on answering the keyboard under it (utils/fileDropGate.ts).
  const [viewerLink, setViewerLink] = useState<URL | null>(null);
  useEffect(() => {
    if (!viewerLink) return;
    const open = () => {
      if (orbitTake.getStatus().recording || !dropAllowed({
        exporting: dropRef.current.exporting,
        openModals: document.querySelectorAll('[aria-modal="true"]').length,
        welcomeOpen: dropRef.current.welcomeOpen && !isViewerOpen(),
        galleryOpen: isGalleryOpen(),
      })) return false;
      setViewerLink(null);
      openFromOutside(() => openViewerAt(viewerLink));
      return true;
    };
    if (open()) return;
    const timer = window.setInterval(() => { if (open()) window.clearInterval(timer); }, 300);
    return () => window.clearInterval(timer);
  }, [viewerLink]);
  useEffect(() => launchHub.subscribe({
    one: ({ file, handle }, isCurrent) => {
      // With the gallery open (v3.27.0) it closes first: the file opens as if chosen on a card.
      openFromOutside(() => launchRef.current.handleLoadProject(file, handle, () => {
        if (launchRef.current.welcomeOpen) dispatch({ type: 'TOGGLE_WELCOME_MODAL' });
      }, isCurrent));
    },
    // Varios a la vez (v3.27.1): la galería los enseña en «Abiertos» y no abre ninguno.
    many: launched => {
      dropPendingOpen();
      setTourOpen(false);
      showLaunchedFiles(launched);
    },
    // A .dior shared to the app while this window was open (v3.31.45): the file does not arrive, the drawing here stays.
    shareLost: () => { toast(launchRef.current.t('toast.share.lost')); },
    viewer: link => {
      dropPendingOpen();
      setTourOpen(false);
      setViewerLink(link);
    },
  }), []);

  // Arrastrar un archivo a la ventana = Abrir (mismo cargador, misma validación por contenido). Solo con el welcome o la
  // galería (v3.27.0, que la cierra) como único diálogo abierto, y nunca durante un export (utils/fileDropGate.ts).
  const dropRef = useRef({ exporting: state.isExporting, welcomeOpen: state.isWelcomeModalOpen });
  dropRef.current = { exporting: state.isExporting, welcomeOpen: state.isWelcomeModalOpen };
  const { importPictures } = useImageImport();
  useImageAssetsPrune();
  const fileDragging = useFileDrop(
    files => {
      // Pictures (v3.30.0; several at once and PSD since v3.30.9) come in as layers of the open drawing; anything else is
      // opened as a project (the first file).
      const pictures = files.filter(f => isPictureFile(f) || isPsdFile(f));
      if (pictures.length) {
        openFromOutside(() => {
          if (dropRef.current.welcomeOpen) dispatch({ type: 'TOGGLE_WELCOME_MODAL' });
          void importPictures(pictures);
        });
        return;
      }
      const file = files[0];
      openFromOutside(() => launchRef.current.handleLoadProject(file, null, () => {
        if (dropRef.current.welcomeOpen) dispatch({ type: 'TOGGLE_WELCOME_MODAL' });
      }));
    },
    () => dropAllowed({
      exporting: dropRef.current.exporting,
      openModals: document.querySelectorAll('[aria-modal="true"]').length + (isViewerOpen() ? 1 : 0),
      welcomeOpen: dropRef.current.welcomeOpen,
      galleryOpen: isGalleryOpen(),
    }),
  );

  // Mantener el autosave actualizado cada 30s cuando isDirty
  const { suspendAutosave, resumeAutosave } = useAutoSave();
  useMarkerPrewarm();

  const handleLoadExample = async () => {
    handleDismissAutosave();
    await loadExampleScene();
    dispatch({ type: 'TOGGLE_WELCOME_MODAL' });
    analytics.welcomeModal('load_example');
  };

  const handleRestoreAutosave = () => {
    if (!autosaveData) return;

    // Suspender autosave antes del del() para evitar race condition:
    // un set() in-flight no puede reescribir la clave después del delete.
    suspendAutosave();

    dispatch({ type: 'LOAD_PROJECT', payload: autosaveData });

    void clearAutosaveCopy();
    del(AUTOSAVE_KEY)
      .then(() => { resumeAutosave(); })
      .catch((err) => {
        console.error('[autosave] del failed:', err);
        resumeAutosave();
      });

    setAutosaveData(null);
    dispatch({ type: 'TOGGLE_WELCOME_MODAL' });
    analytics.welcomeModal('restore_autosave');
  };

  const handleDismissAutosave = () => {
    if (!autosaveData) return;
    del(AUTOSAVE_KEY).catch(() => {});
    void clearAutosaveCopy();
    setAutosaveData(null);
  };

  const handleCloseWelcome = () => {
    handleDismissAutosave();
    dispatch({ type: 'TOGGLE_WELCOME_MODAL' });
    analytics.welcomeModal('dismissed');
  };

  // "Start drawing" of a first-time user: tour video. Never for restore, .dior or example (they use other exits).
  const handleStart = () => {
    const hadAutosave = autosaveData !== null;
    handleCloseWelcome();
    if (claimTourFirstRun(hadAutosave)) setTourOpen(true);
  };

  const handleCloseTour = () => {
    setTourOpen(false);
    requestAnimationFrame(() => document.querySelector<HTMLElement>('canvas[data-drawing-canvas]')?.focus());
  };

  return (
    <div className={`app-root ${isStandalone ? 'app-root--standalone' : 'app-root--browser'} relative w-full overflow-hidden font-manrope select-none transition-colors duration-200 bg-slate-50 text-[#353535]`}>
      {/* Global interaction lock */}
      <style dangerouslySetInnerHTML={{__html: `
          * { -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }
      `}} />

      <StrataCanvas />
      <ControlsV2 />
      <WelcomeModalV2
        // Hidden under the tour and the gallery (v3.27.0), never stacked: Escape would close both, and closing the welcome
        // drops the autosave. A load from the gallery closes it (GalleryPanel, toggled like a drop).
        open={state.isWelcomeModalOpen && !tourOpen && !viewerOpen && !galleryOpen && !openingSlow}
        onClose={handleCloseWelcome}
        onStart={handleStart}
        onLoadExample={handleLoadExample}
        onRestoreAutosave={autosaveData ? handleRestoreAutosave : undefined}
        isMidSession={state.shapes.length > 0}
        dark={state.isDarkMode}
      />
      <TourModalV2 open={tourOpen} onClose={handleCloseTour} dark={state.isDarkMode} />
      {/* The diorama viewer over the editor (v3.31.16, from the welcome): it reads no state; closing it brings the welcome back. */}
      {viewerOpen && <ViewerBoundary onFail={() => { setViewerOpen(false); toast.error(t('viewer.error.failed')); }}><React.Suspense fallback={null}><DioramaViewer key={viewerTimes} project={viewerProject} focalLength={viewerFocalLength} address={viewerAddress} onClose={() => setViewerOpen(false)} /></React.Suspense></ViewerBoundary>}
      <FileDropOverlay open={fileDragging} dark={state.isDarkMode} />
      <ImageAdjustHost dark={state.isDarkMode} />
      <ExportProgressV2
        open={state.isExporting && state.exportRequest !== 'timelapse' && !(state.exportRequest === 'video' && encoding)}
        exportType={state.exportRequest ?? 'png'}
        dark={state.isDarkMode}
      />
      <TimelapseProgressV2 open={state.exportRequest === 'timelapse' || (state.exportRequest === 'video' && encoding)} dark={state.isDarkMode} />
    </div>
  );
}

function AppContentWithMobileGate() {
  const isMobile = useIsMobile();

  // Paso 1 del embudo. En efecto (no en render) para que canvas_ready se emita
  // con AppContent/StrataCanvas ya montados. La dependencia es el breakpoint,
  // NO estado del canvas: esto no se re-dispara por dibujar.
  // Los dos eventos comparten un único flag `once` dentro del módulo, así que
  // cruzar los 768px redimensionando no vuelve a contar a la misma persona.
  useEffect(() => {
    if (isMobile) analytics.mobileBlocked(window.innerWidth);
    else analytics.canvasReady();
  }, [isMobile]);

  if (isMobile) return <MobileBlockScreenV2 />;
  return <AppContent />;
}

// Phone viewer spike (v3.31.6): only with ?tilt=1, in its own chunk, outside the editor and its provider.
const TiltSpike = React.lazy(() => import('./components/strata/viewer/TiltSpike'));
// The diorama viewer on any device (v3.31.15): ?ver=1. Phones also reach it from the mobile gate.
const DioramaViewer = React.lazy(() => import('./components/strata/viewer/DioramaViewer'));
// «Enviar al móvil», the connection test (v3.31.44): only with ?conexion=1, in its own chunk.
const ConnectionTest = React.lazy(() => import('./components/strata/send/ConnectionTest'));
// «Enviar al móvil» in a window of its own (v3.31.57): ?enviar, opened by the viewer on a computer.
const SendWindow = React.lazy(() => import('./components/strata/send/SendWindow'));

// The viewer's own page as the installed app's window (v3.31.60): another viewer link takes it there. Its own address also
// arrives, when the app opens on it. A .dior opened from the OS has nobody here: this page is not the editor.
const ViewerLinks = () => {
  useEffect(() => launchHub.subscribe({ one: () => {}, many: () => {}, viewer: link => { if (link.href !== window.location.href) window.location.assign(link); } }), []);
  return null;
};

export default function App() {
  if (new URLSearchParams(window.location.search).get('tilt') === '1') {
    return <React.Suspense fallback={null}><TiltSpike /></React.Suspense>;
  }
  if (isConnectionTestLaunch(window.location.search)) {
    return <React.Suspense fallback={null}><ConnectionTest /></React.Suspense>;
  }
  if (isSendWindowLaunch(window.location.search)) {
    return <React.Suspense fallback={null}><SendWindow /></React.Suspense>;
  }
  if (isViewerAddress(window.location.search)) {
    return <><PwaQuietRegister /><ViewerLinks /><React.Suspense fallback={null}><DioramaViewer /></React.Suspense></>;
  }

  // Preview mode: dev only, activated via ?preview=true
  if (import.meta.env.DEV && new URLSearchParams(window.location.search).get('preview') === 'true') {
    return <PreviewPage />;
  }

  // StrataProvider lives outside the mobile gate so state survives breakpoint crossings.
  return (
    <StrataProvider>
      <ToastProvider />
      <PwaUpdatePrompt />
      <AppContentWithMobileGate />
    </StrataProvider>
  );
}