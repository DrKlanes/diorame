import { useEffect, useState } from 'react';
import { IMAGE_ADJUST_EVENT } from '../../../utils/imageAdjust';
import { lazyPanel } from '../lazyPanel';

const ImageAdjustPanel = lazyPanel(() => import('./ImageAdjustPanel').then(m => m.default));

// Mounted once (App): opens the background panel of a picture when utils/imageAdjust.ts asks for it.
export function ImageAdjustHost({ dark }: { dark: boolean }) {
	const [shapeId, setShapeId] = useState<string | null>(null);
	useEffect(() => {
		const open = (e: Event) => setShapeId((e as CustomEvent<string>).detail);
		window.addEventListener(IMAGE_ADJUST_EVENT, open);
		return () => window.removeEventListener(IMAGE_ADJUST_EVENT, open);
	}, []);
	if (!shapeId) return null;
	return <ImageAdjustPanel shapeId={shapeId} dark={dark} onClose={() => setShapeId(null)} />;
}
