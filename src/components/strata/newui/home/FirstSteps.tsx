// The first steps, over the empty sheet: the same as modals/OnboardingOverlayV2.tsx, in one box and in the hand of the new interface.
import { useState } from 'react';
import { useTranslation } from '../../../../i18n';
import { Icon, type GlyphName } from '../glyphs';

type Step = { icon: GlyphName; key: string; badge?: string };

const GROUPS: { key: string; steps: Step[] }[] = [
	{ key: 'draw', steps: [{ icon: 'organic', key: 'blob' }, { icon: 'ink', key: 'brush' }, { icon: 'layers', key: 'layers' }] },
	{ key: 'view', steps: [{ icon: 'orbit', key: 'motion' }, { icon: 'EFFECTS', key: 'effects' }, { icon: 'SPACING', key: 'depth' }] },
	{ key: 'animate', steps: [{ icon: 'film', key: 'animation', badge: 'modal.onboarding.card.animation.badge' }] },
];

/** Written in capitals for today's look. */
const calm = (text: string) => text[0] + text.slice(1).toLowerCase();

export function FirstSteps({ onClose, onLoadExample }: { onClose: () => void; onLoadExample: () => Promise<void> }) {
	const { t } = useTranslation();
	const [loading, setLoading] = useState(false);
	const example = async () => { setLoading(true); try { await onLoadExample(); } finally { setLoading(false); onClose(); } };
	return (
		<div className="nu-steps" data-box>
			<h2>{t('modal.onboarding.header')}</h2>
			<p>{t('modal.onboarding.tagline')}</p>
			{GROUPS.map(({ key, steps }) => (
				<section key={key}>
					<h3>{calm(t(`modal.onboarding.section.${key}`))}</h3>
					<ul>
						{steps.map(step => (
							<li key={step.key}>
								<Icon name={step.icon} />
								<b>{t(`modal.onboarding.card.${step.key}.title`)}{step.badge && <small>{calm(t(step.badge))}</small>}</b>
								<span>{t(`modal.onboarding.card.${step.key}.desc`)}</span>
							</li>
						))}
					</ul>
				</section>
			))}
			<div>
				<button type="button" className="nu-act" onClick={() => void example()} disabled={loading}>{t(loading ? 'modal.onboarding.cta.exampleLoading' : 'modal.onboarding.cta.example')}</button>
				<button type="button" className="nu-act nu-first" onClick={onClose}>{t('modal.onboarding.cta.start')}</button>
			</div>
		</div>
	);
}
