import { useRef } from 'react';
import { DiActionButton } from '../../../design-system';
import { useTranslation } from '../../../i18n/useTranslation';
import { useImageImport } from '../../../hooks/useImageImport';
import { IMAGE_ACCEPT } from '../../../constants/imageImport';

// «Importar imagen» of the layers panel (v3.30.0): picks a PNG / JPG / WebP and brings it in as a layer (useImageImport).
export function ImportImageButton({ dark, disabled }: { dark: boolean; disabled: boolean }) {
	const { t } = useTranslation();
	const { importPicture } = useImageImport();
	const inputRef = useRef<HTMLInputElement>(null);
	return (
		<>
			<DiActionButton name="image" onClick={() => inputRef.current?.click()}
				dark={dark} tooltip={t('layers.action.importImage')} disabled={disabled} />
			<input ref={inputRef} type="file" accept={IMAGE_ACCEPT} style={{ display: 'none' }}
				onChange={e => {
					const file = e.target.files?.[0];
					e.target.value = '';
					if (file) void importPicture(file);
				}} />
		</>
	);
}
