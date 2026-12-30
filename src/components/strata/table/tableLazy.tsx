// The table in a chunk of its own, loaded when it is asked for. One that cannot be loaded (Diorame was updated with
// this tab open, or there is no network) says so and offers to reload, as «Enviar al móvil» does (send/sendLazy.tsx).
import { lazy, Suspense, type ComponentType } from 'react';
import { SendUnavailable } from '../send/sendLazy';
import { T } from '../../../design-system/tokens';
import { useTranslation } from '../../../i18n';
import { worn } from '../viewer/look';
import { CARD_ROOM, CHIP } from '../viewer/viewerStyles';
import type { TableHostProps } from './TableHost';

const Host = lazy<ComponentType<TableHostProps>>(() => import('./TableHost').catch(() => ({ default: ({ onClose }: TableHostProps) => <SendUnavailable onClose={onClose} /> })));
function Coming() {
	const { t } = useTranslation();
	const dress = worn();
	if (dress) return <dress.TableComing />;
	return <div style={{ ...CARD_ROOM, zIndex: 2, background: T.viewer.backdrop }}><span role="status" style={{ ...CHIP, margin: 'auto', cursor: 'default' }}>{t('viewer.table.making')}</span></div>;
}
export const TableHost = (props: TableHostProps) => <Suspense fallback={<Coming />}><Host {...props} /></Suspense>;
