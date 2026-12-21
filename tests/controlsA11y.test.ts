// What the two workhorse controls of the design system say and refuse (v3.31.74, external audit of 21 Dec 2026): an icon
// button has a name, a toggle says whether it is on, and a disabled option looks disabled and does nothing.
import { createElement, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { LanguageProvider } from '../src/i18n/LanguageContext';
import { DiActionButton } from '../src/design-system/DiActionButton';
import { DiSegmentControl } from '../src/design-system/DiSegmentControl';

const button = (props: Partial<Parameters<typeof DiActionButton>[0]>): string =>
	renderToStaticMarkup(createElement(LanguageProvider, null, createElement(DiActionButton, { name: 'plus', dark: false, onClick: () => {}, ...props })));

describe('DiActionButton', () => {
	it('un botón de solo icono se llama como su tooltip; con texto a la vista, manda el texto', () => {
		expect(button({ tooltip: 'Deshacer' })).toContain('aria-label="Deshacer"');
		expect(button({ tooltip: 'Deshacer', ariaLabel: 'Otro' })).toContain('aria-label="Otro"');
		expect(button({ tooltip: 'Explicación', label: 'Todas las capas' })).not.toContain('aria-label');
	});

	it('solo un interruptor dice si está encendido', () => {
		expect(button({ active: true })).toContain('aria-pressed="true"');
		expect(button({ active: false })).toContain('aria-pressed="false"');
		expect(button({})).not.toContain('aria-pressed');
	});

	it('desactivado lo dice', () => {
		expect(button({ disabled: true })).toContain('aria-disabled="true"');
		expect(button({})).not.toContain('aria-disabled');
	});
});

describe('DiSegmentControl', () => {
	it('una opción desactivada se ve apagada, no recibe el foco y no se puede elegir', () => {
		const onChange = vi.fn();
		const props = { options: [{ value: 'a', label: 'A' }, { value: 'b', label: 'B', disabled: true }], value: 'a', onChange, dark: false };
		const html = renderToStaticMarkup(createElement(DiSegmentControl<string>, props));
		expect(html.match(/aria-disabled="true"/g)).toHaveLength(1);
		expect(html).toMatch(/aria-disabled="true" tabindex="-1"/);
		const items = (DiSegmentControl<string>(props) as ReactElement<{ children: ReactElement<{ onClick: () => void }>[] }>).props.children;
		items[1].props.onClick();
		expect(onChange).not.toHaveBeenCalled();
		items[0].props.onClick();
		expect(onChange).toHaveBeenCalledWith('a');
	});
});
