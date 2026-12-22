/**
 * Diorame · analytics/events.ts
 * ---------------------------------------------------------------------------
 * Contrato tipado de eventos y tipado global de window.goatcounter.
 * ---------------------------------------------------------------------------
 */

declare global {
	interface Window {
		goatcounter?: {
			no_events?: boolean;
			path?: string;
			count?: (vars: { path: string; title: string; referrer: string; event: boolean }) => void;
		};
	}
}

/* ===========================================================================
 * 1 · CONTRATO DE EVENTOS
 * ---------------------------------------------------------------------------
 * Esta es LA fuente de verdad. Añadir un evento = añadir una línea aquí.
 * Los parámetros describen el evento dentro de la app; a GoatCounter solo llega
 * el nombre que decide eventNames.ts (`app_<evento>[/<parámetro>]`).
 * ======================================================================== */

export type DioramEventMap = {
	/**
	 * PASO 1 DEL EMBUDO: la app arrancó de verdad (canvas montado) en un
	 * dispositivo compatible. NO se emite en la pantalla de bloqueo de móvil.
	 */
	canvas_ready: Record<string, never>;

	/**
	 * Se mostró la pantalla de bloqueo de móvil. Mide demanda rechazada.
	 * `viewport_width` es imprescindible para leer el dato: el gate mide ANCHO
	 * de viewport (<768px), no dispositivo. Sin este número no se distingue un
	 * móvil real de un desktop con la ventana estrecha.
	 */
	mobile_blocked: { viewport_width: number };

	/**
	 * Embudo de la pantalla de bloqueo móvil (v3.26.0). `lang` = idioma resuelto de la app.
	 * gate_shown: se mostró (una vez por sesión; `mobile_blocked` sigue siendo el paso 1 del
	 * embudo general). link_shared: el usuario completó el panel nativo de compartir.
	 * link_copied: el enlace acabó en el portapapeles. video_opened / landing_opened: salidas.
	 */
	mobile_gate_shown: { lang: string };
	mobile_link_shared: { lang: string };
	mobile_link_copied: { lang: string };
	mobile_video_opened: { lang: string };
	mobile_landing_opened: { lang: string };

	/**
	 * Visor de diorama (v3.31.32). opened: se abrió, y con qué. `scene` es un enumerado de la app, nunca el
	 * nombre de un archivo: 'editor' (el dibujo en curso, botón «Diorama»), 'example' (la escena de ejemplo:
	 * ?ver=1, pantalla de móvil, bienvenida), 'shared' (un .dior compartido a la app instalada, v3.31.45), 'sent' (la
	 * página abierta desde el código de «Enviar al móvil», v3.31.49) o el nombre de
	 * una escena de constants/viewerScenes.ts (?ver=<nombre>).
	 * motion: cómo acabó pulsar «Activar movimiento», una vez por pulsación: `granted` (llegó la primera lectura
	 * del sensor), `denied`, `nodata` (permiso dado y el sensor no envía nada) o `unsupported`.
	 */
	viewer_opened: { scene: string };
	viewer_motion: { status: 'granted' | 'denied' | 'nodata' | 'unsupported' };
	/**
	 * «Enviar al móvil» (v3.31.50; hasta v3.31.49, `viewer_received`), en el dispositivo que recibe, uno por intento.
	 * Responde a dos preguntas: cuánto se falla sin un servidor TURN y si los relés públicos se han caído.
	 * ok: el dibujo llegó entero. timeout: no se encontró al que envía; `cause` = `nat` (los relés los presentaron y no
	 * pudieron conectarse: lo que arreglaría un TURN), `relays` (no respondió ningún relé) o `nobody` (ninguna de las dos:
	 * casi siempre, el panel del ordenador cerrado). fallo: `lost` (se cortó a medias), `damaged`, `newer` (envía un Diorame
	 * más nuevo), `noRoom` (enlace sin sala) o `unsupported` (navegador demasiado antiguo).
	 * Quien cierra la página antes de que acabe no manda ninguno: si nadie reintenta, son `viewer_opened/sent` menos la
	 * suma de los tres (cada «Reintentar» cuenta otro resultado sin otra apertura).
	 */
	'envio-ok': Record<string, never>;
	'envio-fallo': { why: 'lost' | 'damaged' | 'newer' | 'noRoom' | 'unsupported' };
	'envio-timeout': { cause: 'nat' | 'relays' | 'nobody' };
	/**
	 * «Ponerlo en la mesa» (v3.32.0), la realidad aumentada del visor. abierta: se abrió la cámara, y por qué camino (`apple`:
	 * iPhone y iPad; `android`). puesta: el dibujo llegó a estar sobre la mesa; solo Android lo sabe, en Apple la cámara es del
	 * sistema. fallo: `empty` (sin capas visibles), `making` (no se pudo preparar), `camera` (no se pudo abrir), `unavailable`
	 * (faltaba el trozo de la app) o `unsupported` (llegó con el código a un dispositivo sin realidad aumentada).
	 */
	'mesa-abierta': { way: 'apple' | 'android' };
	'mesa-puesta': Record<string, never>;
	'mesa-fallo': { why: 'empty' | 'making' | 'camera' | 'unavailable' | 'unsupported' };

	/** Primer trazo de la sesión. EVENTO CLAVE: mide activación real. */
	first_stroke: { tool: string; seconds_to_first_stroke: number };

	/** Hitos de profundidad de uso: 10, 50, 200 trazos. */
	stroke_milestone: { strokes: number; tool: string };

	/** El usuario descubrió el sistema de capas (el corazón del producto). */
	layer_added: { layer_count: number };

	/** El usuario descubrió que esto es 3D. */
	camera_preset_used: { preset: string };

	filter_applied: { filter: string };

	/**
	 * Se llevó algo a casa. EVENTO CLAVE: mide valor entregado.
	 * `mode`: el modo en que estaba la app al exportar (hoy no viaja a GoatCounter: solo `format`).
	 * `background`: solo en el PNG de DRAW; el resto de exports no lo llevan.
	 */
	artwork_exported: {
		format: string;
		strokes: number;
		layers: number;
		mode: 'drawing' | 'cinematic';
		background?: 'paper' | 'solid' | 'transparent';
	};

	/** Guardado de proyecto .dior completado CON ÉXITO. */
	project_saved: Record<string, never>;

	/** Carga de un .dior completada CON ÉXITO. Única señal de retorno real. */
	project_loaded: Record<string, never>;

	/** Cierre del modal de bienvenida, por cualquiera de sus tres salidas. */
	welcome_modal: { action: 'load_example' | 'restore_autosave' | 'dismissed' };

	/** Modal del tour de la interfaz (solo primera vez): se mostró / se pulsó play. */
	tour_video: { action: 'shown' | 'played' };

	/**
	 * Se mostró el tooltip contextual de descubrimiento de capas (primera
	 * sesión real, dibujando sin haber añadido capa). Cruzar con layer_added
	 * de la misma sesión para saber cuántos lo convierten.
	 */
	layers_tooltip_shown: { shapes_at_trigger: number; seconds_at_trigger: number };

	/**
	 * Cierre del tooltip de descubrimiento de capas. 'layer_added' es la
	 * conversión, 'timeout' es indiferencia, 'close_button' es rechazo activo.
	 */
	layers_tooltip_dismissed: { method: 'close_button' | 'click_outside' | 'timeout' | 'layer_added' };

	/**
	 * Error no controlado (v3.26.66). `description` ≤100 caracteres:
	 * mensaje + primer frame útil, sin rutas ni query strings. `fatal` solo true desde un
	 * ErrorBoundary (hoy no existe). Contexto: versión, modo (draw/cinema), herramienta, clase
	 * de dispositivo y PWA instalada. Nunca contenido del dibujo ni nada identificable.
	 */
	exception: {
		description: string;
		fatal: boolean;
		app_version: string;
		mode: string;
		tool: string;
		device_class: 'ipad' | 'tablet' | 'desktop' | 'mobile';
		standalone: 'yes' | 'no';
	};

	/** Resumen de la sesión, enviado una sola vez al salir. */
	session_depth: {
		strokes: number;
		layers: number;
		exported: boolean;
		seconds: number;
		/** Embudo colapsado en una sola dimensión. */
		reached: 'bounced' | 'drew' | 'exported';
	};
};

export type DioramEventName = keyof DioramEventMap;
