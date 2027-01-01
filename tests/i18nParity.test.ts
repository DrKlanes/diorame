/// <reference types="node" />
// ES / EN parity (v3.26.114). The rule it enforces: no visible text without its two keys.
//
//   1. The two dictionaries hold the same keys, none empty, none written twice, with the same {params}.
//   2. A Spanish value identical to the English one is on SAME_IN_BOTH, or it was never translated.
//   3. Every key the code names exists, and the code names every key of the dictionaries (no orphans).
//   4. No visible text is written straight into the code (helpers/i18nScan.ts parses every file of src/).
//
// A red test is fixed with the two keys. An entry is added to a list below only for what must NOT be
// translated (a brand, a proper name, a code value, a developer tool), with its reason; an entry that no
// longer matches anything fails too, so the lists cannot rot. What the scan cannot see: REFERENCE.md §10, «Tests».
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import { en } from '../src/i18n/dictionaries/en';
import { es } from '../src/i18n/dictionaries/es';
import { en as helpEn } from '../src/i18n/dictionaries/help.en';
import { es as helpEs } from '../src/i18n/dictionaries/help.es';
import { scanSource, sourceFiles, readSource, dictionaryKeys, type Rule } from './helpers/i18nScan';

const SRC = join(__dirname, '..', 'src');
/** The app's, and the one that comes with the help and with nothing else (newui/help/): the same rules for both, and no key in the two of them. */
const DICTIONARIES = [['en', en], ['es', es], ['help.en', helpEn], ['help.es', helpEs]] as const;
const PAIRS = [['en.ts and es.ts', en, es], ['help.en.ts and help.es.ts', helpEn, helpEs]] as const;
const EN: Record<string, string> = { ...en, ...helpEn }, ES: Record<string, string> = { ...es, ...helpEs };
const NAMESPACES: ReadonlySet<string> = new Set(Object.keys(EN).map(k => k.split('.')[0]));

// ── Same value in both languages ─────────────────────────────────────────────
const SAME_IN_BOTH: readonly { reason: string; keys: readonly string[] }[] = [
	{ reason: 'the same word in both languages', keys: ['topbar.mode.diorama'] },
	{ reason: 'only parameters, units and format names', keys: [
		'topbar.timelapse.seconds', 'topbar.timelapse.rowDesc', 'topbar.timelapse.fps', 'topbar.anim.fps', 'topbar.snapshot.summaryPng', 'topbar.snapshot.summaryJpg',
		'topbar.file.svg', 'topbar.snapshot.output.png',
		'toast.save.successDesc', 'fx.depth.1bit', 'fx.depth.cga', 'fx.depth.8color',
		'fx.superRiso.inks.cmyk', 'fx.panel.header', 'fx.superRiso.xerox.lpi', 'fx.superRiso.xerox.angleDeg',
		'gallery.card.meta',
	] },
	{ reason: 'product, technique, tool and font names', keys: [
		'topbar.export.superRiso', 'take.lab', 'take.timelapse', 'fx.group.superRiso', 'fx.superRiso.label', 'fx.superRiso.tooltip',
		'fx.texture.riso.label', 'fx.texture.riso.tooltip', 'fx.superRiso.inks.dpal', 'fx.superRiso.technique.riso',
		'fx.superRiso.technique.stencil', 'fx.superRiso.xerox.style.munari', 'bottombar.draw.tool.blob',
		'modal.onboarding.card.blob.title', 'shortcuts.label.blob', 'modal.mobile.alt', 'modal.welcome.sounds.creditSuffix',
		'text.font.noir', 'text.font.mansion', 'text.font.pharma', 'text.font.comic', 'text.font.dungeon',
		'toast.kofi.action',
	] },
	{ reason: 'term of the trade, used as such in Spanish', keys: [
		'topbar.anim.playbackPingpong', 'bottombar.view.preset.zoom', 'fx.texture.grunge.label', 'fx.texture.grunge.tooltip',
		'fx.lens.dof.label', 'fx.atmosphere.stopMotion.label', 'fx.atmosphere.pixelArt.label', 'fx.atmosphere.pixelArt.tooltip',
		'fx.atmosphere.wiggle.tooltip', 'fx.superRiso.style.lofi', 'fx.superRiso.stencil.spray', 'fx.subcontrol.dither',
		'fx.depth.retro', 'fx.depth.hiColor', 'fx.depth.pocket',
		'palette.segment.alt', 'palette.segment.fade', 'palette.spread.radial',
	] },
	{ reason: 'names of the help: the ones of the tools, techniques, formats and terms above', keys: [
		'help.of', 'help.step.blob.name', 'help.place.blob.name', 'help.place.riso.name', 'help.inner.fade.name', 'help.inner.svg.name', 'help.inner.timelapse.name',
		'help.inner.diorama.name', 'help.inner.print.name', 'help.inner.cam_zoom.name', 'help.inner.fx_grunge.name', 'help.inner.fx_riso.name', 'help.inner.fx_superRiso.name', 'help.inner.stencil.name',
	] },
	{ reason: 'same word in both languages', keys: [
		'fx.superRiso.paper.natural', 'fx.superRiso.stencil.no', 'fx.superRiso.xerox.marker.magenta', 'fx.depth.original',
		'palette.colorAlt.beige',
	] },
];

// ── Files outside the product UI ─────────────────────────────────────────────
const SKIPPED_FILES: readonly { path: RegExp; reason: string }[] = [
	{ path: /^i18n\/dictionaries\//, reason: 'the translations themselves' },
	{ path: /^analytics\//, reason: 'event names and error reports sent to GoatCounter, never shown' },
	{ path: /^preview\//, reason: 'design-system page, only in dev (App.tsx: import.meta.env.DEV && ?preview=true)' },
	{ path: /^components\/strata\/viewport\/PerfHud\.tsx$/, reason: 'developer HUD, only with ?perf=1' },
	{ path: /^components\/strata\/newui\/ContactHud\.tsx$/, reason: 'developer HUD, only with ?perf=1' },
	{ path: /^components\/strata\/canvas\/superRiso\/(perfOverlay|measure)\.ts$/, reason: 'developer instrument, only with ?srdebug=1' },
	{ path: /^components\/strata\/viewer\/TiltSpike\.tsx$/, reason: 'phone viewer spike, a measuring page only with ?tilt=1' },
	{ path: /^(components\/strata\/send\/ConnectionTest\.tsx|utils\/sendLink\.ts)$/, reason: 'connection test of «Enviar al móvil», a measuring page only with ?conexion=1, and the report it writes' },
	{ path: /^components\/strata\/canvas\/superRiso\/inks\.ts$/, reason: 'the official names of the Riso inks: engine data' },
];

// ── Literal text that stays literal ──────────────────────────────────────────
const EXCEPTIONS: readonly { file: string; texts: readonly string[]; reason: string }[] = [
	{ file: 'design-system/LanguageToggle.tsx', texts: ['English', 'Español'], reason: 'each language is named in itself' },
	{ file: 'design-system/Wordmark.tsx', texts: ['diorame'], reason: 'brand wordmark' },
	{ file: 'components/strata/newui/home/Foot.tsx', texts: ['English', 'Español', 'EN', 'ES'], reason: 'each language is named in itself' },
	{ file: 'components/strata/newui/home/Home.tsx', texts: ['@dumaker', 'Ko-fi'], reason: 'proper names' },
	{ file: 'components/strata/newui/home/More.tsx', texts: ['@dumaker'], reason: 'proper name' },
	{ file: 'components/AppErrorBoundary.tsx', texts: ["'Parkinsans Variable',"], reason: 'CSS font stack' },
	{ file: 'components/strata/text/TextSessionPanel.tsx', texts: ['Aa'], reason: 'type specimen of each font' },
	{ file: 'components/strata/newui/text/TextBar.tsx', texts: ['Aa'], reason: 'type specimen of each font' },
	{ file: 'components/strata/newui/help/demosTools.tsx', texts: ['Aa'], reason: 'type specimen of each font' },
	{ file: 'components/strata/text/TextSessionPanel.tsx', texts: ["'Courier Prime', monospace", "'Cinzel', serif", "'Inter', sans-serif", "'Bangers', cursive", "'Inknut Antiqua', serif"], reason: 'CSS font stacks' },
	{ file: 'components/strata/canvas/diorRender.ts', texts: ['Courier Prime', 'Inknut Antiqua'], reason: 'font family names to load' },
	{ file: 'design-system/tokens.ts', texts: ["'Manrope', sans-serif", "'Sora', sans-serif", "'Parkinsans Variable', sans-serif"], reason: 'CSS font stacks' },
	{ file: 'utils/formatExport.ts', texts: ['Full HD'], reason: 'video format name' },
	{ file: 'constants/superRiso.ts', texts: ['Taller limpio', 'Fanzine', 'Lo-fi', 'Cuatricromía'], reason: "the Lab's style labels, never rendered: the panel shows t('fx.superRiso.style.<id>')" },
	{ file: 'components/strata/canvas/superRiso/panel.ts', texts: ['Taller limpio', 'Fanzine', 'Lo-fi', 'Cuatricromía'], reason: 'engine ported from the Lab: labels never rendered' },
	{ file: 'components/strata/canvas/superRiso/engine.ts', texts: ['BLUR fill ¼ H', 'BLUR fill ¼ V'], reason: 'GPU pass names for the timer' },
	{ file: 'components/strata/canvas/superRiso/applySuperRiso.ts', texts: ['SUPER RISO ·'], reason: 'header of the ?srdebug=1 overlay' },
	{ file: 'hooks/useSaveLoad.ts', texts: ['Untitled Project'], reason: 'value of old .dior files, turned into the untitled sentinel: never shown' },
	{ file: 'state/loadProject.ts', texts: ['Untitled Project'], reason: 'value of old .dior files, turned into the untitled sentinel: never shown' },
];

/** Key names a `shortcut` string may spell out. Shift and Space are shown translated by localizeShortcut(). */
// Esc and Alt read the same in both languages: they need no key of their own.
const KEY_NAMES = new Set(['Ctrl', 'Shift', 'Space', 'Click', 'Enter', 'Esc', 'Alt']);

/** Keys nothing names, neither whole nor as the fixed start of a built one. */
const orphanKeys = (keys: readonly string[], named: readonly string[], built: readonly string[]): string[] => {
	const whole = new Set(named);
	return keys.filter(k => !whole.has(k) && !built.some(p => k.startsWith(p)));
};

const placeholders = (s: string): string => (s.match(/\{\w+\}/g) ?? []).sort().join(' ');

const files = sourceFiles(SRC).filter(f => !SKIPPED_FILES.some(s => s.path.test(f)));
const scans = files.map(file => ({ file, ...scanSource(readSource(SRC, file), NAMESPACES) }));

describe('i18n parity · dictionaries', () => {
	it.each(PAIRS)('%s: every key exists in both languages', (_, inEnglish, inSpanish) => {
		expect(Object.keys(inEnglish).filter(k => !(k in inSpanish)), 'missing in Spanish').toEqual([]);
		expect(Object.keys(inSpanish).filter(k => !(k in inEnglish)), 'missing in English').toEqual([]);
	});

	it('the help has no key of the app: its own would hide it', () => {
		expect(Object.keys(helpEn).filter(k => k in en)).toEqual([]);
	});

	it.each(DICTIONARIES)('%s: no empty value and no key written twice', (lang, dict) => {
		expect(Object.keys(dict).filter(k => !dict[k].trim())).toEqual([]);
		const written = dictionaryKeys(readSource(SRC, `i18n/dictionaries/${lang}.ts`));
		expect(written.filter((k, i) => written.indexOf(k) !== i)).toEqual([]);
		expect(written.length).toBe(Object.keys(dict).length);
	});

	it('both languages take the same {parameters}', () => {
		expect(Object.keys(EN).filter(k => k in ES && placeholders(EN[k]) !== placeholders(ES[k]))).toEqual([]);
	});

	it('a value identical in both languages is a listed exception', () => {
		const allowed = SAME_IN_BOTH.flatMap(g => g.keys);
		const identical = Object.keys(EN).filter(k => EN[k] === ES[k]);
		expect(identical.filter(k => !allowed.includes(k)), 'not translated? translate it, or list it in SAME_IN_BOTH').toEqual([]);
		expect(allowed.filter(k => !identical.includes(k)), 'stale entries of SAME_IN_BOTH').toEqual([]);
	});
});

describe('i18n parity · code', () => {
	it('every key the code names exists', () => {
		const missing = scans.flatMap(s => s.keys.filter(k => !(k.key in EN) || !(k.key in ES)).map(k => `${s.file}:${k.line} ${k.key}`));
		expect(missing).toEqual([]);
	});

	it('every built key starts like some existing key', () => {
		const dead = scans.flatMap(s => s.prefixes.filter(p => !Object.keys(EN).some(k => k.startsWith(p.prefix))).map(p => `${s.file}:${p.line} ${p.prefix}…`));
		expect(dead).toEqual([]);
	});

	it('no orphan key: the code names every key of the dictionaries', () => {
		const named = scans.flatMap(s => s.keys.map(k => k.key));
		const built = scans.flatMap(s => s.prefixes.map(p => p.prefix));
		expect(orphanKeys(Object.keys({ ...en, ...es }), named, built), 'used by nothing: delete it from en.ts and es.ts').toEqual([]);
	});

	it('no visible text is written outside the dictionaries', () => {
		const excused = (file: string, text: string) => EXCEPTIONS.some(e => e.file === file && e.texts.includes(text));
		const found = scans.flatMap(s => s.findings.filter(f => !excused(s.file, f.text)).map(f => `${s.file}:${f.line} [${f.rule}] ${JSON.stringify(f.text)}`));
		expect(found, 'add the key to en.ts and es.ts and use t(); see the head of this file').toEqual([]);
	});

	it('shortcut strings spell only key names the app knows how to show', () => {
		const unknown = scans.flatMap(s => s.shortcuts.flatMap(sc => (sc.text.match(/\p{L}{2,}/gu) ?? [])
			.filter(word => !KEY_NAMES.has(word)).map(word => `${s.file}:${sc.line} ${word}`)));
		expect(unknown, 'a new key name needs its two keys and its line in localizeShortcut()').toEqual([]);
	});

	it('no stale exception and no stale skipped path', () => {
		const stale = EXCEPTIONS.flatMap(e => {
			const found = scans.find(s => s.file === e.file)?.findings.map(f => f.text) ?? [];
			return e.texts.filter(t => !found.includes(t)).map(t => `${e.file} ${JSON.stringify(t)}`);
		});
		expect(stale).toEqual([]);
		const all = sourceFiles(SRC);
		expect(SKIPPED_FILES.filter(s => !all.some(f => s.path.test(f))).map(s => String(s.path))).toEqual([]);
	});
});

// The instrument is only worth what it catches: every kind of leak is planted here, and each has to be seen.
describe('i18n parity · the scan catches what it says', () => {
	const rules = (code: string): Rule[] => scanSource(code, NAMESPACES).findings.map(f => f.rule);

	it.each<[Rule, string]>([
		['jsx-text', 'const A = () => <span>Hello there</span>;'],
		['jsx-expr', "const A = ({ on }) => <span>{on ? 'Yes' : t('common.off')}</span>;"],
		['text-attr', 'const A = () => <button aria-label="Close" />;'],
		['text-attr', 'const A = ({ n }) => <Row tooltip={`Layer ${n}`} />;'],
		['text-name', "const OPTIONS = [{ value: 1, label: 'Soft' }];"],
		['text-name', "const title = ready ? 'Ready' : '';"],
		['ui-call', "toast.error('Hidden');"],
		['ui-call', "window.confirm('Sure?');"],
		['ui-call', "el.textContent = 'Done';"],
		['ui-call', "el.setAttribute('aria-label', 'Close');"],
		['ui-call', "ctx.fillText('Hello', 0, 0);"],
		['raw-error', "toast.error(t('toast.load.errorTitle'), { description: err.message });"],
		['lang-branch', "const w = language === 'es' ? 'Hola' : 'Hello';"],
		['browser-locale', 'const s = n.toLocaleString(undefined, { maximumFractionDigits: 1 });'],
		['prose', "const warn = () => notify('Layer is hidden');"],
		['prose', "const x = pick('Más opciones');"],
	])('%s: %s', (rule, code) => {
		expect(rules(code)).toContain(rule);
	});

	it('leaves translated text, code values and developer messages alone', () => {
		expect(rules(`
			import { x } from './Some Module';
			// A comment that says Hello there
			type Kind = 'Save File';
			console.warn('Could not read the file');
			if (!ctx) throw new Error('No context available');
			const A = ({ n, on }) => <div className="flex Items center" style={{ fontFamily: 'Courier Prime' }}>
				{t('layers.row.name', { n })}{on && <Ico name="eye-off" />}{n} px
				<Row labelKey="fx.texture.grain.label" title={t(on ? 'common.close' : 'common.off')} />
			</div>;
			const s = n.toLocaleString(language);
			const loc = language === 'es' ? 'es-ES' : 'en-US';
		`)).toEqual([]);
	});

	it('reads the keys the code names, whole and built', () => {
		const scan = scanSource("t('toast.nope.title'); const row = { labelKey: 'fx.nope.label' }; t(`layers.badge.${m}`);", NAMESPACES);
		expect(scan.keys.map(k => k.key).sort()).toEqual(['fx.nope.label', 'toast.nope.title']);
		expect(scan.prefixes.map(p => p.prefix)).toEqual(['layers.badge.']);
	});

	it('sees an orphan key', () => {
		const scan = scanSource("t('toast.a.title'); t(`layers.badge.${m}`);", NAMESPACES);
		expect(orphanKeys(['toast.a.title', 'layers.badge.flat', 'toast.a.gone'], scan.keys.map(k => k.key), scan.prefixes.map(p => p.prefix))).toEqual(['toast.a.gone']);
	});

	it('sees a key written twice in a dictionary', () => {
		expect(dictionaryKeys("export const d = { 'a.b': '1', 'a.b': '2' };")).toEqual(['a.b', 'a.b']);
	});
});
