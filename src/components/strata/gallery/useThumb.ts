import { useEffect, useState, type RefObject } from 'react';
import { thumbFor, thumbFromBlob, type ThumbResult } from '../../../utils/galleryThumbs';
import type { GalleryItem } from './galleryItems';

// The thumbnail of a card, asked for only when it nears the visible part of the grid.

/** Preload: up to ~1200 px below the visible part of the grid (400 px above), so a scroll finds them ready. */
const PRELOAD_MARGIN = '400px 0px 1200px 0px';

function requestThumb(item: GalleryItem, urgent: boolean): Promise<ThumbResult> {
	if (item.recent) return item.recent.thumb ? thumbFromBlob(item.thumbKey, item.recent.thumb) : Promise.resolve({ kind: 'empty' });
	const getFile = () => item.file ? Promise.resolve(item.file) : item.entry?.file ? Promise.resolve(item.entry.file) : item.entry!.handle!.getFile();
	return thumbFor(item.thumbKey, getFile, urgent);
}

export function useThumb(item: GalleryItem, ref: RefObject<HTMLElement>, scrollRoot: HTMLElement | null): ThumbResult | null {
	const [thumb, setThumb] = useState<ThumbResult | null>(null);
	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		let live = true;
		const go = (urgent: boolean) => requestThumb(item, urgent).then(r => { if (live) setThumb(r); });
		if (typeof IntersectionObserver === 'undefined') { void go(true); return () => { live = false; }; }
		// Two watchers: near → queued as preload; on screen → moved ahead of every preload still waiting.
		const near = new IntersectionObserver(entries => {
			if (entries.some(e => e.isIntersecting)) { near.disconnect(); void go(false); }
		}, { root: scrollRoot, rootMargin: PRELOAD_MARGIN });
		const onScreen = new IntersectionObserver(entries => {
			if (entries.some(e => e.isIntersecting)) { onScreen.disconnect(); void go(true); }
		}, { root: scrollRoot });
		near.observe(el);
		onScreen.observe(el);
		return () => { live = false; near.disconnect(); onScreen.disconnect(); };
	}, [item.thumbKey, scrollRoot]);   // eslint-disable-line react-hooks/exhaustive-deps
	return thumb;
}
