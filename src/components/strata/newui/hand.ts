// The dial of the gradient in numbers: where it is on the screen, where its ball goes for each ink, and what the ball and the rim
// say back. Along a line, the ball is the direction and the intensity. From a point, it is that point, and the intensity is the rim's.
import { useSyncExternalStore } from 'react';
import { LIGHT_REACH } from '../../../constants/palette';
import type { Ink } from './ink';
import { within, type Point } from './reach';
import { clamp, mix } from './springs';

/** From the edges of the screen: clear of the open palette, and with room all around for the Pencil. `keys`: its two switches, above. */
export const DIAL = { size: 152, right: 140, bottom: 140, keys: 50 };
/** How far its two switches go to each side. */
const KEYS_WIDE = 85;
/** Of what is painted, of the marks around it, and how far the ball is with no intensity. */
export const RIM = 56, MARKS = 65.5;
const NEAR = 12;
/** The ball does not leave the paint: it is seen at this much of where the hand is. */
const SEEN = LIGHT_REACH;

export const at = (deg: number, r: number): Point => ({ x: Math.cos(deg * Math.PI / 180) * r, y: Math.sin(deg * Math.PI / 180) * r });
export const degOf = ({ x, y }: Point) => Math.atan2(y, x) * 180 / Math.PI;

export const centre = (): Point => ({ x: window.innerWidth - DIAL.right - DIAL.size / 2, y: window.innerHeight - DIAL.bottom - DIAL.size / 2 });
/** The dial and its switches, for what is said over them. */
export const dialBox = () => { const { x, y } = centre(), r = DIAL.size / 2; return { left: x - KEYS_WIDE, right: x + KEYS_WIDE, top: y - r - DIAL.keys, bottom: y + r }; };
export function isByDial(x: number, y: number): boolean {
	const { left, right, top } = dialBox(), c = centre();
	return Math.hypot(x - c.x, y - c.y) < DIAL.size / 2 + 14 || (x > left - 14 && x < right + 14 && y > top - 14 && y < c.y);
}

/** Where the hand is for an ink, from the centre; it goes as far as RIM. */
export const handOf = (ink: Ink): Point => (ink.radial ? { x: ink.lightX / SEEN * RIM, y: ink.lightY / SEEN * RIM } : at(ink.angle, mix(NEAR, RIM, ink.intensity)));
/** The hand that has its ball under a point of the screen. */
export const handAt = (x: number, y: number): Point => { const c = centre(); return { x: (x - c.x) / SEEN, y: (y - c.y) / SEEN }; };
export const intensityAt = (distance: number) => Math.round(clamp((distance - NEAR) / (RIM - NEAR), 0, 1) * 20) / 20;
/** The light for a hand, by steps of a px or so; very near the centre, the centre. */
export function lightAt(hand: Point): Point {
	const { x, y } = within(hand, RIM), step = (v: number) => Math.trunc(v / RIM * SEEN * 50) / 50 || 0;
	return Math.hypot(x, y) < 7 ? { x: 0, y: 0 } : { x: step(x), y: step(y) };
}

/** The rim as a knob: from below on the left, all the way round to below on the right. A mark of the dial is a step of 5 %. */
const FROM = 120, TURN = 300;
export const ringOf = (intensity: number) => FROM + TURN * intensity;
/** `before`: while it is turned, what it was; it does not go from one end to the other through the gap. */
export function intensityOn(deg: number, before?: number): number {
	const along = ((deg - FROM) % 360 + 360) % 360, to = along <= TURN ? Math.round(along / TURN * 20) / 20 : along > (TURN + 360) / 2 ? 0 : 1;
	return before !== undefined && Math.abs(to - before) > .5 ? before : to;
}

/** Whether it is out: asked for from the palette (Palette.tsx), and by the help, which tells what is in it. */
let isOut = false;
const hearing = new Set<() => void>();
export const isDialOut = () => isOut;
export function showDial(on: boolean) { if (on !== isOut) { isOut = on; hearing.forEach(hear => hear()); } }
const onDial = (hear: () => void) => { hearing.add(hear); return () => { hearing.delete(hear); }; };
export const useDialOut = () => useSyncExternalStore(onDial, isDialOut);

let ball: HTMLElement | null = null, isHeld = false;
export const setBall = (el: HTMLElement | null) => { ball = el; };
/** Follows the hand without steps, though what it says goes by its own. Outside React. */
export function showHand(hand: Point) {
	const { x, y } = within(hand, RIM);
	if (ball) ball.style.transform = `translate(${(x * SEEN).toFixed(2)}px,${(y * SEEN).toFixed(2)}px)`;
}
export const holdHand = (on: boolean) => { isHeld = on; };
/** Where the ink says, if nobody is moving it. */
export const restHand = (ink: Ink) => { if (!isHeld) showHand(handOf(ink)); };
