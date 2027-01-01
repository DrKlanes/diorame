// Super Riso in the row of the effects: what its column is worth and which style is on, in each of its three techniques. The values,
// their limits and what they do are today's (fx/SuperRisoBlock.tsx, constants/superRiso*.ts).
import { RISO_STYLE_ORDER, risoStyleMatches, type SuperRisoPatch } from '../../../../constants/superRiso';
import { STENCIL_STYLE_ORDER, stencilStyleMatches } from '../../../../constants/superRisoStencil';
import { XEROX_STYLE_ORDER, xeroxStyleMatches } from '../../../../constants/superRisoXerox';
import type { Action } from '../../../../types/strataActions';
import type { SuperRisoSettings } from '../../../../types/strataTypes';
import type { GlyphName } from '../glyphs';

type Technique = {
	id: SuperRisoSettings['technique']; face: GlyphName;
	/** What its column is: how badly it is printed. */
	strength: string; at: (sr: SuperRisoSettings) => number; to: (v: number) => SuperRisoPatch;
	styles: readonly Extract<Action, { type: 'APPLY_SUPER_RISO_STYLE' }>['payload'][]; styleName: string; matches: (sr: SuperRisoSettings, id: never) => boolean;
};

export const TECHNIQUES: readonly Technique[] = [
	{ id: 'riso', face: 'riso', strength: 'fx.superRiso.imperfection', at: sr => sr.imperfection, to: v => ({ imperfection: v }),
		styles: RISO_STYLE_ORDER, styleName: 'fx.superRiso.style.', matches: risoStyleMatches },
	{ id: 'xerox', face: 'op_xerox', strength: 'fx.superRiso.xerox.dirt', at: sr => sr.xerox.dirt, to: v => ({ xerox: { dirt: v } }),
		styles: XEROX_STYLE_ORDER, styleName: 'fx.superRiso.xerox.style.', matches: (sr, id) => xeroxStyleMatches(sr.xerox, id) },
	{ id: 'stencil', face: 'op_stencil', strength: 'fx.superRiso.xerox.sloppy', at: sr => sr.stencil.sloppy, to: v => ({ stencil: { sloppy: v } }),
		styles: STENCIL_STYLE_ORDER, styleName: 'fx.superRiso.stencil.style.', matches: (sr, id) => stencilStyleMatches(sr.stencil, id) },
];
export const techniqueOf = (sr: SuperRisoSettings) => TECHNIQUES.find(x => x.id === sr.technique) ?? TECHNIQUES[0];
/** Which of its styles the controls still match; -1, none: it has been changed by hand. */
export const styleOf = (sr: SuperRisoSettings) => { const { styles, matches } = techniqueOf(sr); return styles.findIndex(id => matches(sr, id as never)); };
/** Whether another technique or another style has just been chosen: what changes then is not its strength by hand, even if it changes too. */
export const isChosen = (was: SuperRisoSettings, now: SuperRisoSettings) => was.technique !== now.technique || (styleOf(now) >= 0 && styleOf(now) !== styleOf(was));
