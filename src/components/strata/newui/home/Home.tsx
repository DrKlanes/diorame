// The welcome of the new interface: the video whole, in its frame; what to do, with one thing first; and the last drawings under
// it. What each thing does is App.tsx's and the gallery's, the same as in modals/WelcomeModalV2.tsx.
import { useEffect, useRef, useState } from 'react';
import logo from '../../../../assets/diorame-inicio.png';
import { APP_VERSION } from '../../../../constants/version';
import { INTERFACE_TOUR_SRC } from '../../../../constants/videos';
import { KOFI_URL } from '../../../../constants/kofi';
import { setGalleryOpen } from '../../../../hooks/useGalleryOpen';
import { useTranslation } from '../../../../i18n';
import { isTouchDevice } from '../../../../utils/formatExport';
import { recentsAvailable } from '../../../../utils/galleryRecents';
import { setTourOpen } from '../../../../utils/tourFirstRun';
import { setViewerOpen } from '../../../../utils/viewerOpen';
import { DiModal } from '../../modals/DiModal';
import { getWelcomeIllustration } from '../../modals/welcomeIllustrations';
import { DUMAKER_URL } from '../../modals/welcomeLinks';
import type { WelcomeProps } from '../../modals/WelcomeModalV2';
import { Icon } from '../glyphs';
import { Foot } from './Foot';
import { fit } from './frame';
import { Framed } from './Framed';
import { More } from './More';
import { Recents } from './Recents';
import { useAside } from './useAside';

/** The shape of each video of public/welcome-videos, known before it arrives so that nothing moves when it does. */
export const SHAPES = [4 / 5, 4 / 3, 4 / 3, 1, 16 / 9, 4 / 3, 4 / 3, 4 / 5, 4 / 5];
const ROOM = { w: 332, h: 403 }, RADIUS = 18;

type Page = 'main' | 'about' | 'privacy';
type Action = { name: string; act: () => void; off?: boolean };

export function Home(props: WelcomeProps) {
	useAside(props.open);
	return (
		<DiModal open={props.open} onClose={props.onClose} dark={props.dark} variant="dialog" width="min(720px, calc(100vw - 24px))">
			<Inside {...props} />
		</DiModal>
	);
}

function Inside({ open, onClose, onLoadExample, onRestoreAutosave, onStart, isMidSession }: WelcomeProps) {
	const { t } = useTranslation();
	const [page, setPage] = useState<Page>('main');
	const root = useRef<HTMLDivElement>(null);
	// The keyboard is here from the start (Escape, Tab), with no button lit that nobody has gone to.
	useEffect(() => { root.current?.focus(); }, []);
	return (
		<div ref={root} tabIndex={-1} className="nu-home">
			<div className="nu-home-top">
				<Video />
				<div className="nu-home-side">
					{page === 'main'
						? <Main {...{ open, onClose, onLoadExample, onRestoreAutosave, onStart, isMidSession, onPage: setPage }} />
						: <More privacyOpen={page === 'privacy'} onBack={() => setPage('main')} />}
					<Foot />
				</div>
			</div>
			{recentsAvailable() && <Recents open={open} />}
			<div className="nu-home-close" title={t('common.close')}><DiModal.CloseButton /></div>
		</div>
	);
}

function Video() {
	const [n] = useState(() => Math.floor(Math.random() * SHAPES.length));
	const [failed, setFailed] = useState(false);
	const { w, h } = fit(SHAPES[n], ROOM.w, ROOM.h);
	return (
		<div className="nu-home-video">
			<Framed w={w} h={h} radius={RADIUS} line>
				{failed
					? <img src={getWelcomeIllustration(APP_VERSION)} alt="" />
					: <video src={`/welcome-videos/${n + 1}.mp4`} poster={`/welcome-posters/${n + 1}.webp`} autoPlay muted loop playsInline preload="auto" onError={() => setFailed(true)} />}
			</Framed>
		</div>
	);
}

function Main({ onClose, onLoadExample, onRestoreAutosave, onStart, isMidSession, onPage }: Omit<WelcomeProps, 'dark'> & { onPage: (page: Page) => void }) {
	const { t, language } = useTranslation();
	const [loading, setLoading] = useState(false);
	const example = async () => { setLoading(true); try { await onLoadExample(); } finally { setLoading(false); } };

	const start: Action = { name: t('modal.welcome.cta.primary'), act: onStart ?? onClose };
	const first: Action = isMidSession ? { name: t('modal.welcome.cta.backToDrawing'), act: onClose } : onRestoreAutosave ? { name: t('modal.welcome.cta.restore'), act: onRestoreAutosave } : start;
	const rest: Action[] = isMidSession ? [] : [
		...(onRestoreAutosave ? [start] : []),
		// The gallery: the welcome hides under it (App.tsx) and closes when a file loads from it
		{ name: t('modal.welcome.cta.loadFile'), act: () => setGalleryOpen(true) },
		{ name: loading ? t('modal.welcome.cta.loading') : t('home.example'), act: () => void example(), off: loading },
	];
	// The diorama viewer, only where there is a device to tilt
	if (isTouchDevice()) rest.push({ name: t('home.look'), act: () => setViewerOpen(true) });

	return (
		<>
			<img className="nu-home-logo" src={logo} width={624} height={305} alt={t('modal.welcome.logoAlt')} />
			<p>{t('modal.welcome.tagline')}</p>
			<div className="nu-home-acts">
				<button type="button" className="nu-act nu-first" onClick={first.act}>{first.name}</button>
				{rest.map(a => <button key={a.name} type="button" className="nu-act" onClick={a.act} disabled={a.off}>{a.name}</button>)}
			</div>
			<div className="nu-home-links">
				<div>
					<a className="nu-link" href={INTERFACE_TOUR_SRC[language]} onClick={e => { e.preventDefault(); setTourOpen(true); }}>{t('home.tour')}</a>
					<a className="nu-link" href={DUMAKER_URL} target="_blank" rel="noopener noreferrer">@dumaker</a>
					<a className="nu-link" href={KOFI_URL} target="_blank" rel="noopener noreferrer"><Icon name="cup" size={18} />Ko-fi</a>
				</div>
				<div className="nu-quiet">
					<button type="button" className="nu-link" onClick={() => onPage('privacy')}>{t('modal.privacy.title')}</button>
					<button type="button" className="nu-link" onClick={() => onPage('about')}>{t('modal.welcome.about.link')}</button>
				</div>
			</div>
		</>
	);
}
