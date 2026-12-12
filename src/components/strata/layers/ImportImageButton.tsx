import { useRef } from 'react';
import { DiActionButton } from '../../../design-system';
import { useTranslation } from '../../../i18n/useTranslation';
import { useImageImport } from '../../../hooks/useImageImport';
import { IMAGE_ACCEPT } from '../../../constants/imageImport';
import { openImageAdjust } from '../../../utils/imageAdjust';

// «Importar imagen» of the layers panel (v3.30.0): picks a PNG / JPG / WebP and brings it in as a layer (useImageImport).
// With a picture on the active layer, «Quitar fondo y recortar» beside it opens its background panel (v3.30.2).
export function ImportImageButton({ dark, disabled, adjustShapeId }: { dark: boolean; disabled: boolean; adjustShapeId?: string }) {
	const { t } = useTranslation();
	const { importPicture } = useImageImport();
	const inputRef = useRef<HTMLInputElement>(null);
	return (
		<>
			<DiActionButton name="image" onClick={() => inputRef.current?.click()}
				dark={dark} tooltip={t('layers.action.importImage')} disabled={disabled} />
			{adjustShapeId && <DiActionButton name="wand" onClick={() => openImageAdjust(adjustShapeId)}
				dark={dark} tooltip={t('layers.action.adjustImage')} />}
			<input ref={inputRef} type="file" accept={IMAGE_ACCEPT} style={{ display: 'none' }}
				onChange={e => {
					const file = e.target.files?.[0];
					e.target.value = '';
					if (file) void importPicture(file);
				}} />
		</>
	);
}
