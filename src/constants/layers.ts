// Layer and history constants of the document model. No imports on purpose: the render, export and utils
// modules that only need a number take it from here without pulling the reducer.
export const BASE_DEPTH_STEP = 150;
export const MAX_LAYERS = 10;
export const MAX_HISTORY_STEPS = 50;
