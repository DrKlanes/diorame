// The paper does not turn dark or light in the middle of an export or of a take (v3.67.0).
import { afterEach, expect, it, vi } from 'vitest';
import { orbitTake } from '../src/components/strata/canvas/orbitTake';
import { canTurnPaper } from '../src/utils/turnPaper';

afterEach(() => { vi.restoreAllMocks(); });

it('at any other time, yes', () => {
	expect(canTurnPaper({ isExporting: false })).toBe(true);
	expect(canTurnPaper({ isExporting: true })).toBe(false);
	vi.spyOn(orbitTake, 'getStatus').mockReturnValue({ ...orbitTake.getStatus(), recording: true });
	expect(canTurnPaper({ isExporting: false })).toBe(false);
});
