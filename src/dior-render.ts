// Build entry of https://diorame.dumaker.com/dior-render.js (vite.config.ts): the .dior renderer the Super Riso Lab
// imports. Contract and behaviour in components/strata/canvas/diorRender.ts.
export { parseDior, frameOf, renderDior } from './components/strata/canvas/diorRender';
// Optional for the Lab (it checks typeof paletteOf === 'function'): the shapes' colours. canvas/diorPalette.ts.
export { paletteOf } from './components/strata/canvas/diorPalette';
// In one file with the rest: what the app brings when it starts (canvas/seenLightLazy.ts).
import { seenLight } from './components/strata/canvas/light';
import { SEEN_LIGHT } from './components/strata/canvas/seenLight';
seenLight.of = SEEN_LIGHT;
