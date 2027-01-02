import React, { useState, useEffect, useRef, useSyncExternalStore } from 'react';
import { HearsCamera, StrataProvider, useStrata } from './components/strata/StrataContext';
import { LiveView } from './components/strata/LiveView';
import { StrataCanvas } from './components/strata/StrataCanvas';
import { ControlsV2 } from './components/strata/ControlsV2';
import { useIsMobile } from './hooks/useIsMobile';
import { useLoadExampleScene } from './hooks/useLoadExampleScene';
import { MobileBlockScreenV2, ExportProgressV2 } from './components/strata/modals';
import { lazyPanel } from './components/strata/lazyPanel';
import { useNewInterface, Welcome } from './components/strata/newInterfaceLazy';
import { timelapseProgress } from './components/strata/canvas/timelapseProgress';
import { ToastProvider } from './components/ui/toast-provider';
import { PwaQuietRegister, PwaUpdatePrompt } from './components/PwaUpdatePrompt';
import { isConnectionTestLaunch, isViewerAddress } from './constants/viewerScenes';
import { isSendWindowLaunch } from './utils/sendWindow';
import { dressed } from './components/strata/viewer/look';
import { PreviewPage } from './preview/PreviewPage';
import { useAutoSave } from './hooks/useAutoSave';
import { askAboutPendingWork, discardPendingWork, getPendingWork, readPendingWork, takePendingWork, usePendingQuestion, usePendingWork } from './utils/pendingWork';
import { useMarkerPrewarm } from './hooks/useMarkerPrewarm';
import { usePieceWarmUp } from './hooks/usePieceWarmUp';
import { useSaveBeforeReload } from './hooks/useSaveBeforeReload';
import { initSoundsFromStorage } from './utils/soundManager';
import { analytics } from './analytics/analytics';
import { useIsStandalone } from './hooks/useIsStandalone';
import { useSaveLoad } from './hooks/useSaveLoad';
import { launchHub } from './utils/launchConsumer';
import { dropPendingOpen } from './hooks/useOpenPrompt';
import { useFileDrop } from './hooks/useFileDrop';
import { useImageImport, useImageAssetsPrune } from './hooks/useImageImport';
import { isPictureFile, isPsdFile } from './constants/imageImport';
import { isSvgFile } from './constants/svgImport';
import { lostPictures } from './state/images';
import { PendingWorkDialog } from './components/strata/modals/PendingWorkDialog';
import { FileDropOverlay } from './components/strata/modals/FileDropOverlay';
import { ImageAdjustHost } from './components/strata/modals/ImageAdjustHost';
import { claimTourFirstRun, setTourOpen, useTourOpen } from './utils/tourFirstRun';
import { isViewerOpen, openViewerAt, setViewerOpen, showDrawingInViewer, useViewer } from './utils/viewerOpen';
import { pauseLiveViewWhileCovered } from './components/strata/canvas/idleGuard';
import { orbitTake } from './components/strata/canvas/orbitTake';
import { ViewerBoundary } from './components/strata/viewer/ViewerBoundary';
import { toast } from 'sonner';
import { useTranslation } from './i18n';
import { useGalleryOpen, isGalleryOpen, openFromOutside, showLaunchedFiles } from './hooks/useGalleryOpen';
import { dropAllowed } from './utils/fileDropGate';
import { NEW_INTERFACE } from './utils/newInterface';
import { closeHelp } from './utils/heldDrawing';
import { isDiorLoadSlow, subscribeDiorLoadSlow } from './utils/diorLoader';

// It comes with the exports, which are there before it shows.
const TourModalV2 = lazyPanel(() => import('./components/strata/modals/TourModalV2').then(m => m.TourModalV2));
const TimelapseProgressV2 = lazyPanel(() => import('./components/strata/canvas/exportPieces').then(p => p.TimelapseProgressV2));

// El autosave escribe cuando se deja de tocar, también la cámara de CINEMA: oye cada paso. Va en su propio componente
// porque con AppContent cada paso repintaría toda la interfaz.
function AutoSave() {
  useAutoSave();
  return null;
}

function AppContent() {
  const { state, dispatch, getState } = useStrata();
  // The CINEMA video shows the timelapse's progress modal once its frames start (until then, a Super Riso wait
  // shows in ExportProgressV2).
  const encoding = useSyncExternalStore(timelapseProgress.subscribe, () => timelapseProgress.get() !== null);
  const showsProgress = state.exportRequest === 'timelapse' || (state.exportRequest === 'video' && encoding);
  const { New } = useNewInterface();
  const loadExampleScene = useLoadExampleScene(!!New);
  const isStandalone = useIsStandalone();
  const pendingWork = usePendingWork();
  const pendingQuestion = usePendingQuestion();
  const tourOpen = useTourOpen();
  const { t } = useTranslation();
  const { open: viewerOpen, project: viewerProject, focalLength: viewerFocalLength, address: viewerAddress, times: viewerTimes } = useViewer();
  // The viewer covers the editor: the live view underneath stops repainting until it closes (idleGuard.ts).
  useEffect(() => (viewerOpen ? pauseLiveViewWhileCovered() : undefined), [viewerOpen]);
  const galleryOpen = useGalleryOpen();
  // A .dior that takes more than a second to open: the welcome steps aside for the canvas wait.
  const openingSlow = useSyncExternalStore(subscribeDiorLoadSlow, isDiorLoadSlow);

  useEffect(() => { void readPendingWork(); }, []);

  // Sincronizar preferencia de sonidos desde localStorage al state
  useEffect(() => {
    const enabled = initSoundsFromStorage();
    if (enabled) dispatch({ type: 'SET_SOUNDS_ENABLED', payload: true });
  }, [dispatch]);

  // Fondo de html/body sincronizado con el tema (claro #f8fafc / oscuro #050505 = canvas).
  // Defensa belt-and-suspenders contra overscroll/rubber-band iOS y pre-pintado del body:
  // el root es 100vh estático en standalone (100dvh en navegador, ver .app-root) y no debería asomar body en uso normal, pero en gestos de
  // overscroll o antes del primer paint puede asomar brevemente. Tema = estado JS
  // (no hay clase .dark en el DOM), por eso se cablea aquí.
  useEffect(() => {
    const bg = state.isDarkMode ? '#050505' : '#f8fafc';
    document.documentElement.style.backgroundColor = bg;
    document.body.style.backgroundColor = bg;
    if (NEW_INTERFACE) document.documentElement.dataset.nu = state.isDarkMode ? 'dark' : 'light';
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

  // .dior abierto desde el sistema (doble clic) en la PWA instalada de escritorio: manifest file_handlers.
  // Con launch_handler cada doble clic llega a esta misma ventana (utils/launchConsumer.ts). Queda enlazado para que «Guardar» escriba sobre él. Con un dibujo pendiente de la última vez, pregunta antes.
  const { handleLoadProject } = useSaveLoad();
  const launchRef = useRef({ handleLoadProject, welcomeOpen: state.isWelcomeModalOpen, t });
  launchRef.current = { handleLoadProject, welcomeOpen: state.isWelcomeModalOpen, t };
  // A file from outside is in (launched or dropped). With the diorama viewer up it goes on to show it, once the
  // new state is in: before, it loaded behind and nothing changed on screen.
  const [landed, setLanded] = useState(0);
  const onLanded = () => {
    if (launchRef.current.welcomeOpen) dispatch({ type: 'TOGGLE_WELCOME_MODAL' });
    setLanded(n => n + 1);
  };
  useEffect(() => { if (landed > 0 && isViewerOpen()) showDrawingInViewer(getState()); }, [landed, getState]);
  // The viewer hides the welcome, so the two never count together. It is no dialog itself.
  const noDialogInTheWay = () => dropAllowed({
    exporting: dropRef.current.exporting,
    openModals: document.querySelectorAll('[aria-modal="true"]').length,
    welcomeOpen: dropRef.current.welcomeOpen && !isViewerOpen(),
    galleryOpen: isGalleryOpen(),
  });
  // A viewer link handed to this window. It waits for what it would spoil: an export or a take (the viewer stops
  // the view being recorded), or a dialog, which would go on answering the keyboard under it (utils/fileDropGate.ts).
  const [viewerLink, setViewerLink] = useState<URL | null>(null);
  useEffect(() => {
    if (!viewerLink) return;
    const open = () => {
      if (orbitTake.getStatus().recording || !noDialogInTheWay()) return false;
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
      // With the gallery open it closes first: the file opens as if chosen on a card.
      openFromOutside(() => launchRef.current.handleLoadProject(file, handle, onLanded, isCurrent));
    },
    // Varios a la vez: la galería los enseña en «Abiertos» y no abre ninguno.
    many: launched => {
      closeHelp();
      dropPendingOpen();
      setTourOpen(false);
      setViewerOpen(false); // the gallery is the editor's: under the viewer nobody would see it
      showLaunchedFiles(launched);
    },
    // A .dior shared to the app while this window was open: the file does not arrive, the drawing here stays.
    shareLost: () => { toast(launchRef.current.t('toast.share.lost')); },
    viewer: link => {
      closeHelp();
      dropPendingOpen();
      setTourOpen(false);
      setViewerLink(link);
    },
  // eslint-disable-next-line react-hooks/exhaustive-deps -- one subscription for the life of the app; what changes is read through launchRef
  }), []);

  // Arrastrar un archivo a la ventana = Abrir (mismo cargador, misma validación por contenido). Solo con el welcome o la
  // galería (que la cierra) como único diálogo abierto, y nunca durante un export (utils/fileDropGate.ts).
  const dropRef = useRef({ exporting: state.isExporting, welcomeOpen: state.isWelcomeModalOpen });
  dropRef.current = { exporting: state.isExporting, welcomeOpen: state.isWelcomeModalOpen };
  const importPictures = useImageImport();
  const forPictures = useRef(false);
  // Every way in closes the welcome, and then comes the letter of the new interface. Pictures have windows of their own to open: not with them.
  useEffect(() => {
    if (New && !state.isWelcomeModalOpen && !forPictures.current) New.sendLetter({ dispatch, getState });
  }, [New, state.isWelcomeModalOpen, dispatch, getState]);
  useImageAssetsPrune();
  const fileDragging = useFileDrop(
    files => {
      // Pictures (several at once and PSD) and SVGs come in as layers of the open drawing; anything else is
      // opened as a project (the first file).
      if (files.some(f => isPictureFile(f) || isPsdFile(f) || isSvgFile(f))) {
        setViewerOpen(false); // they come in as layers, and that is seen in the editor
        openFromOutside(() => askAboutPendingWork(() => {
          discardPendingWork();
          forPictures.current = true;
          if (dropRef.current.welcomeOpen) dispatch({ type: 'TOGGLE_WELCOME_MODAL' });
          importPictures(files); // all of them: the ones it cannot bring in are told
        }));
        return;
      }
      const file = files[0];
      openFromOutside(() => launchRef.current.handleLoadProject(file, null, onLanded));
    },
    noDialogInTheWay,
  );

  useMarkerPrewarm();
  usePieceWarmUp();
  useSaveBeforeReload();

  const loadExample = async () => {
    // On a slow network the welcome is still there meanwhile: whatever was chosen in it since then stands.
    const pending = getPendingWork();
    if (!await loadExampleScene(() => launchRef.current.welcomeOpen && getPendingWork() === pending)) return;
    discardPendingWork();
    dispatch({ type: 'TOGGLE_WELCOME_MODAL' });
    analytics.welcomeModal('load_example');
  };
  const handleLoadExample = async () => {
    await readPendingWork();
    if (getPendingWork()) askAboutPendingWork(() => { loadExample().catch(() => {}); });
    else await loadExample();
  };

  const handleRestoreAutosave = () => {
    const autosaveData = takePendingWork();
    if (!autosaveData) return;

    // Recovered work is unsaved work: it stays in the autosave until it is saved, and opening another file asks. Unless it was downloaded.
    dispatch({ type: 'LOAD_PROJECT', payload: autosaveData, unsaved: !autosaveData.downloaded });
    if (lostPictures(autosaveData) > 0) toast.warning(t('toast.load.imagesLostTitle'), { description: t('toast.load.imagesLostDesc'), duration: 10000 });

    onLanded();
    analytics.welcomeModal('restore_autosave');
  };

  const closeWelcome = () => {
    discardPendingWork();
    dispatch({ type: 'TOGGLE_WELCOME_MODAL' });
    analytics.welcomeModal('dismissed');
  };
  // The X, Escape or a click outside are no answer about the last session's drawing: they ask.
  const handleCloseWelcome = () => { void readPendingWork().then(() => askAboutPendingWork(closeWelcome)); };

  // "Start drawing" of a first-time user: tour video, or the offer of the help in the new interface (once its letter is over). Never for restore, .dior or example (they use other exits).
  // With a drawing left from the last session it asks first, like every other way out.
  const handleStart = () => {
    void readPendingWork().then(() => {
      const hadAutosave = getPendingWork() !== null;
      askAboutPendingWork(() => {
        closeWelcome();
        // The new interface has its own first time: the offer of the help (newui/help/door.tsx).
        if (New) New.offerHelp({ dispatch, getState });
        // The one before standing in for it does not bring the tour either: its video shows that one.
        else if (!NEW_INTERFACE && claimTourFirstRun(hadAutosave)) setTourOpen(true);
      });
    });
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

      <HearsCamera><AutoSave /></HearsCamera>
      <LiveView><StrataCanvas /></LiveView>
      <ControlsV2 />
      <Welcome
        // Hidden under the tour, the gallery and the question about the last session's drawing, never
        // stacked: Escape would close both. A load from the gallery closes it (GalleryPanel, toggled like a drop).
        open={state.isWelcomeModalOpen && !tourOpen && !viewerOpen && !galleryOpen && !openingSlow && !pendingQuestion}
        onClose={handleCloseWelcome}
        onStart={handleStart}
        onLoadExample={handleLoadExample}
        onRestoreAutosave={pendingWork ? handleRestoreAutosave : undefined}
        isMidSession={state.shapes.length > 0}
        dark={state.isDarkMode}
      />
      <TourModalV2 needed={tourOpen} open={tourOpen} onClose={handleCloseTour} dark={state.isDarkMode} />
      {/* The diorama viewer over the editor (from the welcome): it reads no state; closing it brings the welcome back. */}
      {viewerOpen && <ViewerBoundary onFail={() => { setViewerOpen(false); toast.error(t('viewer.error.failed')); }}><React.Suspense fallback={null}><DioramaViewer key={viewerTimes} project={viewerProject} focalLength={viewerFocalLength} address={viewerAddress} overEditor busy={openingSlow} onClose={() => setViewerOpen(false)} /></React.Suspense></ViewerBoundary>}
      <PendingWorkDialog dark={state.isDarkMode} onRestore={handleRestoreAutosave} />
      <FileDropOverlay open={fileDragging} dark={state.isDarkMode} />
      <ImageAdjustHost dark={state.isDarkMode} />
      <ExportProgressV2
        open={state.isExporting && state.exportRequest !== 'timelapse' && !(state.exportRequest === 'video' && encoding)}
        exportType={state.exportRequest ?? 'png'}
        dark={state.isDarkMode}
      />
      <TimelapseProgressV2 needed={showsProgress} open={showsProgress} dark={state.isDarkMode} />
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

// Phone viewer spike: only with ?tilt=1, in its own chunk, outside the editor and its provider.
const TiltSpike = React.lazy(() => import('./components/strata/viewer/TiltSpike'));
// The diorama viewer on any device: ?ver=1. Phones also reach it from the mobile gate.
const DioramaViewer = React.lazy(() => dressed(() => import('./components/strata/viewer/DioramaViewer')));
// «Enviar al móvil», the connection test: only with ?conexion=1, in its own chunk.
const ConnectionTest = React.lazy(() => import('./components/strata/send/ConnectionTest'));
// «Enviar al móvil» in a window of its own: ?enviar, opened by the viewer on a computer.
const SendWindow = React.lazy(() => dressed(() => import('./components/strata/send/SendWindow')));

// The viewer's own page as the installed app's window: another viewer link takes it there. Its own address also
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