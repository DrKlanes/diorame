import { useCallback } from 'react';
import { toast } from 'sonner';
import { useStrata } from '../components/strata/StrataContext';
import { BASE_DEPTH_STEP } from '../constants/layers';
import { UNTITLED_PROJECT_SENTINEL } from '../constants/project';
import { useTranslation } from '../i18n';
import { buildDiorData } from '../utils/diorPayload';
import { diorBlob } from '../utils/diorFile';
import { DIOR_FORMAT_VERSION, projectFileStem, type DiorFileMeta } from '../utils/projectMeta';
import { downloadBlob } from '../utils/downloadBlob';
import { turnMode } from '../state/cinema';
import { frameInView, layer0Scale, scaleRect } from '../utils/formatFrame';
import { closeSuperRisoWindow, launchSuperRiso, visibleDrawView } from '../utils/superRisoBridge';
import { renderProjectThumbnail } from '../components/strata/canvas/projectThumbnail';

// Export › Super Riso ↗. The drawing leaves as a .dior built in memory like "Save" builds it (same payload,
// same meta), without writing a file, bumping the version or touching the linked file; with the DRAW view on screen.
export function useSuperRisoExport() {
	const { state, getState } = useStrata();
	const { t, language } = useTranslation();

	return useCallback(() => {
		// What goes is what DRAW has, as it is at the click: from CINEMA, its frame and its view, that are not the ones on screen.
		const now = getState(), full = turnMode(now, 'drawing');
		const canvas = document.querySelector('[data-drawing-canvas]');
		// In CINEMA a frame shrinks the canvas to it (utils/formatGate.ts): the paper of DRAW is all of the stage.
		const box = now.mode === 'drawing' ? canvas?.parentElement : canvas?.parentElement?.parentElement;
		// And DRAW looks from its active layer; CINEMA's camera, from where its lens says.
		const z = now.mode === 'drawing' ? now.camera.z : -now.currentLayerIndex * BASE_DEPTH_STEP;
		const w = box?.clientWidth || window.innerWidth;
		const h = box?.clientHeight || window.innerHeight;
		const name = state.projectName === UNTITLED_PROJECT_SENTINEL ? t('topbar.file.untitledProject') : state.projectName;
		const filename = `${projectFileStem(name)}.dior`;
		const TOAST_ID = 'superriso-launch';  // the "opening" toast becomes the result toast
		const emptyToast = () => toast.error(t('toast.superRiso.emptyTitle'), { id: TOAST_ID, description: t('toast.superRiso.emptyDesc') });
		if (state.shapes.length === 0) { emptyToast(); return; }

		let empty = false;
		// First thing, still inside the click: popup blockers let a window open only from the gesture itself.
		const launched = launchSuperRiso(async () => {
			const fileMeta: DiorFileMeta = {
				formatVersion: DIOR_FORMAT_VERSION, ...state.projectMeta,
				shapeCount: state.shapes.length,
				thumbnail: await renderProjectThumbnail(),
			};
			const blob = diorBlob(buildDiorData(full, full.projectName, fileMeta));
			// frameOf's coordinates are those of the file as the Lab reads it: measure the serialized copy, not the live state.
			const { frameOf } = await import('../components/strata/canvas/diorRender');
			try { frameOf(JSON.parse(await blob.text())); } catch (err) { empty = true; throw err; }
			// The Lab opens on the frame or on the view. The Lab renders with the camera at 0, so drawView is in
			// layer 0's plane: the rectangle seen from the active layer, divided by layer 0's scale from that
			// camera. For the frame this is format.rect itself (outside animation); the protocol does not change.
			const seen = full.format ? frameInView(full.format, z, state.isAnimationMode) : visibleDrawView(full, w, h);
			return { blob, name: filename, drawView: scaleRect(seen, 1 / layer0Scale(z)) };
		}, language);
		// A cold Lab takes several seconds to start (superRisoBridge.ts, READY_MS): say that something is happening.
		toast.loading(t('toast.superRiso.opening'), { id: TOAST_ID, description: t('toast.superRiso.openingDesc') });
		launched.then(({ ok, payload }) => {
			if (ok) { toast.success(t('toast.superRiso.opened'), { id: TOAST_ID, duration: 2000 }); return; }
			if (empty) { closeSuperRisoWindow(); emptyToast(); return; }
			toast.error(t('toast.superRiso.failedTitle'), {
				id: TOAST_ID,
				description: t('toast.superRiso.failedDesc'),
				duration: 15000,
				action: {
					label: t('toast.superRiso.download'),
					onClick: () => {
						if (payload) { downloadBlob(payload.blob, filename); return; }
						// Nothing was ready when the window failed: build the file now.
						const meta: DiorFileMeta = { formatVersion: DIOR_FORMAT_VERSION, ...state.projectMeta, shapeCount: state.shapes.length, thumbnail: null };
						downloadBlob(diorBlob(buildDiorData(full, full.projectName, meta)), filename);
					},
				},
			});
		});
	}, [state, getState, t, language]);
}
