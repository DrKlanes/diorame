// Order of several pictures imported at once (v3.30.7): by the last number in the file name, bottom layer first
// («capa 1», «capa 2», «capa 10»). Names without a number go after the numbered ones, in natural order.
const numberOf = (name: string): number | null => {
	const runs = name.replace(/\.[^.]*$/, '').match(/\d+/g);
	return runs ? Number(runs[runs.length - 1]) : null;
};

const natural = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });

export function byFileNumber<T extends { name: string }>(files: readonly T[]): T[] {
	return [...files].sort((a, b) => {
		const na = numberOf(a.name), nb = numberOf(b.name);
		if (na !== null && nb !== null && na !== nb) return na - nb;
		if ((na === null) !== (nb === null)) return na === null ? 1 : -1;
		return natural(a.name, b.name);
	});
}
