import { createElement } from 'react';
import { toast } from 'sonner@2.0.3';
import type { TranslationParams } from '../../../i18n';
import { countExport } from '../../../utils/exportMilestone';
import { KOFI_URL } from '../../../constants/kofi';
import { T, TYPE, RADIUS } from '../../../design-system/tokens';
import { Ico } from '../../../design-system';

type Translate = (key: string, params?: TranslationParams) => string;

// The success toast of every export (v3.28.8), so that the export counter lives in one place. At the 5th and
// 25th export the same toast adds a small panel (the active layer's tint and corner, `.di-kofi-note` in
// globals.css for light / dark) with one line and a «Ko-fi» link (a tap works: no hover), and stays longer.
export function exportSuccessToast(t: Translate, title: string, description: string, duration: number): void {
	const milestone = countExport();
	if (!milestone) {
		toast.success(title, { description, duration });
		return;
	}
	const link = createElement('a', {
		href: KOFI_URL, target: '_blank', rel: 'noopener noreferrer',
		style: {
			display: 'inline-flex', alignItems: 'center', gap: 5, height: 26, padding: '0 10px 0 6px', flexShrink: 0,
			borderRadius: RADIUS.pill, background: T.purple, color: T.white, textDecoration: 'none',
			fontFamily: TYPE.controlLabel.family, fontWeight: 700, fontSize: 12, whiteSpace: 'nowrap',
		},
	}, createElement(Ico, { name: 'kofi', size: 16 }), t('toast.kofi.action'));
	const note = createElement('span', {
		className: 'di-kofi-note',
		style: { display: 'flex', alignItems: 'center', gap: 10, marginTop: 8, padding: '8px 8px 8px 10px', borderRadius: RADIUS.iconBtn },
	}, createElement('span', null, t(`toast.kofi.milestone${milestone}`)), link);
	toast.success(title, { description: createElement('span', null, description, note), duration: 10000 });
}
