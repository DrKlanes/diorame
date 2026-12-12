import { useRef } from 'react';
import { DiActionButton } from '../../../design-system';
import { useTranslation } from '../../../i18n/useTranslation';
import { useImageImport } from '../../../hooks/useImageImport';
import { IMAGE_ACCEPT } from '../../../constants/imageImport';
import { openImageAdjust } from '../../../utils/imageAdjust';

// «Importar imagen» of the layers panel (v3.30.0): picks PNG / JPG / WebP files (several at once since v3.30.7) and brings it in as a layer (useImageImport).
// Beside «+» (v3.30.2: in the expanded panel's header, so the bottom row keeps its width).
export function ImportImageButton({ dark, disabled }: { dark: boolean; disabled: boolean }) {
	const { t } = useTranslation();
	const { importPictures } = useImageImport();
	const inputRef = useRef<HTMLInputElement>(null);
	return (
		<>
			<DiActionButton name="layer-image" onClick={() => inputRef.current?.click()}
				dark={dark} tooltip={t('layers.action.importImage')} disabled={disabled} />
			<input ref={inputRef} type="file" accept={IMAGE_ACCEPT} multiple style={{ display: 'none' }}
				onChange={e => {
					const files = Array.from(e.target.files ?? []);
					e.target.value = '';
					if (files.length) void importPictures(files);
				}} />
		</>
	);
}

// «Quitar fondo y recortar» (v3.30.2): only with a picture on the active layer; opens its background panel.
export function AdjustImageButton({ dark, shapeId }: { dark: boolean; shapeId?: string }) {
	const { t } = useTranslation();
	if (!shapeId) return null;
	return <DiActionButton name="image-wand" onClick={() => openImageAdjust(shapeId)} dark={dark} tooltip={t('layers.action.adjustImage')} />;
}
