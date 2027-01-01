import React, { useEffect, useState } from 'react';
import { DiModal } from './DiModal';
import { T, TYPE, dk } from '../../../design-system/tokens';
import { Wordmark } from '../../../design-system/Wordmark';
import { APP_VERSION } from '../../../constants/version';
import { getWelcomeIllustration } from './welcomeIllustrations';
import logoImg from '../../../assets/logo-symbol-ui.png';
import { useTranslation } from '../../../i18n';
import { LanguageToggle } from '../../../design-system/LanguageToggle';
import { setGalleryOpen } from '../../../hooks/useGalleryOpen';
import { INTERFACE_TOUR_SRC } from '../../../constants/videos';
import { setTourOpen } from '../../../utils/tourFirstRun';
import { setViewerOpen } from '../../../utils/viewerOpen';
import { isTouchDevice } from '../../../utils/formatExport';
import { RADIUS } from '../../../design-system/tokens';
import { WelcomeRecents } from './WelcomeRecents';
import { recentsAvailable } from '../../../utils/galleryRecents';
import { lazyPanel } from '../lazyPanel';
import { ResourceLink, SoundsToggle } from './WelcomeParts';
import { KofiPill } from '../KofiPill';
import { DUMAKER_URL } from './welcomeLinks';

const WelcomeAbout = lazyPanel(() => import('./WelcomeAbout').then(m => m.WelcomeAbout));

// The welcome is a short card. The video (864×1080, 4:5) keeps its whole frame on the left; the right column
// holds identity, the actions and the three things that must stay in sight (tour, author + Ko-fi, language). The rest
// (Graintouch, bug report, shortcuts, sounds, credits, privacy) lives on a second page, «Más» / «More».

const WELCOME_VIDEOS = Array.from({ length: 9 }, (_, i) => `/welcome-videos/${i + 1}.mp4`);
// The «Recientes» row only where a card reopens its file by itself (utils/galleryRecents.ts).
const WITH_RECENTS = recentsAvailable();

export interface WelcomeProps {
	open:               boolean;
	onClose:            () => void;
	onLoadExample:      () => Promise<void>;
	dark:               boolean;
	onRestoreAutosave?: () => void;
	/** "Start drawing" (first-run tour hook); falls back to onClose. */
	onStart?:           () => void;
	isMidSession?:      boolean;
}

export function WelcomeModalV2({ open, onClose, onLoadExample, dark, onRestoreAutosave, onStart, isMidSession }: WelcomeProps) {
	const { t, language } = useTranslation();
	const [isLoadingExample, setIsLoadingExample] = useState(false);
	const [page, setPage] = useState<'main' | 'about' | 'privacy'>('main');
	const [videoIndex] = useState(() => Math.floor(Math.random() * WELCOME_VIDEOS.length));
	// The video's first frame, shown at once while the video (0.8–7 MB, from the network) arrives.
	const poster = `/welcome-posters/${videoIndex + 1}.webp`;
	const [videoFailed, setVideoFailed] = useState(false);

	// Always reopens on the first page.
	useEffect(() => { if (!open) setPage('main'); }, [open]);

	const handleLoadExample = async () => {
		setIsLoadingExample(true);
		try { await onLoadExample(); }
		finally { setIsLoadingExample(false); }
	};

	// The viewer's button (two lines) only where there is a device to tilt: a computer has Cine for this.
	const showViewer = isTouchDevice();
	// With it the actions do not fit the video's height: those cases alone go tighter (more so with work to continue).
	const tight = showViewer && !isMidSession;
	const tighter = tight && !!onRestoreAutosave;
	const muted = dk(dark, T.muted, T.textDarkMuted) as string;
	const media: React.CSSProperties = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: 'block' };
	const moreLink: React.CSSProperties = {
		background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: muted, textDecoration: 'underline',
		fontFamily: TYPE.numericValue.family, fontWeight: 400, fontSize: TYPE.numericValue.size,
	};

	return (
		<DiModal open={open} onClose={onClose} dark={dark} variant="dialog" size="md" width={680}>
			<div>
			<div style={{ display: 'flex' }}>

				{/* ── Left: the video, uncropped (4:5, as shot) ─────────────── */}
				<div style={{ flex: '0 0 50%', aspectRatio: '4 / 5', position: 'relative' }}>
					{!videoFailed ? (
						<video
							src={WELCOME_VIDEOS[videoIndex]}
							poster={poster}
							autoPlay
							muted
							loop
							playsInline
							preload="auto"
							onError={() => setVideoFailed(true)}
							style={media}
						/>
					) : (
						<img src={getWelcomeIllustration(APP_VERSION)} alt="" loading="eager" style={media} />
					)}
				</div>

				{/* ── Right: content ───────────────────────────────────────── */}
				<div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
					<div style={{ position: 'absolute', top: 12, right: 12, zIndex: 2 }}>
						<DiModal.CloseButton />
					</div>
					{/* Language where one looks for it: top right, beside the X, on both pages */}
					<div style={{ position: 'absolute', top: 12, right: 46, zIndex: 2, height: 28, display: 'flex', alignItems: 'center' }}>
						<LanguageToggle />
					</div>

					{page === 'main' ? (
						<div style={{ height: '100%', boxSizing: 'border-box', padding: tighter ? '16px 24px 10px' : tight ? '24px 24px 18px' : '28px 24px 20px', display: 'flex', flexDirection: 'column' }}>
							<div>
								<img src={logoImg} alt={t('modal.welcome.logoAlt')} style={{ height: 28, width: 'auto', marginBottom: 8, display: 'block' }} />
								<div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
									<span style={{ fontFamily: TYPE.panelHeader.family, fontWeight: 700, fontSize: 20, letterSpacing: '-0.01em', color: dk(dark, T.dark, T.textDark) as string }}>
										<Wordmark />
									</span>
									<span style={{ fontFamily: TYPE.numericValue.family, fontWeight: TYPE.numericValue.weight, fontSize: TYPE.numericValue.size, letterSpacing: '0.03em', color: muted }}>
										v{APP_VERSION}
									</span>
								</div>
								<p style={{ margin: '6px 0 0', fontFamily: TYPE.controlLabel.family, fontWeight: TYPE.controlLabel.weight, fontSize: 12, lineHeight: 1.4, color: muted }}>
									{t('modal.welcome.tagline')}
								</p>
							</div>

							{/* Actions: one primary. With work to continue it is «Continue»; otherwise «Start drawing». */}
							<div style={{ display: 'flex', flexDirection: 'column', gap: tighter ? 4 : tight ? 7 : 8, marginTop: tighter ? 14 : tight ? 18 : 20 }}>
								{isMidSession ? (
									<DiModal.PrimaryActionLg onClick={onClose}>{t('modal.welcome.cta.backToDrawing')}</DiModal.PrimaryActionLg>
								) : (
									<>
										{onRestoreAutosave ? (
											<>
												<DiModal.PrimaryActionLg onClick={onRestoreAutosave}>{t('modal.welcome.cta.restore')}</DiModal.PrimaryActionLg>
												<DiModal.SecondaryAction onClick={onStart ?? onClose}>{t('modal.welcome.cta.primary')}</DiModal.SecondaryAction>
											</>
										) : (
											<DiModal.PrimaryActionLg onClick={onStart ?? onClose}>{t('modal.welcome.cta.primary')}</DiModal.PrimaryActionLg>
										)}
										{/* The gallery: the welcome hides under it (App.tsx) and closes when a file loads from it */}
										<DiModal.SecondaryAction onClick={() => setGalleryOpen(true)}>{t('modal.welcome.cta.loadFile')}</DiModal.SecondaryAction>
										<DiModal.SecondaryAction onClick={handleLoadExample} disabled={isLoadingExample}>
											{isLoadingExample ? t('modal.welcome.cta.loading') : t('modal.welcome.cta.secondary')}
										</DiModal.SecondaryAction>
									</>
								)}
								{/* The diorama viewer (a button, two lines): the example scene, moved by tilting the device */}
								{showViewer && (
									<button
										type="button"
										onClick={() => setViewerOpen(true)}
										style={{
											display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 44, padding: '0 16px',
											borderRadius: RADIUS.pill, border: `1px solid ${T.purple}`, background: 'transparent', cursor: 'pointer',
											fontFamily: TYPE.controlLabel.family, lineHeight: 1.25,
										}}
									>
										<span style={{ fontWeight: 600, fontSize: 13, color: T.purple }}>{t('viewer.cta.title')}</span>
										<span style={{ fontWeight: 400, fontSize: 11, color: muted }}>{t('viewer.cta.hint')}</span>
									</button>
								)}
							</div>

							{/* Stays in sight: tour (purple), author, Ko-fi */}
							<div style={{ marginTop: 'auto', paddingTop: tighter ? 10 : tight ? 14 : 16, fontFamily: TYPE.numericValue.family, fontWeight: 500, fontSize: TYPE.numericValue.size, lineHeight: 1.5 }}>
								<div>
									<ResourceLink href={INTERFACE_TOUR_SRC[language]} onClick={e => { e.preventDefault(); setTourOpen(true); }}>{t('modal.welcome.tutorial')}</ResourceLink>
								</div>
								<div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 12px', marginTop: 4 }}>
									<ResourceLink href={DUMAKER_URL}>{t('modal.welcome.dumaker')}</ResourceLink>
									<KofiPill dark={dark} label={t('modal.welcome.kofi')} />
								</div>
							</div>

							<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: tighter ? 10 : tight ? 12 : 14 }}>
								<SoundsToggle color={muted} />
								<span style={{ display: 'inline-flex', gap: 12 }}>
									<button type="button" onClick={() => setPage('privacy')} style={moreLink}>{t('modal.privacy.title')}</button>
									<button type="button" onClick={() => setPage('about')} style={moreLink}>{t('modal.welcome.about.link')}</button>
								</span>
							</div>
						</div>
					) : (
						<WelcomeAbout dark={dark} privacyOpen={page === 'privacy'} onBack={() => setPage('main')} />
					)}
				</div>
			</div>
			{WITH_RECENTS && <WelcomeRecents open={open} dark={dark} />}
			</div>
		</DiModal>
	);
}
