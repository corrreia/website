import { Vector3 } from "three";
/**
 * What the camera may not go through. In the model's axes: x to the right, y away from the viewer, z up.
 * The front of every building is open, so from there the way in is free, as long as it is not through a wall.
 */
interface Solid { x: number; y: number; w: number; d: number; top: number; turn: number; behind: boolean }
const solid = (x0: number, x1: number, y0: number, y1: number, top: number, turn = 0): Solid => ({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: (x1 - x0) / 2, d: (y1 - y0) / 2, top, turn, behind: false });
const HOUSE = solid(-8.45, 8.45, -4.15, 4.5, 9.9);
const SOLIDS = [HOUSE, solid(-14.8, -8.45, -3.6, 4.1, 3.6), solid(-25.2, -16, 2.2, 12.2, 9), solid(15, 21.8, -5.4, -1.3, 4), solid(-115, 41, 126.5, 133.5, 15, (16 * Math.PI) / 180)];
/** The walls and floors inside the house, by where they stand. */
const WALLS = [-8.2, 0, 8.2], FLOORS = [0, 3.16, 6.3], GAP = 0.3, SLOPE = 9;

const local = (s: Solid, x: number, y: number): [number, number] => { const c = Math.cos(s.turn), n = Math.sin(s.turn), a = x - s.x, b = y - s.y; return [a * c + b * n, -a * n + b * c]; };
const world = (s: Solid, a: number, b: number): [number, number] => { const c = Math.cos(s.turn), n = Math.sin(s.turn); return [s.x + a * c - b * n, s.y + a * n + b * c]; };

/** Moves an eye that would be in a wall to the nearest place that is not, without a jump on the way there. */
export function guard(eye: Vector3, at: Vector3) {
	for (const s of SOLIDS) {
		let [a, b] = local(s, eye.x, eye.y); const beside = Math.abs(a) - s.w, over = eye.z - s.top;
		const [ax, ay] = local(s, at.x, at.y);
		// Whoever looks into a house looks in from the front.
		if (b < -s.d || (Math.abs(ax) < s.w && Math.abs(ay) < s.d && at.z < s.top - 2)) s.behind = false; else if (over > 0 || (b > s.d && beside > 0)) s.behind = true;
		if (s.behind) { const out = Math.max(beside, Math.abs(b) - s.d); eye.z = Math.max(eye.z, s.top + GAP - SLOPE * Math.max(0, out - 0.05)); continue; }
		let free = Math.max(beside, over);
		if (s === HOUSE && free < 0) free = Math.min(...WALLS.map((x) => Math.abs(eye.x - x) - 0.13), ...FLOORS.map((z) => Math.abs(eye.z - z) - 0.18)) - 0.05;
		b = Math.min(b, -s.d - GAP + SLOPE * Math.max(0, free)); [eye.x, eye.y] = world(s, a, b);
	}
	eye.z = Math.max(eye.z, eye.y > -17 && Math.abs(eye.x) < 30 && eye.y < 14 ? 0.3 : -5.5);
	return eye;
}
/** Can you see it from there? */
export function sees(eye: Vector3, at: Vector3) {
	for (const s of SOLIDS) {
		const [ax, ay] = local(s, at.x, at.y); if (Math.abs(ax) < s.w + 0.4 && Math.abs(ay) < s.d + 0.4 && at.z < s.top + 0.4) continue;
		for (let i = 1; i < 40; i++) { const k = i / 40, [x, y] = local(s, at.x + (eye.x - at.x) * k, at.y + (eye.y - at.y) * k); if (Math.abs(x) < s.w && Math.abs(y) < s.d && at.z + (eye.z - at.z) * k < s.top) return false; }
	}
	return true;
}

/** Does the straight way from one place to the other go through anything solid? */
function through(a: Vector3, b: Vector3) {
	const cut = (at: number, from: number, to: number) => ((from - at) * (to - at) < 0 ? (at - from) / (to - from) : -1);
	const inside = (k: number) => { const y = a.y + (b.y - a.y) * k; return y > -4.2 && y < 4.4; };
	for (const x of WALLS) { const k = cut(x, a.x, b.x), z = a.z + (b.z - a.z) * k; if (k >= 0 && inside(k) && z > -0.2 && z < 6.5) return true; }
	for (const z of FLOORS) { const k = cut(z, a.z, b.z), x = a.x + (b.x - a.x) * k; if (k >= 0 && inside(k) && Math.abs(x) < 8.4) return true; }
	{ const k = cut(3.9, a.y, b.y), x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k; if (k >= 0 && Math.abs(x) < 8.4 && z > -0.2 && z < 6.5) return true; }
	for (const s of SOLIDS) {
		const [ax, ay] = local(s, a.x, a.y), [bx, by] = local(s, b.x, b.y), low = s === HOUSE ? 6.4 : -9; let near = 0, far = 1;
		for (const [from, to, min, max] of [[ax, bx, -s.w, s.w], [ay, by, -s.d, s.d], [a.z, b.z, low, s.top]] as const) {
			if (Math.abs(to - from) < 1e-9) { if (from <= min || from >= max) { near = 2; break; } continue; }
			const p = (min - from) / (to - from), q = (max - from) / (to - from); near = Math.max(near, Math.min(p, q)); far = Math.min(far, Math.max(p, q));
		}
		if (near < far) return true;
	}
	return false;
}
/** Takes the eye towards where it should be. If something is in the way it goes round: out by the front, or up and over. */
export function walk(eye: Vector3, want: Vector3, dt: number) {
	const reach = 1 - Math.exp(-12 * dt), next = eye.clone(), gap = eye.distanceTo(want);
	next.lerp(want, gap < 0.6 ? 1 : Math.max(reach, Math.min(1, 0.6 / gap)));
	if (!through(eye, want) && !through(eye, next)) return eye.copy(next);
	const pace = Math.max(0.25, (gap * 3 + 6) * dt), out = -4.9, high = 17, home = Math.abs(eye.x) < 8.4 && eye.y > -4.3 && eye.y < 4.4 && eye.z < 6.4, tries: Vector3[] = [];
	const flat = (y: number, z: number) => { const way = new Vector3(want.x, y, z).sub(eye), far = way.length(); return eye.clone().addScaledVector(way, far > 0 ? Math.min(1, Math.max(pace, far * reach) / far) : 0); };
	const up = new Vector3(eye.x, eye.y, Math.min(Math.max(eye.z, high), eye.z + pace));
	if (home) tries.push(new Vector3(eye.x, Math.max(out, eye.y - pace), eye.z));
	// Nothing on the island is taller than this, so from up here every way is free.
	else if (eye.y > out + 0.01) tries.push(eye.z < high - 0.01 ? up : flat(want.y > 4.4 ? want.y : Math.min(want.y, out), eye.z));
	else tries.push(flat(eye.y, want.z), new Vector3(eye.x, eye.y - pace, eye.z));
	tries.push(up);
	for (const one of tries) if (one.distanceTo(eye) > 1e-4 && !through(eye, one)) return eye.copy(one);
	return eye;
}
