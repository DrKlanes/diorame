import { useEffect, useSyncExternalStore, type ComponentType } from 'react';
import { useTranslation } from '../../i18n';
import { lazyPiece, withPiece } from '../../utils/lazyPiece';

/**
 * A panel in a file of its own (utils/lazyPiece.ts). Loaded, it renders in the same pass as any other component: with
 * React.lazy the first opening always leaves an empty frame. `needed={false}`: mounted, but not to be seen yet, so it is
 * neither asked for nor missed.
 */
export function lazyPanel<P extends object>(load: () => Promise<ComponentType<P>>): ComponentType<P & { needed?: boolean }> {
	const piece = lazyPiece(load);
	return function LazyPanel({ needed = true, ...props }: P & { needed?: boolean }) {
		const { t } = useTranslation();
		const Panel = useSyncExternalStore(piece.subscribe, piece.now);
		const missing = needed && !Panel;
		useEffect(() => { if (missing) withPiece(piece, t, () => {}); }, [missing, t]);
		return Panel ? <Panel {...(props as unknown as P)} /> : null;
	};
}
