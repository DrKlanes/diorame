// «Tinta viva» on the table (table/inkSheets.ts): a trial, only where the address says `tintamesa=1`. Nothing on screen
// tells of it. It goes along in every address on the way to the table: the window that sends, the code and the reload.
const PARAM = 'tintamesa';

export const asksTableInk = (search: string): boolean => new URLSearchParams(search).get(PARAM) === '1';
/** What an address made from this one adds to keep asking for it: nothing, or `&tintamesa=1`. */
export const tableInkTail = (search: string): string => (asksTableInk(search) ? `&${PARAM}=1` : '');
