import type { Importing } from './importSpot';

/** Notices whose title says more than a button needs, or names another app, and the two losses that have to be told. */
const INSTEAD: Record<string, string> = {
	'toast.svg.doneTitle': 'toast.paste.doneTitle',
	'toast.paste.figmaTitle': 'toast.paste.notHereTitle',
	'toast.svg.doneLostDesc': 'toast.paste.lostShort',
	'toast.svg.lostText': 'toast.paste.textLostShort',
};

/** The words of the notices of the «Copiar» and «Pegar» buttons (MoveSceneButtons): the title, and what one can do about it. */
export const shortNotices = (t: Importing['t']): Importing['t'] => (key, params) => {
	const other = INSTEAD[key];
	return other ? t(other) : key.endsWith('Desc') ? '' : t(key, params);
};
