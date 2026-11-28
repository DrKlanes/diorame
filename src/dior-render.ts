// Build entry of https://diorame.dumaker.com/dior-render.js (vite.config.ts): the .dior renderer the Super Riso Lab
// imports. Contract and behaviour in components/strata/canvas/diorRender.ts.
export { parseDior, frameOf, renderDior } from './components/strata/canvas/diorRender';
// v3.26.109, optional for the Lab (it checks typeof paletteOf === 'function'): the shapes' colours. canvas/diorPalette.ts.
export { paletteOf } from './components/strata/canvas/diorPalette';
