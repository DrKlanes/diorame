// Phone viewer spike (v3.31.6, ?tilt=1): the motion sensor. deviceorientation is the one API every phone browser has;
// iOS (and Chrome since 152) want DeviceOrientationEvent.requestPermission() called inside a tap, before any await.
// Out comes the eye: where the viewer is relative to the screen's normal, −1…1 per screen axis (y down).
import { createOneEuro } from './oneEuroFilter';
import { orientationMatrix, softClamp, tiltAngles, toScreenAxes, type Mat3 } from './tiltMath';

export type TiltStatus = 'idle' | 'asking' | 'granted' | 'denied' | 'nodata' | 'unsupported';

export type TiltConfig = {
	maxAngle: number;      // degrees of tilt that move the eye one unit, near the centre
	range: number;         // how far the eye may go, in units (1 = the amplitude asked for)
	minCutoff: number; beta: number;
	returnSeconds: number; // the centre follows the hand this slowly; 0 = never
	invertX: boolean; invertY: boolean;
	screenTurn: number;    // degrees added to the screen angle, to try the axes by hand
};

export type TiltReading = {
	status: TiltStatus;
	alpha: number | null; beta: number | null; gamma: number | null;
	rawX: number; rawY: number;    // degrees, screen axes, before the filter
	eyeX: number; eyeY: number;    // −1…1, filtered
	screenAngle: number;
	hz: number;
	recentres: number;     // times the pose went too far and the centre jumped to it
};

type PermissionApi = { requestPermission?: () => Promise<string> };
const NO_DATA_MS = 800;
const DEG = 180 / Math.PI;

/**
 * How far the picture is turned from the device's own «up», in degrees. window.orientation first: Safari on an iPad
 * held sideways reports screen.orientation.angle 0 with type landscape-primary while window.orientation says 90
 * (Moisés' iPad, v3.31.9: the axes were right only after turning them 90° by hand). Where both exist and work
 * (Chrome on Android) they agree.
 */
export function screenAngleFrom(legacy: unknown, angle: unknown): number {
	if (typeof legacy === 'number') return ((legacy % 360) + 360) % 360;
	return typeof angle === 'number' ? angle : 0;
}

function screenAngleNow(): number {
	return screenAngleFrom((window as Window & { orientation?: number }).orientation, window.screen?.orientation?.angle);
}

export function createTiltInput(config: TiltConfig) {
	const fx = createOneEuro(config.minCutoff, config.beta), fy = createOneEuro(config.minCutoff, config.beta);
	const reading: TiltReading = { status: 'idle', alpha: null, beta: null, gamma: null, rawX: 0, rawY: 0, eyeX: 0, eyeY: 0, screenAngle: 0, hz: 0, recentres: 0 };
	let ref: Mat3 | null = null;
	let centreX = 0, centreY = 0, lastT = 0, events = 0, hzSince = 0, listening = false;

	const recentre = () => { ref = null; centreX = centreY = 0; fx.reset(); fy.reset(); reading.eyeX = reading.eyeY = 0; };

	const onOrientation = (e: DeviceOrientationEvent) => {
		if (e.beta === null || e.gamma === null) return;
		const t = performance.now() / 1000;
		events++;
		if (t - hzSince >= 1) { reading.hz = events / (t - hzSince); events = 0; hzSince = t; }
		reading.status = 'granted';
		reading.alpha = e.alpha; reading.beta = e.beta; reading.gamma = e.gamma;
		const now = orientationMatrix(e.alpha ?? 0, e.beta, e.gamma);
		if (!ref) { ref = now; lastT = t; }
		let tilt = tiltAngles(ref, now);
		// Near half a turn from the centre pose the axis of the turn is undefined: take the pose of now as the new centre.
		if (tilt.angle > 2.4) { recentre(); reading.recentres++; ref = now; tilt = { x: 0, y: 0, angle: 0 }; }
		reading.screenAngle = screenAngleNow();
		const s = toScreenAxes(tilt.x, tilt.y, reading.screenAngle + config.screenTurn);
		let x = s.x * DEG, y = s.y * DEG;
		const dt = Math.max(0, t - lastT);
		lastT = t;
		if (config.returnSeconds > 0) {
			const kk = 1 - Math.exp(-dt / config.returnSeconds);
			centreX += (x - centreX) * kk; centreY += (y - centreY) * kk;
			x -= centreX; y -= centreY;
		}
		reading.rawX = x; reading.rawY = y;
		// The eye is on the side the normal leans away from. Screen y grows downwards.
		// Saturated along the tilt's own direction, not per axis: a box would stop one axis and let the other run on.
		const vx = -x / config.maxAngle * (config.invertX ? -1 : 1), vy = y / config.maxAngle * (config.invertY ? -1 : 1);
		const m = Math.hypot(vx, vy);
		const k = m > 1e-6 ? config.range * softClamp(m / config.range) / m : 1;
		reading.eyeX = fx.filter(vx * k, t); reading.eyeY = fy.filter(vy * k, t);
		api.onSample?.(t);
	};

	const listen = () => {
		if (listening) return;
		listening = true;
		window.addEventListener('deviceorientation', onOrientation);
		window.setTimeout(() => { if (reading.status === 'asking') reading.status = 'nodata'; }, NO_DATA_MS);
	};

	let asks = 0;
	const api = {
		reading,
		/** Live: the spike turns the axes by hand through `screenTurn`. */
		config,
		recentre,
		/** Called after every sensor event (the spike's recorder). */
		onSample: null as ((timeSeconds: number) => void) | null,
		/** Call from a tap handler, as its first statement. */
		request(): Promise<TiltStatus> {
			if (typeof DeviceOrientationEvent === 'undefined') { reading.status = 'unsupported'; return Promise.resolve(reading.status); }
			const api = DeviceOrientationEvent as unknown as PermissionApi;
			const asked: Promise<string> = typeof api.requestPermission === 'function' ? api.requestPermission() : Promise.resolve('granted');
			reading.status = 'asking';
			const mine = ++asks;
			return asked.then(answer => {
				// Stopped while the dialog was up: no listener is attached after the fact.
				if (mine !== asks) return reading.status;
				if (answer !== 'granted') { reading.status = 'denied'; return reading.status; }
				listen();
				return reading.status;
			}, () => { reading.status = 'denied'; return reading.status; });
		},
		stop() {
			asks++;
			window.removeEventListener('deviceorientation', onOrientation);
			listening = false;
			if (reading.status === 'granted' || reading.status === 'asking') reading.status = 'idle';
		},
	};
	return api;
}
