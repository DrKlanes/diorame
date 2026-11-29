import React, { useState, useRef } from 'react';
import { DiModal } from './index';
import { T, TYPE, dk } from '../../../design-system/tokens';
import { Ico } from '../../../design-system';
import { Wordmark } from '../../../design-system/Wordmark';
import { APP_VERSION } from '../../../constants/version';
import { getWelcomeIllustration } from './welcomeIllustrations';
import logoImg from 'figma:asset/logo-symbol-ui.png';
import { hasFinePointer, formatShortcut, localizeShortcut, SHORTCUTS_GROUPS } from '../../../utils/keyboardShortcuts';
import { useTranslation } from '../../../i18n';
import { LanguageToggle } from '../../../design-system/LanguageToggle';
import { useStrata } from '../StrataContext';
import { useSaveLoad } from '../../../hooks/useSaveLoad';
import { diorAccept } from '../../../utils/appleTouch';
import { INTERFACE_TOUR_SRC } from '../../../constants/videos';
import { setTourOpen } from '../../../utils/tourFirstRun';
import { PrivacyNotice } from './PrivacyNotice';

// ── Internal helpers ──────────────────────────────────────────────────────────

function ResourceLink({ href, children, mutedColor, onClick }: { href: string; children: React.ReactNode; mutedColor?: string; onClick?: React.MouseEventHandler }) {
	const [hovered, setHovered] = useState(false);
	const isMuted = mutedColor !== undefined;
	return (
		<a
			href={href}
			target="_blank"
			rel="noopener noreferrer"
			onClick={onClick}
			onMouseEnter={() => setHovered(true)}
			onMouseLeave={() => setHovered(false)}
			style={{
				color: isMuted ? mutedColor : T.purple,
				textDecoration: isMuted ? 'underline' : (hovered ? 'underline' : 'none'),
			}}
		>
			{children}
		</a>
	);
}

// ── WelcomeModalV2 ────────────────────────────────────────────────────────────

interface WelcomeModalV2Props {
	open:               boolean;
	onClose:            () => void;
	onLoadExample:      () => Promise<void>;
	dark:               boolean;
	onRestoreAutosave?: () => void;
	/** "Start drawing" (first-run tour hook); falls back to onClose. */
	onStart?:           () => void;
	isMidSession?:      boolean;
}

export function WelcomeModalV2({ open, onClose, onLoadExample, dark, onRestoreAutosave, onStart, isMidSession }: WelcomeModalV2Props) {
	const { t, language } = useTranslation();
	const { state, dispatch } = useStrata();
	const { handleLoadProject } = useSaveLoad();
	const loadFileInputRef = useRef<HTMLInputElement>(null);
	const [isLoadingExample, setIsLoadingExample] = useState(false);
	const [shortcutsExpanded, setShortcutsExpanded] = useState(false);
	const [creditsExpanded, setCreditsExpanded] = useState(false);
	const WELCOME_VIDEOS = [
		'/welcome-videos/1.mp4',
		'/welcome-videos/2.mp4',
		'/welcome-videos/3.mp4',
		'/welcome-videos/4.mp4',
		'/welcome-videos/5.mp4',
		'/welcome-videos/6.mp4',
		'/welcome-videos/7.mp4',
		'/welcome-videos/8.mp4',
		'/welcome-videos/9.mp4',
	];
	const [videoIndex] = useState(() => Math.floor(Math.random() * WELCOME_VIDEOS.length));
	// v3.26.89: the video's first frame, shown at once while the video (0.8–7 MB, from the network) arrives.
	const poster = `/welcome-posters/${videoIndex + 1}.webp`;
	const [videoFailed, setVideoFailed] = useState(false);

	const handleLoadExample = async () => {
		setIsLoadingExample(true);
		try { await onLoadExample(); }
		finally { setIsLoadingExample(false); }
	};

	const handleBugReport = () => {
		const parts = ['dumaker', 'gmail.com'];
		const addr = parts.join('@');
		const subject = encodeURIComponent(t('modal.welcome.bugReport.subject', { version: APP_VERSION }));
		const body = encodeURIComponent(t('modal.welcome.bugReport.body'));
		window.open('mailto:' + addr + '?subject=' + subject + '&body=' + body, '_blank');
	};

	const muted = dk(dark, T.muted, T.textDarkMuted) as string;

	return (
		<DiModal open={open} onClose={onClose} dark={dark} variant="dialog" size="md" width={580}>
			<div style={{ display: 'flex', minHeight: 280 }}>

				{/* ── Left: full-bleed illustration ────────────────────────── */}
				<div style={{ width: 250, flexShrink: 0, position: 'relative' }}>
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
							style={{
								position: 'absolute',
								inset: 0,
								width: '100%',
								height: '100%',
								objectFit: 'cover',
								display: 'block',
							}}
						/>
					) : (
						<img
							src={getWelcomeIllustration(APP_VERSION)}
							alt=""
							loading="eager"
							style={{
								position: 'absolute',
								inset: 0,
								width: '100%',
								height: '100%',
								objectFit: 'cover',
								display: 'block',
							}}
						/>
					)}
				</div>

				{/* ── Right: content ───────────────────────────────────────── */}
				<div style={{
					flex: 1,
					position: 'relative',
					padding: '28px 24px 24px',
					display: 'flex',
					flexDirection: 'column',
				}}>
					{/* Close button — absolute positioned top-right of content zone */}
					<div style={{ position: 'absolute', top: 12, right: 12, zIndex: 1 }}>
						<DiModal.CloseButton />
					</div>

					{/* Zona 1 — Identidad */}
					<div style={{ marginBottom: 28 }}>
						<img
							src={logoImg}
							alt={t('modal.welcome.logoAlt')}
							style={{ height: 28, width: 'auto', marginBottom: 8, display: 'block' }}
						/>
						<div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
							<span style={{
								fontFamily: TYPE.panelHeader.family,
								fontWeight: 700,
								fontSize: 20,
								letterSpacing: '-0.01em',
								color: dk(dark, T.dark, T.textDark) as string,
							}}>
								<Wordmark />
							</span>
							<span style={{
								fontFamily: TYPE.numericValue.family,
								fontWeight: TYPE.numericValue.weight,
								fontSize: TYPE.numericValue.size,
								letterSpacing: '0.03em',
								color: muted,
							}}>
								v{APP_VERSION}
							</span>
						</div>
						<p style={{
							margin: '6px 0 0',
							fontFamily: TYPE.controlLabel.family,
							fontWeight: TYPE.controlLabel.weight,
							fontSize: 12,
							lineHeight: 1.4,
							color: muted,
						}}>
							{t('modal.welcome.tagline')}
						</p>
					</div>

					{/* Zona 2 — Acciones */}
					<div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'stretch', marginBottom: 28 }}>
						{isMidSession ? (
							<DiModal.PrimaryActionLg onClick={onClose}>
								{t('modal.welcome.cta.backToDrawing')}
							</DiModal.PrimaryActionLg>
						) : (
							<>
								{onRestoreAutosave && (
									<DiModal.PrimaryActionLg onClick={onRestoreAutosave}>
										{t('modal.welcome.cta.restore')}
									</DiModal.PrimaryActionLg>
								)}
								{onRestoreAutosave ? (
									<DiModal.SecondaryActionLg onClick={onStart ?? onClose}>
										{t('modal.welcome.cta.primary')}
									</DiModal.SecondaryActionLg>
								) : (
									<DiModal.PrimaryActionLg onClick={onStart ?? onClose}>
										{t('modal.welcome.cta.primary')}
									</DiModal.PrimaryActionLg>
								)}
								<DiModal.SecondaryAction onClick={handleLoadExample} disabled={isLoadingExample}>
									{isLoadingExample ? t('modal.welcome.cta.loading') : t('modal.welcome.cta.secondary')}
								</DiModal.SecondaryAction>
								<input
									ref={loadFileInputRef}
									type="file"
									accept={diorAccept()}
									style={{ display: 'none' }}
									onChange={e => {
										const f = e.target.files?.[0];
										if (f) handleLoadProject(f, null, onClose);
										if (loadFileInputRef.current) loadFileInputRef.current.value = '';
									}}
								/>
								<DiModal.SecondaryAction onClick={() => loadFileInputRef.current?.click()}>
									{t('modal.welcome.cta.loadFile')}
								</DiModal.SecondaryAction>
							</>
						)}
					</div>

					{/* NIVEL 1 — morado, peso 500, sin underline (C22) */}
					<div style={{
						textAlign: 'left',
						fontFamily: TYPE.numericValue.family,
						fontWeight: 500,
						fontSize: TYPE.numericValue.size,
						lineHeight: 1.5,
					}}>
						<div>
							<ResourceLink href={INTERFACE_TOUR_SRC[language]} onClick={e => { e.preventDefault(); setTourOpen(true); }}>{t('modal.welcome.tutorial')}</ResourceLink>
						</div>
						<div>
							<ResourceLink href="https://www.instagram.com/dumaker/">{t('modal.welcome.dumaker')}</ResourceLink>
							<span style={{ color: muted, margin: '0 6px' }}>·</span>
							<ResourceLink href="https://ko-fi.com/dumaker">{t('modal.welcome.kofi')}</ResourceLink>
						</div>
					</div>

					{/* NIVEL 2 — muted, peso 400, underline permanente (C22) */}
					<div style={{
						marginTop: 14,
						textAlign: 'left',
						fontFamily: TYPE.numericValue.family,
						fontWeight: 400,
						fontSize: TYPE.numericValue.size,
						lineHeight: 1.5,
						color: muted,
					}}>
						<div>
							<ResourceLink href="https://apps.apple.com/pa/app/graintouch/id6740813845" mutedColor={muted}>{t('modal.welcome.graintouch')}</ResourceLink>
						</div>
						<div>
							<button
								onClick={handleBugReport}
								style={{
									background: 'none',
									border: 'none',
									cursor: 'pointer',
									fontFamily: TYPE.numericValue.family,
									fontWeight: 400,
									fontSize: TYPE.numericValue.size,
									color: muted,
									textDecoration: 'underline',
									padding: 0,
								}}
							>
								{t('modal.welcome.bugReport.link')}
							</button>
						</div>
						{hasFinePointer() && (
							<div>
								<button
									onClick={() => setShortcutsExpanded(!shortcutsExpanded)}
									style={{
										background: 'transparent',
										border: 'none',
										cursor: 'pointer',
										display: 'inline-flex',
										alignItems: 'center',
										gap: 6,
										color: muted,
										fontFamily: TYPE.numericValue.family,
										fontWeight: 400,
										fontSize: TYPE.numericValue.size,
										padding: 0,
									}}
								>
									<span style={{ textDecoration: 'underline' }}>{t('modal.welcome.shortcuts')}</span>
									<Ico name={shortcutsExpanded ? 'chevron-up' : 'chevron-down'} size={14} color={muted} />
								</button>
								{shortcutsExpanded && (
									<div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 220, overflowY: 'auto' }}>
										{SHORTCUTS_GROUPS.map(group => (
											<div key={group.categoryKey}>
												<div style={{
													fontFamily: TYPE.controlLabel.family,
													fontWeight: 400,
													fontSize: 10,
													textTransform: 'uppercase' as const,
													letterSpacing: '0.06em',
													color: muted,
													marginBottom: 6,
												}}>
													{t(group.categoryKey)}
												</div>
												{group.items.map(item => (
													<div key={item.labelKey} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, fontSize: 10, lineHeight: '20px' }}>
														<span style={{ fontFamily: TYPE.controlLabel.family, fontWeight: 400, fontSize: 10, color: dk(dark, T.dark, T.textDark) as string }}>
															{t(item.labelKey)}
														</span>
														<span style={{ fontFamily: TYPE.numericValue.family, fontWeight: 500, fontSize: 10, color: muted, letterSpacing: '0.02em' }}>
															{localizeShortcut(formatShortcut(item.shortcut), t)}{item.qualifierKey ? ` (${t(item.qualifierKey)})` : ''}
														</span>
													</div>
												))}
											</div>
										))}
									</div>
								)}
							</div>
						)}

						<div style={{ marginTop: 10 }}>
							<label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
								<input
									type="checkbox"
									checked={state.soundsEnabled}
									onChange={e => dispatch({ type: 'SET_SOUNDS_ENABLED', payload: e.target.checked })}
									style={{ cursor: 'pointer', accentColor: '#7c5cbf', margin: 0 }}
								/>
								<span>{t('modal.welcome.sounds.toggle')}</span>
							</label>
						</div>
						<div style={{ marginTop: 6 }}>
							<button
								onClick={() => setCreditsExpanded(!creditsExpanded)}
								style={{
									background: 'transparent',
									border: 'none',
									cursor: 'pointer',
									display: 'inline-flex',
									alignItems: 'center',
									gap: 6,
									color: muted,
									fontFamily: TYPE.numericValue.family,
									fontWeight: 400,
									fontSize: TYPE.numericValue.size,
									padding: 0,
								}}
							>
								<span style={{ textDecoration: 'underline' }}>{t('modal.welcome.sounds.credits')}</span>
								<Ico name={creditsExpanded ? 'chevron-up' : 'chevron-down'} size={14} color={muted} />
							</button>
							{creditsExpanded && (
								<div style={{ marginTop: 6 }}>
									{t('modal.welcome.sounds.creditPrefix')}{' '}
									<ResourceLink href="https://pixabay.com/es/users/juniorsoundays-19205462/" mutedColor={muted}>Juniorsoundays</ResourceLink>
									{', '}
									<ResourceLink href="https://pixabay.com/es/users/freesound_community-46691455/" mutedColor={muted}>freesound_community</ResourceLink>
									{' & '}
									<ResourceLink href="https://pixabay.com/es/users/photoqueiros-44078343/" mutedColor={muted}>Photoqueiros</ResourceLink>
									{' '}{t('modal.welcome.sounds.creditSuffix')}
								</div>
							)}
						</div>
						<div style={{ marginTop: 6 }}>
							<PrivacyNotice color={muted} />
						</div>
						<div style={{ display: 'flex', justifyContent: 'flex-start', marginTop: 10 }}>
							<LanguageToggle />
						</div>
					</div>

				</div>
			</div>
		</DiModal>
	);
}
