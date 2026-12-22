// Nombres de evento que llegan a GoatCounter (v3.26.108): analytics/eventNames.ts.
import { describe, it, expect } from 'vitest';
import { goatEventName, errorType } from '../src/analytics/eventNames';

const exception = (description: string, fatal = false) => ({
	description, fatal, app_version: '0', mode: 'draw', tool: 'brush', device_class: 'desktop' as const, standalone: 'no' as const,
});

describe('goatEventName', () => {
	it('antepone app_ y añade el parámetro clave', () => {
		expect(goatEventName('canvas_ready', {})).toBe('app_canvas_ready');
		expect(goatEventName('mobile_blocked', { viewport_width: 390 })).toBe('app_mobile_blocked');
		expect(goatEventName('first_stroke', { tool: 'brush', seconds_to_first_stroke: 3 })).toBe('app_first_stroke/brush');
		expect(goatEventName('layer_added', { layer_count: 4 })).toBe('app_layer_added');
		expect(goatEventName('artwork_exported', { format: 'png', strokes: 1, layers: 1, mode: 'drawing' })).toBe('app_artwork_exported/png');
		expect(goatEventName('project_saved', {})).toBe('app_project_saved');
	});

	it('visor de diorama: con qué se abrió y qué pasó con el sensor', () => {
		expect(goatEventName('viewer_opened', { scene: 'diorama-3d' })).toBe('app_viewer_opened/diorama-3d');
		expect(goatEventName('viewer_opened', { scene: 'editor' })).toBe('app_viewer_opened/editor');
		expect(goatEventName('viewer_motion', { status: 'denied' })).toBe('app_viewer_motion/denied');
		expect(goatEventName('viewer_opened', { scene: 'sent' })).toBe('app_viewer_opened/sent');
	});

	it('envío al móvil (v3.31.50): llegó, falló o no encontró a nadie, con su motivo y nada más', () => {
		expect(goatEventName('envio-ok', {})).toBe('app_envio-ok');
		expect(goatEventName('envio-fallo', { why: 'lost' })).toBe('app_envio-fallo/lost');
		expect(goatEventName('envio-timeout', { cause: 'nat' })).toBe('app_envio-timeout/nat');
	});

	it('la mesa (v3.32.0): abierta y por dónde, puesta, o por qué no', () => {
		expect(goatEventName('mesa-abierta', { way: 'apple' })).toBe('app_mesa-abierta/apple');
		expect(goatEventName('mesa-puesta', {})).toBe('app_mesa-puesta');
		expect(goatEventName('mesa-fallo', { why: 'camera' })).toBe('app_mesa-fallo/camera');
	});

	it('no envía el evento duplicado', () => {
		expect(goatEventName('mobile_gate_shown', { lang: 'es' })).toBeNull();
	});

	it('exception: solo gravedad y clase de error, nunca el mensaje', () => {
		expect(goatEventName('exception', exception('Uncaught TypeError: secreto.dior is undefined @ a.js:1')))
			.toBe('app_exception/error/TypeError');
		expect(goatEventName('exception', exception('no se pudo abrir Mi dibujo privado', true)))
			.toBe('app_exception/fatal/other');
		expect(errorType('MiNombre: algo')).toBe('other');
	});
});
