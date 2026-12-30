// With the welcome or the gallery open the interface steps aside, as it does for a stroke. Going from one to the other, it does not
// come back in between.
import { useEffect } from 'react';
import { comeBack, stepAside } from '../zones';

let open = 0;

export function useAside(isOpen: boolean) {
	useEffect(() => {
		if (!isOpen) return;
		open++;
		stepAside();
		return () => { open--; setTimeout(() => { if (!open) comeBack(true); }, 0); };
	}, [isOpen]);
}
