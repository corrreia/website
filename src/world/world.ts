import { AdditiveBlending, AgXToneMapping, Box3, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler, HalfFloatType, Matrix4, Mesh, PerspectiveCamera, Points, Quaternion, Ray, Raycaster, Scene, ShaderMaterial, SRGBColorSpace, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget } from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import type { Live } from "../lib/live";
import { accent, desk, media, music, paintDesk, paintHl, paintPhone, paintScope, paintSide, paintTv, paintVfd, Panel, reel, themes } from "./screens";
import { dome, LEVEL, Sea } from "./sea";
import { guard, sees, walk as stroll } from "./walls";
import { cloud } from "./cloud";
import { Sky, weather, type Weather } from "./weather";
import { LAMPS, Model, spot, type Lamp, type Uniforms } from "./town";

/** Where to stand. In metres: x to the right, y away from the viewer, z up. `turn` is to the right of the front. */
/** `walk` is how far to the left and to the right you may drag it, `rise` how far down and up. */
export interface View { at: [number, number, number]; high: number; wide: number; turn: number; tilt: number; walk?: [number, number]; rise?: [number, number] }
/** Inside, you can drag from one end of the house to the other. */
const INSIDE = { walk: [-7.4, 7.4] as [number, number], rise: [0.7, 5.7] as [number, number] };
export const VIEWS: Record<string, View> = {
	all: { at: [-1.5, 3.2, 3.5], high: 42.5, wide: 77, turn: 11.5, tilt: 5, walk: [-46, 44], rise: [0, 24] },
	small: { at: [-3, 0, 3], high: 30, wide: 27, turn: 14, tilt: 8, walk: [-52, 50], rise: [0, 16] },
	opendata: { at: [-46, 60, 5], high: 44, wide: 66, turn: 6, tilt: 4 },
	celeiro: { at: [-20.6, 2, 2.5], high: 8.4, wide: 11, turn: 14, tilt: 9 },
	backup: { at: [12.5, 3, 15], high: 19, wide: 21, turn: 14, tilt: 1 },
	office: { at: [-4.1, 2.2, 4.6], high: 3.4, wide: 7.6, turn: 5, tilt: 5, ...INSIDE },
	workshop: { at: [4.1, 2.2, 4.6], high: 3.4, wide: 7.6, turn: 5, tilt: 5, ...INSIDE },
	kitchen: { at: [-4.1, 2.2, 1.5], high: 3.3, wide: 7.6, turn: 5, tilt: 5, ...INSIDE },
	living: { at: [4.1, 2.2, 1.5], high: 3.3, wide: 7.6, turn: 5, tilt: 5, ...INSIDE },
	house: { at: [-3, 0, 3.6], high: 12.6, wide: 22, turn: 9, tilt: 7, walk: [-13, 12] },
	rack: { at: [2.15, 3, 4.42], high: 2.6, wide: 3.7, turn: 10, tilt: 6, ...INSIDE },
	omarchy: { at: [-3.98, 3.3, 4.42], high: 1.1, wide: 1.9, turn: 6, tilt: 8 },
	speaker: { at: [-3.9, 3.4, 4.45], high: 0.62, wide: 0.86, turn: 3, tilt: 3, ...INSIDE },
	csrs: { at: [-3.88, 3.4, 4.45], high: 0.66, wide: 0.92, turn: -4, tilt: 4, ...INSIDE },
	gadgets: { at: [-2.88, 3.35, 4.14], high: 0.27, wide: 0.36, turn: -9, tilt: 12, ...INSIDE },
	media: { at: [2.4, 2.4, 1.3], high: 2.3, wide: 3.5, turn: 5, tilt: 5, ...INSIDE },
	crm: { at: [18.4, -3, 1.9], high: 5.2, wide: 7.6, turn: -9, tilt: 7 },
};
/** The things worth walking up to, where the size of the thing is not enough to know from where. */
const CLOSE: Record<string, Partial<Omit<View, "at">>> = {
	starship: { high: 135, turn: -16, tilt: 3 }, caravel: { high: 21, wide: 30, turn: 14, tilt: 12 }, tesla: { high: 3.4, wide: 6.6, turn: 26, tilt: 11 }, mask: { high: 3, turn: 8, tilt: 3 }, dish: { high: 2.6, turn: 38, tilt: 6 },
	ski: { high: 3, turn: -42, tilt: 5 }, printer: { high: 1.15, turn: -8, tilt: 10 }, tower: { high: 0.85, turn: 22, tilt: 12 }, earphones: { high: 0.24, wide: 0.34, turn: -6, tilt: 32 }, omarchy: { high: 0.8, wide: 1.2, turn: 5, tilt: 4 }, diploma: { high: 0.7, turn: 6, tilt: 2 }, orrery: { high: 0.9, turn: -12, tilt: 4 }, chair: { high: 1.9, turn: 14, tilt: 8 }, meo: { high: 3, turn: 12, tilt: 6 }, surf: { high: 4, turn: 14, tilt: 6 },
};
/** How far along the road the camera goes with a car, in metres from the house. */
const ROAD = 26;
/** Nothing points at these. Whoever clicks finds out. */
const SECRET = new Set(["tesla", "starship", "caravel", "mask", "dish", "ski", "surf", "chair"]);
export type Room = "office" | "workshop" | "kitchen" | "living" | "garage" | "street" | "barn";
export const ROOMS: { id: Room; name: string }[] = [
	{ id: "office", name: "Office" }, { id: "workshop", name: "Homelab" }, { id: "kitchen", name: "Kitchen" }, { id: "living", name: "Living room" }, { id: "garage", name: "Garage" }, { id: "street", name: "Outside" }, { id: "barn", name: "Barn" },
];
export const SHADES = ["#ffb765", "#ffe9cf", "#5aa9ff", "#a06bff", "#ff4f7b", "#3ddc97"];
/** The rooms you can walk into by clicking anywhere in them. */
const INTO: [Room, string, Box3][] = ([["office", "Office", [-8.2, -4, 3.2, 0, 4.4, 6.3]], ["workshop", "Homelab", [0, -4, 3.2, 8.2, 4.4, 6.3]], ["kitchen", "Kitchen", [-8.2, -4, 0, 0, 4.4, 3.1]], ["living", "Living room", [0, -4, 0, 8.2, 4.4, 3.1]]] as const).map(([id, name, b]) => [id, name, new Box3(new Vector3(b[0], b[1], b[2]), new Vector3(b[3], b[4], b[5]))]);
const POWER: Record<Room, number> = { office: 3.4, workshop: 3.4, kitchen: 3.4, living: 3.2, garage: 1.5, street: 1.9, barn: 2.2 };

export interface Found { id: string; label: string; part: number; secret: boolean }
interface Zone extends Found { node?: string; box: Box3 }

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const toward = (a: number, b: number, rate: number, dt: number) => mix(a, b, 1 - Math.exp(-rate * dt));
const ease = (k: number) => { const t = Math.min(1, Math.max(0, k)); return t * t * (3 - 2 * t); };

export class World {
	readonly camera = new PerspectiveCamera(26, 1, 0.1, 4000);
	readonly rooms: Record<Room, { on: boolean; shade: number; is: Color }>;
	/** 0 is noon, 0.5 the sunset, 1 the night. */
	time = 0;
	calm = false;
	garage = false;
	party = false;
	say: (id: string, text: string) => void = () => {};
	changed: () => void = () => {};
	private clock = 0;
	private readonly scene = new Scene();
	private readonly composer: EffectComposer | null = null;
	private readonly bloom: UnrealBloomPass | null = null;
	private readonly sea: Sea;
	private readonly sky: Sky;
	private readonly panels = new Map<string, Panel>();
	private readonly moving: ((t: number, dt: number) => void)[] = [];
	private readonly zones: Zone[] = [];
	private readonly acts = new Map<string, (part: number) => void>();
	private readonly ray = new Raycaster();
	private size = { w: 1, h: 1 };
	private pose = { x: 0, y: 0, z: 0, high: 40, turn: 16, tilt: 12, sx: 0, sy: 0 };
	private settled = false;
	private data: Live = {};
	private swell = 1.5; private surf = 0; private snow = 0;
	private readonly flakes: Points<BufferGeometry, ShaderMaterial>;
	private readonly sparks: Points<BufferGeometry, ShaderMaterial>;
	private readonly smoke: Points<BufferGeometry, ShaderMaterial>;

	static async open(canvas: HTMLCanvasElement, light: boolean, progress: (done: number) => void) {
		const u: Uniforms = { uTime3: { value: new Vector3(1, 0, 0) }, uSun: { value: new Vector3(0, 1, 0) }, uClock: { value: 0 }, uSky: { value: new Vector4() }, uLamps: { value: LAMPS.map(() => new Color(0)) }, uRange: { value: new Array(11).fill(1) }, uClip: { value: -1e4 }, uTint: { value: new Color(1, 1, 1) } };
		return new World(canvas, light, u, await Model.load(u, light, progress));
	}
	private constructor(canvas: HTMLCanvasElement, private readonly light: boolean, private readonly u: Uniforms, private readonly model: Model) {
		const r = this.renderer = new WebGLRenderer({ canvas, antialias: light, powerPreference: "high-performance" });
		r.outputColorSpace = SRGBColorSpace; r.toneMapping = AgXToneMapping; r.autoClear = true;
		this.rooms = Object.fromEntries(ROOMS.map(({ id }) => [id, { on: false, shade: 0, is: new Color(0) }])) as World["rooms"];
		this.sea = new Sea(u, !light); this.scene.add(dome(u), this.sea.mesh, model.root, cloud(u, new Vector3(-88, 114, -900), 118));
		if (light) for (const mesh of model.nodes.get("letters")?.children ?? []) mesh.visible = false;
		if (!light) {
			this.composer = new EffectComposer(r, new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 4 }));
			this.bloom = new UnrealBloomPass(new Vector2(1, 1), 0.1, 0.25, 1);
			this.composer.addPass(new RenderPass(this.scene, this.camera)); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass());
		}
		this.sky = new Sky(this.scene, u, light ? 1400 : 4200);
		this.screens(); this.flakes = this.dust(2600, 0.16, 0xffffff); this.sparks = this.dust(420, 0.5, 0x6fb7ff); this.smoke = this.dust(700, 26, 0xf4f1ee);
		this.town(); this.caravel(); this.starship(); this.garageAndBall(); this.barn(); this.drawers(); this.house();
	}
	private readonly renderer: WebGLRenderer;

	// ---------------------------------------------------------------- what is where
	private zone(id: string, label: string, box: number[], node?: string, part = 0) { this.zones.push({ id, label, part, secret: SECRET.has(id), ...(node ? { node } : {}), box: new Box3(new Vector3(box[0], box[1], box[2]), new Vector3(box[3], box[4], box[5])) }); }
	private dust(n: number, size: number, color: number) {
		const g = new BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random(); g.setAttribute("position", new BufferAttribute(p, 3));
		const m = new ShaderMaterial({
			uniforms: { uT: { value: 0 }, uMode: { value: n > 1000 ? 0 : n > 500 ? 2 : 1 }, uParty: { value: 0 }, uFade: { value: 0 }, uFrom: { value: new Vector3() }, uSize: { value: size }, uH: { value: 1 }, uC: { value: new Color(color) }, uTime3: this.u.uTime3! }, transparent: true, depthWrite: false, ...(n > 500 ? {} : { blending: AdditiveBlending }),
			vertexShader: `uniform float uT, uMode, uSize, uH; uniform vec3 uFrom; varying float vA, vC; void main() { vec3 p = position; vA = 1.; vC = position.x; float big = 1.;
				if (uMode < .5) { p = vec3((p.x - .5) * 90., mod(p.y * 34. - uT * (2.2 + p.z * 1.6), 34.) - 8., (p.z - .5) * 70.); p.x += sin(uT * .8 + position.y * 40.) * 1.2; }
				else if (uMode > 1.5) { float a = p.x * 6.283, k = 1. - exp(-uT * (.25 + p.y * .5)), r = k * (12. + p.z * 62.); p = uFrom + vec3(cos(a) * r, k * (3. + position.y * 20.) * (1. - position.z * .5), sin(a) * r * .6); vA = .5; big = .35 + k; }
				else { float a = p.x * 6.283, e = p.y * 2. - .4, v = 5. + p.z * 14.; p = uFrom + vec3(cos(a) * cos(e), sin(e), sin(a) * cos(e)) * v * uT * .75 - vec3(0., 6. * uT * uT, 0.); vA = max(0., 1. - uT * .62); }
				vec4 q = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * q; gl_PointSize = clamp(uSize * big * uH / -q.z * 2.2, 1.5, 260.); }`,
			fragmentShader: `uniform float uFade, uParty, uMode; uniform vec3 uC, uTime3; varying float vA, vC; void main() { float d = length(gl_PointCoord - .5); vec3 c = mix(uC, .5 + .5 * cos(6.283 * (floor(vC * 7.) / 7. + vec3(0., .33, .67))), uParty); if (uParty > .5) d = max(abs(gl_PointCoord.x - .5) * 1.7, abs(gl_PointCoord.y - .5)) * .9; gl_FragColor = vec4(c * (uTime3.x + mix(vec3(1.05, .74, .60), vec3(.9), uParty) * uTime3.y + mix(.35, .8, uParty) * uTime3.z), smoothstep(.5, mix(.1, .42, uParty), d) * uFade * vA); if (uMode > 1.5) gl_FragColor.rgb *= (.62 + .5 * (1. - gl_PointCoord.y)) * (.82 + .3 * vC);
				#include <colorspace_fragment>
			}`,
		});
		const points = new Points(g, m); points.frustumCulled = false; points.visible = false; points.renderOrder = 5; this.scene.add(points); return points;
	}

	private screens() {
		const rooms = () => ROOMS.map(({ id, name }) => ({ name, on: this.rooms[id].on, color: SHADES[this.rooms[id].shade]! }));
		const paint: Record<string, [number, number, ConstructorParameters<typeof Panel>[5]]> = {
			desk: [this.light ? 1024 : 1600, 0.12, paintDesk], side: [460, 0.5, paintSide], hl: [800, 0.25, paintHl], vfd: [960, 0.25, paintVfd], tv: [1100, 0.05, paintTv], scope: [256, 0.05, paintScope], phone: [360, 0.5, paintPhone(rooms)],
		};
		for (const s of this.model.town.screens) {
			const known = paint[s.name]; if (!known) continue;
			const panel = new Panel(s.name, s.w, s.h, known[0], known[1], known[2], this.u); this.panels.set(s.name, panel);
			new Matrix4().set(...(s.m.flat() as Parameters<Matrix4["set"]>)).decompose(panel.mesh.position, panel.mesh.quaternion, panel.mesh.scale);
			// Screens face the viewer; a plane faces up its own z.
			panel.mesh.quaternion.multiply(new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0))); this.model.root.add(panel.mesh);
		}
	}

	private town() {
		for (let i = 0; i < 3; i++) { const r = this.model.node(`rotor${i}`); r.rotation.y = i * 1.3; this.moving.push((_, dt) => { r.rotation.y += dt * (0.25 + (this.data.share ?? 0.5) * 1.25) * (1 - i * 0.07); }); this.zone("opendata", "open-data.pt", [-8, -1, -8, 8, 1, 8], `rotor${i}`); }
		let hurry = 0; this.acts.set("tesla", () => { hurry = 4; });
		[[-6, 1, 5.4], [13, -1, 6.6]].forEach(([from, way, pace], i) => {
			const car = this.model.node(`car${i}`); let x = from as number;
			// They roll: as far round as the road has gone by under them.
			const wheels = [0, 1, 2, 3].map((k) => this.model.node(`car${i}w${k}`)), radius = i ? 0.335 : 0.36; for (const w of wheels) car.attach(w.parent!);
			this.moving.push((_, dt) => { const gone = (pace as number) * (1 + Math.min(1, hurry) * 3.5) * dt; x += (way as number) * gone; for (const w of wheels) w.rotation.y = (w.rotation.y + gone / radius) % (2 * Math.PI); if (Math.abs(x) > 118) x = -118 * (way as number); car.position.x = (x - (from as number)) * (way as number); });
			this.zone("tesla", "", [-2.4, -1, 0, 2.4, 1, 1.6], `car${i}`);
		});
		this.moving.push((_, dt) => { hurry = Math.max(0, hurry - dt); });
		const cloud = this.model.node("cloud"), crates = [0, 1, 2, 3].map((i) => this.model.node(`crate${i}`)); let since = -8;
		this.zone("backup", "Backups to R2", [-3.6, -1.8, -3, 3.6, 1.8, 2.2], "cloud");
		this.acts.set("backup", () => { since = 0; this.say("backup", "Uploading"); });
		this.moving.push((t, dt) => {
			const was = since; since += dt; if (was < 4.3 && since >= 4.3) this.say("backup", "Backed up"); if (since > 13) since = 0; cloud.position.z = Math.sin(t * 0.6) * 0.22; cloud.rotation.y = Math.sin(t * 0.4) * 0.015;
			crates.forEach((c, i) => { const k = (since - i * 0.5) / 2.8; c.visible = k > 0 && k < 1; if (!c.visible) return; const e = ease(k); c.position.set(e * 12.4, e * 1.4, Math.sin(k * Math.PI) * 4 + 8.4 * e); c.rotation.set(k * 2, k * 3 + i, k * 4); c.scale.setScalar(Math.min(1, k * 7, (1 - k) * 9)); });
		});
		this.zone("meo", "Engineering at MEO", [-6.5, -10, 0, -4.7, -9.3, 1.8]);
		this.zone("surf", "", [-15.5, -2.4, 0, -14.7, -0.4, 2.4]); this.acts.set("surf", () => { this.surf = 16; });
	}

	/** She has a time to leave, and the King and Queen on board. It goes round the name, for ever. */
	private caravel() {
		const ship = this.model.node("caravel"), tilt = (16 * Math.PI) / 180, c = Math.cos(tilt), s = Math.sin(tilt); let turn = -0.5; ship.rotation.order = "ZYX";
		this.zone("caravel", "", [-11, -3, 0, 13, 3, 14], "caravel"); this.acts.set("caravel", () => this.carnival());
		this.moving.push((t, dt) => {
			turn += (dt * Math.PI * 2) / 230; const u = 90 * Math.cos(turn), v = 34 * Math.sin(turn), du = -90 * Math.sin(turn), dv = 34 * Math.cos(turn);
			ship.position.set(u * c - v * s, 26 + u * s + v * c, Math.sin(t * 0.7) * 0.22 * this.swell - 0.1); ship.rotation.set(Math.sin(t * 0.55) * 0.035 * this.swell, Math.sin(t * 0.8 + 1) * 0.02 * this.swell, Math.atan2(dv, du) + tilt);
		});
		const vane = this.model.node("vane"); this.zone("ski", "", [-1, -0.2, -0.2, 1, 0.2, 1.2], "vane"); this.moving.push((t) => { vane.rotation.z = 0.35 * Math.sin(t * 0.31) + 0.12 * Math.sin(t * 1.3) + (this.snow > 0 ? t * 2 : 0); });
		this.zone("mask", "", [-12, 3, 1, -11, 3.7, 3.2]); this.acts.set("mask", () => this.carnival());
		this.zone("dish", "", [8.1, 2.3, 5.4, 8.9, 3.1, 6.6]); this.acts.set("dish", () => {});
	}
	private confetti = 0;
	private carnival() { this.confetti = 16; this.snow = 0; for (const { id } of ROOMS) this.rooms[id].on = true; this.party = true; music.on = 16; this.refresh(); }

	/**
	 * A whole flight in a minute, the way Flight 16 went: up, and the tower catches both halves. The arms wait wide open, close under
	 * the fins high up the tower, and carry the booster down to the mount. Then they go back up for the ship, and put it on top.
	 */
	private starship() {
		const booster = this.model.node("booster"), ship = this.model.node("ship"), arms = this.model.node("arms"), sides = [this.model.node("arm0"), this.model.node("arm1")]; let t = -1;
		// How far the arms ride from where they hold the ship: to catch the booster, to set it down, and to catch the ship.
		const CATCH = 2.3, DOWN = -26.85, AGAIN = 4.7, between = (from: number, to: number) => ease((t - from) / (to - from));
		const hold = () => {
			const lift = t < 0 ? 0 : CATCH * between(4, 9) + (DOWN - CATCH) * between(28.4, 33) + (AGAIN - DOWN) * between(34.2, 39) - AGAIN * between(49, 51.5);
			const wide = t < 0 ? 0 : between(0.2, 1.8) - between(25.3, 26.9) + between(33.2, 34.6) - between(46.3, 47.9);
			arms.position.z = lift; sides.forEach((side, i) => { side.position.z = lift; side.rotation.z = (i ? -1 : 1) * 0.46 * wide; }); return lift;
		};
		const flame = (r: number, long: number) => {
			const g = new CylinderGeometry(r, r * 0.25, long, 28, 24, true); g.rotateX(Math.PI / 2); g.translate(0, 0, -long / 2);
			const m = new Mesh(g, new ShaderMaterial({ uniforms: { uPower: { value: 0 }, uT: this.u.uClock!, uL: { value: long } }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
				vertexShader: `uniform float uL, uPower, uT; varying float vK; varying vec3 vN, vV; void main() { vK = -position.z / uL; vec3 p = position; p.z *= .35 + .65 * uPower; p.xy *= 1. + .5 * vK + .12 * sin(vK * 34. - uT * 40.); vec4 q = modelViewMatrix * vec4(p, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-q.xyz); gl_Position = projectionMatrix * q; }`,
				fragmentShader: `uniform float uPower; varying float vK; varying vec3 vN, vV; void main() { float f = pow(abs(dot(normalize(vN), vV)), 1.6); vec3 c = mix(vec3(6., 3.6, 1.9), vec3(3.2, .85, .2), smoothstep(0., .7, vK)); gl_FragColor = vec4(c * f * uPower * pow(max(0., 1. - vK), 1.3), 1.); }` }));
			m.frustumCulled = false; m.renderOrder = 4; m.visible = false; return m;
		};
		const main = flame(2.5, 52), small = flame(2.1, 34); booster.add(main); ship.add(small);
		this.zone("starship", "", [-7, -7, -14, 7, 7, 78], "booster"); this.acts.set("starship", () => { if (t < 0) t = 0; });
		this.flight = (at) => (at === undefined ? t : (t = at));
		const smoke = this.smoke, pad = this.model.town.where.booster!, foot = spot(pad[0]![3]!, pad[1]![3]!, pad[2]![3]! - 10);
		this.moving.push((_, dt) => {
			if (t < 0) { this.follow = this.climb = 0; return; } t += dt; const lift = hold();
			const up = Math.max(0, t - 2), rise = 0.5 * 5.2 * up * up, back = Math.min(1, Math.max(0, (t - 15) / 12)), home = Math.min(1, Math.max(0, (t - 36) / 12));
			const fall = (k: number) => 420 * Math.pow(1 - k, 2.1), power = (k: number) => (k > 0.36 && k < 1 ? Math.min(1, (k - 0.36) * 7) * Math.min(1, (1 - k) * 26) : 0), drift = (k: number) => Math.pow(1 - k, 2.4);
			const b = t < 15 ? Math.min(rise, 460) : t < 33.1 ? fall(back) + (t < 27 ? CATCH : lift) - DOWN : 0, s = t < 36 ? (t < 15 ? Math.min(rise, 460) : 900) : fall(home) + (t < 48 ? AGAIN : lift);
			booster.position.set(t < 15 ? 0 : -60 * drift(back), 0, b); booster.rotation.y = t < 15 ? 0 : -0.35 * drift(back); ship.position.set(t < 15 ? 0 : -56 * drift(home), 0, s); ship.rotation.y = t < 36 ? 0 : -0.3 * drift(home);
			const p = t < 15 ? Math.min(1, t / 1.3) : power(back); main.visible = p > 0; main.material.uniforms.uPower!.value = p * (0.92 + 0.08 * Math.sin(t * 60)); small.visible = t > 36 && power(home) > 0; small.material.uniforms.uPower!.value = power(home);
			const m = smoke.material.uniforms, puff = t < 15 ? t : t < 36 ? t - 24.8 : 99; smoke.visible = puff > 0 && puff < 12; m.uT!.value = puff; m.uFade!.value = Math.max(0, Math.min(1, puff * 1.5) * (1 - puff / 12)) * (t < 15 ? 0.75 : 0.3); (m.uFrom!.value as Vector3).copy(foot);
			const h = t < 15 ? rise : t < 33.1 ? b : t < 36 ? 0 : s; this.follow = Math.min(13, (Math.atan(h / 700) * 180) / Math.PI * 0.85); this.climb = Math.min(52, (Math.atan(Math.max(0, h - 12) / 320) * 180) / Math.PI); if (t > 52) { t = -1; hold(); booster.position.set(0, 0, 0); ship.position.set(0, 0, 0); booster.rotation.y = ship.rotation.y = 0; }
		});
	}
	/** For trying it out: how far into the flight it is. */
	flight: (seconds?: number) => number = () => -1;
	private follow = 0; private lift = 0;

	private garageAndBall() {
		const slats = [0, 1, 2, 3, 4, 5].map((i) => this.model.node(`slat${i}`)), gate = this.model.node("gate"), ball = this.model.node("ball"); let is = 0, run = -1;
		this.zone("garage", "Garage door", [-14.6, -3.4, 0, -8.4, -2.9, 3.4]); this.zone("garage", "The gate", [-14, -10.7, 0, -8.8, -10.2, 1.2]);
		this.acts.set("garage", () => { this.garage = !this.garage; if (this.garage && run < 0) run = 0; this.changed(); });
		this.moving.push((_, dt) => {
			is = toward(is, this.garage ? 1 : 0, 2.2, dt);
			slats.forEach((s, i) => { const z = i * 0.415 + is * 2.5, over = Math.max(0, z - 2.08); s.position.set(0, over, Math.min(z, 2.08) - i * 0.415); s.rotation.x = -Math.min(1, over * 2.6) * Math.PI / 2; });
			gate.position.x = -5.15 * is;
			// Somebody left a ball in there, and it has been waiting.
			if (run < 0) { ball.position.set(0, 0, 0); return; }
			if (is < 0.8 && run === 0) return;
			const old = run; run += dt; const k = run, y = -k * 11.5, fly = Math.max(0, k - 0.8), z = k < 0.8 ? -0.03 : fly * 11 - 7.6 * fly * fly;
			ball.rotation.x = -y / -0.85; ball.position.set(0, y, Math.max(z, -8.4)); ball.visible = true;
			const wet = 2.03; if (old < wet && k >= wet) { this.sparks.visible = true; const m = this.sparks.material.uniforms; m.uT!.value = 0; m.uFade!.value = 1; (m.uFrom!.value as Vector3).copy(spot(-11.5, -0.6 + y, LEVEL + 0.4)); (this.sea.mesh.material.uniforms.uSplash!.value as { set: (...n: number[]) => void }).set(-11.5, -0.6 + y, 0, 0); this.say("house", "What a save!"); }
			if (k > wet) { ball.visible = false; }
			if (k > 9 && !this.garage) { ball.visible = true; run = -1; }
		});
		this.moving.push((_, dt) => { const m = this.sparks.material.uniforms; if (this.sparks.visible && (m.uT!.value += dt) > 1.7) this.sparks.visible = false; const s = this.sea.mesh.material.uniforms.uSplash!.value as { z: number }; if (s.z >= 0 && (s.z += dt) > 5) s.z = -1; });
	}

	private barn() {
		const nodes = [0, 1, 2, 3].map((i) => ({ g: this.model.node(`node${i}`), back: 0, lean: 0 })), object = this.model.node("object"), home = [-23.9, -21.7, -19.5, -17.3]; let leader = 1, x = home[1]!;
		nodes.forEach((_, i) => this.zone("celeiro", `Kill node ${i + 1}`, [-0.6, -0.6, 0, 0.6, 0.6, 2.1], `node${i}`, i + 1)); this.zone("celeiro", "celeiro", [-24.4, 2.9, 0, -16.8, 11.4, 6.6]);
		const kill = (i: number) => {
			if (nodes.filter((n) => n.back <= 0).length < 2 || nodes[i]!.back > 0) return; nodes[i]!.back = 6; if (i === leader) leader = nodes.findIndex((n) => n.back <= 0);
			this.say("celeiro", `Node ${i + 1} is down. Node ${leader + 1} has the object.`);
		};
		this.acts.set("celeiro", (part) => kill(part ? part - 1 : leader));
		this.moving.push((t, dt) => {
			nodes.forEach((n, i) => {
				if (n.back > 0 && (n.back -= dt) <= 0) this.say("celeiro", `Node ${i + 1} is back. Nothing was lost.`);
				const down = n.back > 0; n.lean = toward(n.lean, down ? 1 : 0, down ? 6 : 4, dt); const a = n.lean * 1.5; n.g.rotation.x = a; n.g.position.set(0, -0.5 + 0.5 * Math.cos(a), 0.5 * Math.sin(a));
			});
			const gap = Math.abs(home[leader]! - x); x = toward(x, home[leader]!, 5, dt); object.position.set(x + 21.7, 0, Math.min(1.5, gap * 0.7) + Math.sin(t * 2) * 0.07);
		});
	}

	private drawers() {
		const all = Array.from({ length: 24 }, (_, i) => ({ g: this.model.node(`drawer${i}`), want: 0 }));
		all.forEach((_, i) => this.zone("crm", "the-crm", [-0.42, -0.1, 0, 0.42, 0.1, 0.66], `drawer${i}`, i + 1));
		this.acts.set("crm", (part) => { const n = part ? part - 1 : Math.floor(Math.random() * all.length), was = all[n]!.want; for (const d of all) d.want = 0; all[n]!.want = was ? 0 : 1; this.say("crm", was ? "Closed" : `Customer ${((n + 1) * 24_391).toLocaleString("en")}: their own database, nobody else’s`); });
		this.moving.push((_, dt) => { for (const d of all) d.g.position.y = toward(d.g.position.y, -0.52 * d.want, 7, dt); });
	}

	private house() {
		const z = 3.32; this.zone("house", "Pick up the phone", [-3.13, 2.95, z + 0.74, -2.97, 3.1, z + 0.96]);
		this.zone("omarchy", "Omarchy", [-4.38, 3.36, z + 0.88, -3.64, 3.5, z + 1.36]); this.zone("csrs", "csrs", [-3.52, 3.2, z + 0.84, -3.14, 3.4, z + 1.5]); this.zone("gadgets", "Small inventions", [-2.99, 3.33, z + 0.75, -2.73, 3.45, z + 0.87]); this.zone("tower", "The computer", [-5.04, 3.18, z + 0.75, -4.8, 3.66, z + 1.24]); this.acts.set("tower", () => {});
		this.zone("earphones", "Earphones, going wireless", [-2.87, 3.06, z + 0.755, -2.62, 3.2, z + 0.79]); this.zone("rack", "The homelab", [0.6, 2.7, z, 3.7, 3.8, z + 1.98]); this.zone("printer", "The 3D printer", [4.45, 3.05, z + 0.85, 5.05, 3.65, z + 1.55]);
		this.zone("ski", "", [7.5, 0.85, z, 7.95, 1.6, z + 2.2]); this.zone("chair", "", [-3.8, 1.55, z, -3.1, 2.25, z + 1.2]); this.zone("media", "media-poc", [0.7, 3.0, 0.2, 4, 3.8, 1.95]); this.zone("diploma", "Computer science, Ciências, Lisbon", [-2.3, 3.7, z + 2.28, -1.82, 3.84, z + 2.64]); this.zone("orrery", "Coursework: a solar system", [-0.6, 2.7, z + 2.1, -0.09, 3.2, z + 2.45]);
		for (const [id, name, box] of [["office", "Office light", [-4.5, -0.9, 5.1, -3.9, -0.3, 5.6]], ["workshop", "Homelab light", [3.9, -0.7, 5.2, 4.5, -0.1, 5.7]], ["kitchen", "Kitchen light", [-5.5, -1.2, 1.8, -3.1, -0.6, 2.3]], ["living", "Living room light", [3.6, -0.8, 1.95, 4.4, 0, 2.75]]] as const) { this.zone(`lamp-${id}`, name, [...box]); this.acts.set(`lamp-${id}`, () => this.lamp(id)); }
		const chair = this.model.node("chair"); let spin = 0; this.acts.set("chair", () => { spin = 13; }); this.acts.set("ski", () => { this.snow = 22; this.confetti = 0; });
		this.acts.set("omarchy", () => { if (desk.space !== 2) desk.theme++; else desk.space = 1; this.panels.get("desk")!.draw(this.clock, true); this.panels.get("side")!.draw(this.clock, true); this.say("omarchy", `Theme: ${themes[desk.theme % themes.length]}`); });
		this.acts.set("csrs", () => { desk.saved = 0; this.say("csrs", "Compiling"); }); this.acts.set("gadgets", () => { reel.at++; reel.step = 0; });
		this.acts.set("speaker", () => { music.on = music.on > 0 ? 0 : 14; this.panels.get("desk")!.draw(this.clock, true); this.say("speaker", music.on ? "Stop" : "Play something"); }); this.acts.set("media", () => { media.on = media.on > 0 ? 0 : 40; this.panels.get("tv")!.draw(this.clock, true); this.say("media", media.on ? "Stop" : "Watch something"); });
		const head = this.model.node("printhead"), rail = this.model.node("gantry"), cones = [0, 1].map((i) => this.model.node(`speaker${i}`)); let rush = 0; this.acts.set("printer", () => { rush = 5; });
		const planets = [0, 1, 2].map((i) => this.model.node(`planet${i}`)); let fast = 0; this.acts.set("orrery", () => { fast = 5; });
		this.moving.push((t, dt) => {
			spin = Math.max(0, spin - dt * 4.5); chair.rotation.z += spin * dt; rush = Math.max(0, rush - dt); fast = Math.max(0, fast - dt); planets.forEach((p, i) => { p.rotation.z += dt * [1.3, 0.8, 0.5][i]! * (fast > 0 ? 9 : 1); });
			const s = t * (rush > 0 ? 9 : 2.2), y = Math.sin(s * 0.31) * 0.035; head.position.set(Math.sin(s) * 0.06, y, -0.035); rail.position.set(0, y, -0.035);
			const was = desk.saved; desk.saved += dt; if (was < 1.6 && desk.saved >= 1.6) this.say("csrs", "Reloaded. The score is still there."); if (was < 1e8 && Math.floor(was / 7) !== Math.floor(desk.saved / 7)) desk.kills++;
			if (music.on > 0 && (music.on -= dt) <= 0) this.say("speaker", "Play something"); if (media.on > 0 && (media.on -= dt) <= 0) this.say("media", "Watch something"); const beat = music.on > 0 || media.on > 0 ? Math.max(0, Math.sin(t * 13)) : 0; cones.forEach((c) => c.scale.set(1 + beat * 0.018, 1 + beat * 0.03, 1 + beat * 0.008));
		});
	}

	// ---------------------------------------------------------------- the house, by phone
	lamp(room: Room, on = !this.rooms[room].on) { this.touched = true; this.rooms[room].on = on; this.party = false; this.refresh(); }
	shade(room: Room) { this.touched = true; const r = this.rooms[room]; if (r.on) r.shade = (r.shade + 1) % SHADES.length; r.on = true; this.party = false; this.refresh(); }
	scene_(name: "off" | "on" | "movie" | "party") {
		this.party = name === "party"; this.touched = true;
		for (const { id } of ROOMS) { const r = this.rooms[id]; r.on = name === "on" || name === "party" || (name === "movie" && id === "living"); r.shade = name === "movie" ? 3 : name === "party" ? r.shade : 0; }
		if (name === "movie" || name === "party") { this.time = 1; music.on = name === "party" ? 30 : 0; media.on = name === "movie" ? 90 : 0; } this.refresh();
	}
	color(room: Room) { return SHADES[this.rooms[room].shade]!; }
	private refresh() { this.panels.get("phone")?.draw(this.clock, true); this.changed(); }

	feed(data: Live) { this.data = data; if (data.swell) this.swell = data.swell; if (data.air) this.sky.want = weather(data.air); }
	/** For trying it out. */
	outside(w: Partial<Weather>) { this.sky.want = { rain: 0, fog: 0, cloud: 0, storm: false, ...w }; }
	act(id: string, part = 0) { this.acts.get(id)?.(part); }
	/** Somebody walks in, and the light comes on, unless they have been at the switches themselves. */
	visit(stop: string) { const room = ({ rack: "workshop", csrs: "office", speaker: "office", gadgets: "office", media: "living", printer: "workshop", earphones: "office", tower: "office", omarchy: "office", diploma: "office", orrery: "office", chair: "office", mask: "garage", office: "office", workshop: "workshop", kitchen: "kitchen", living: "living" } as Record<string, Room>)[stop]; if (room && !this.touched && !this.rooms[room].on) { this.rooms[room].on = true; this.refresh(); } }
	private touched = false;
	/** Which of its two desktops the big screen shows. */
	workspace(n: number) { if (desk.space !== n) { desk.space = n; this.panels.get("desk")?.draw(this.clock, true); } }
	resize(w: number, h: number, ratio: number) {
		this.size = { w, h }; this.renderer.setPixelRatio(ratio); this.renderer.setSize(w, h, false); this.composer?.setPixelRatio(ratio); this.composer?.setSize(w, h); this.bloom?.setSize((w * ratio) / 2, (h * ratio) / 2); this.sea.resize(w * ratio, h * ratio); this.settled = false;
	}
	/** What is under the pointer. With `rooms`, a room counts too when there is nothing in particular there. */
	pick(x: number, y: number, rooms = false): Found | null {
		this.ray.setFromCamera(new Vector2((x / this.size.w) * 2 - 1, 1 - (y / this.size.h) * 2), this.camera);
		this.aim = null; let best: Zone | null = null, near = Infinity, deep = 0; const local = new Ray(), hit = new Vector3();
		for (const z of this.zones) {
			const frame = z.node ? this.model.node(z.node) : this.model.root; if (!frame.visible) continue;
			// Something far away is easier to hit than it looks.
			const wide = frame.getWorldPosition(new Vector3()).distanceTo(this.camera.position) * (z.node ? 0.006 : 0), box = wide > 0.2 ? z.box.clone().expandByScalar(wide) : z.box;
			local.copy(this.ray.ray).applyMatrix4(frame.matrixWorld.clone().invert()); if (!local.intersectBox(box, hit)) continue;
			const far = hit.applyMatrix4(frame.matrixWorld).distanceTo(this.camera.position); if (far < near) { near = far; best = z; deep = -hit.z; }
		}
		// The house hides what is behind it. If there is nothing in particular in a room, it is the room you point at.
		local.copy(this.ray.ray).applyMatrix4(this.model.root.matrixWorld.clone().invert()); let room: Zone | null = null, first = Infinity;
		for (const [id, label, box] of INTO) if (local.intersectBox(box, hit)) { const far = hit.distanceTo(local.origin); if (far < first) { first = far; room = { id, label, part: 0, secret: false, box }; } }
		if (room && (!best || deep > 4.5)) best = rooms ? room : null;
		return (this.aim = best);
	}

	// ---------------------------------------------------------------- walking up to something
	private near: { zone: Zone; view: Partial<View>; since: number; was: Vector3 | null } | null = null;
	/** How far you have dragged, in metres: to the right, and up. */
	side = 0; rise = 0;
	/** 1 is how the page shows it; smaller is closer. */
	zoom = 1;
	private fit = 40; private base = 40; private brisk = 0;
	/** Closer or further, by a factor, and towards a point on the canvas. Says no when it would go further out than this place goes. */
	pull(by: number, x: number, y: number) {
		const all = this.from === VIEWS.all || this.from === VIEWS.small, home = !this.near, was = this.zoom, want = was * by; if (by > 1 && want > (all && home ? 1 : 1.3)) { if (!all || !home) return false; this.zoom = 1; this.side = this.rise = 0; this.brisk = 0.3; return was < 1; }
		const least = all && home ? Math.min(1, 0.9 / this.base) : 0.35; this.zoom = Math.max(least, want); this.brisk = 0.3;
		if (!home) return true;
		// On the way out of the whole place it slides back to the middle; otherwise what is under the pointer stays there.
		if (by > 1 && all) { const k = Math.log(this.zoom) / Math.log(was); this.side *= k; this.rise *= k; return true; }
		const metre = this.fit / this.size.h, k = 1 - this.zoom / was; this.side += (x - this.size.w * (0.5 + this.pose.sx)) * metre * k; this.rise -= (y - this.size.h * (0.5 + this.pose.sy)) * metre * k; this.fit = this.base * this.zoom; return true;
	}
	private from: View = VIEWS.all!;
	/** Nobody wants to look at the edge of a floor: end up above it or below it, on the side you were going (`way`, up is positive). */
	settle(way: number) {
		if (this.near || (this.from.rise !== INSIDE.rise && (this.pose.high > 6 || Math.abs(this.pose.x) > 8.2))) return;
		const band = 0.2 + this.pose.high * 0.3, off = this.from.at[2] + this.rise - 3.16; if (Math.abs(off) < band) this.rise += (way || off) > 0 ? band - off : -band - off;
	}
	/** Where you had dragged to before you walked up to something. */
	private kept = { side: 0, rise: 0, zoom: 1 };
	get focus() { return this.near?.zone.id ?? null; }
	leave() { if (!this.near) return; this.near = null; this.side = this.kept.side; this.rise = this.kept.rise; this.zoom = this.kept.zoom; this.face(); }
	/** How far you have turned away from how the page would show it, in degrees. */
	private swing = { turn: 0, tilt: 0 };
	private reach = { turn: 70, down: -14, up: 50 };
	orbit(turn: number, tilt: number) { const r = this.reach; this.swing.turn = Math.min(r.turn, Math.max(-r.turn, this.swing.turn + turn)); this.swing.tilt = Math.min(r.up, Math.max(r.down, this.swing.tilt + tilt)); }
	/** Back to how the page shows it. */
	face() { this.swing.turn = this.swing.tilt = 0; }
	/** What you were looking at has driven off. */
	lost: () => void = () => {};
	approach(id: string, part = 0) {
		const zone = this.zones.find((z) => z === this.aim && z.id === id) ?? this.zones.find((z) => z.id === id && z.part === part); if (!zone || this.leaving(zone, -6)) return false;
		if (!this.near) this.kept = { side: this.side, rise: this.rise, zoom: this.zoom };
		this.near = { zone, view: CLOSE[id] ?? {}, since: 0, was: null }; this.face(); this.side = this.rise = 0; this.zoom = 1; this.visit(id); return true;
	}
	/** Whether a car is on its way out, `past` the end of the road you may see. The first drives to the right, the second to the left. */
	private leaving(zone: World["zones"][number], past: number) { return zone.id === "tesla" && !!zone.node && this.model.node(zone.node).matrixWorld.elements[12]! * (zone.node === "car1" ? -1 : 1) > ROAD + past; }
	/** The very car that was clicked, not its twin. */
	aim: Found | null = null;
	/** Where a zone is right now, and how to see all of it. */
	private stand(room: { w: number; h: number }, dt: number): View & { high: number } {
		const { zone, view } = this.near!, size = zone.box.getSize(new Vector3()), c = zone.box.getCenter(new Vector3()).applyMatrix4((zone.node ? this.model.node(zone.node) : this.model.root).matrixWorld), at = new Vector3(c.x, -c.z, c.y); this.near!.since += dt;
		if (zone.id === "starship") at.z = 42; // the pad stays where it is
		// The cars go on; the camera stays on the island and lets them.
		if (zone.id === "tesla") { if (this.leaving(zone, 4)) queueMicrotask(this.lost); at.x = Math.min(ROAD, Math.max(-ROAD, at.x)); }
		// Something that moves is met a little ahead, so it stays in the middle.
		const was = this.near!.was, here = at.clone(); if (was && dt > 0) at.addScaledVector(here.clone().sub(was).multiplyScalar(1 / dt).clampLength(0, 40), 0.34); this.near!.was = here;
		const high = view.high ?? Math.max(0.35, size.z * 1.8), wide = view.wide ?? Math.max(size.x, size.y) * 1.8, fit = Math.max(high / room.h, wide / (room.w * (this.size.w / this.size.h))), d = fit / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
		// From where can it be seen? First as planned, then from higher up, then from the side.
		let turn = view.turn ?? 10, tilt = view.tilt ?? 8;
		search: for (const more of [0, 5, 10, 16, 24, 34, 46]) for (const swing of [0, 14, -18, 30, -36]) { const s = ((turn + swing) * Math.PI) / 180, e = ((tilt + more) * Math.PI) / 180; if (sees(new Vector3(at.x + Math.sin(s) * Math.cos(e) * d, at.y - Math.cos(s) * Math.cos(e) * d, at.z + Math.sin(e) * d), at)) { turn += swing; tilt += more; break search; } }
				return { at: [at.x, at.y, at.z], high, wide, turn, tilt };
	}

	private speed: Record<string, number> = {};
	/** Held by a finger or the mouse, so it follows without delay. */
	grip = false;
	/**
	 * Flies to a view, from wherever it is now. It leaves gently, arrives gently, and can change its mind on the way.
	 * `aside` moves the subject away from the text, as a share of the canvas.
	 */
	look(to: View, aside: { x: number; y: number }, room: { w: number; h: number }, lean: { x: number; y: number }, dt: number) {
		const wide = to === VIEWS.all || to === VIEWS.small, home = !this.near; this.from = to;
		if (this.near) { room = { w: 0.92, h: 0.84 }; aside = { x: 0, y: this.size.w < 800 ? -0.06 : 0 }; to = this.stand(room, dt); }
		if (home) this.side = Math.min(Math.max(this.side, (to.walk?.[0] ?? to.at[0] - to.wide * 0.4) - to.at[0]), (to.walk?.[1] ?? to.at[0] + to.wide * 0.4) - to.at[0]);
		if (home) this.rise = Math.min(Math.max(this.rise, (to.rise?.[0] ?? to.at[2] - to.high * 0.2) - to.at[2]), (to.rise?.[1] ?? to.at[2] + to.high * 0.4) - to.at[2]);
		this.base = Math.max(to.high / room.h, to.wide / (room.w * (this.size.w / this.size.h))); const fit = this.fit = this.base * this.zoom, p = this.pose, v = this.speed;
		// Backs away while there is ground to cover, further the longer the way, so you see where you are going.
		const x = to.at[0] + this.side, z = to.at[2] + this.rise, far = Math.hypot(x - p.x, to.at[1] - p.y, z - p.z), up = this.grip || this.calm ? 0 : Math.log(1 + Math.max(0, far - fit * 0.4) * 0.5 / Math.sqrt(Math.max(0.2, p.high) * fit));
		// Far things run away from a pointer that moves the camera, so the wide views hardly lean.
		const sway = mix(5, 0.7, Math.min(1, fit / 24)), time = this.brisk > 0 ? 0.15 : 0.34 + 0.1 * Math.min(4, up); this.brisk -= dt;
		this.reach = home ? (wide || to.high > 15 ? { turn: 34, down: -5, up: 34 } : { turn: 48, down: -8, up: 40 }) : { turn: 70, down: -14, up: 50 }; this.orbit(0, 0);
		const goal = { x, y: to.at[1], z, high: Math.log(fit) + up, turn: to.turn + this.swing.turn + lean.x * sway, tilt: Math.min(82, to.tilt + this.swing.tilt) + Math.min(4, up * 2) - lean.y * sway * 0.5, sx: aside.x, sy: aside.y };
		const fresh = !this.settled || this.calm; p.high = Math.log(p.high);
		for (const key of Object.keys(goal) as (keyof typeof goal)[]) {
			if (fresh) { p[key] = goal[key]; v[key] = 0; continue; }
			// A spring that never swings past where it is going.
			const w = 2 / (this.grip && ["x", "z", "turn", "tilt"].includes(key) ? 0.07 : key === "high" ? time * 0.9 : time), k = w * dt, e = 1 / (1 + k + 0.48 * k * k + 0.235 * k * k * k), off = p[key] - goal[key], q = ((v[key] ?? 0) + w * off) * dt;
			v[key] = ((v[key] ?? 0) - w * q) * e; p[key] = goal[key] + (off + q) * e;
		}
		p.high = Math.exp(p.high); this.settled = true;
		// Dragged into the next room? The light comes on there as well.
		if (home && p.high < 6 && Math.abs(p.x) < 8.2 && p.y > -4 && p.y < 4.4 && p.z < 6.3) this.visit(p.z > 3.16 ? (p.x < 0 ? "office" : "workshop") : p.x < 0 ? "kitchen" : "living");
		const s = (p.turn * Math.PI) / 180, e = (Math.max(2, p.tilt) * Math.PI) / 180, d = p.high / (2 * Math.tan((this.camera.fov * Math.PI) / 360));
		const eye = guard(new Vector3(p.x + Math.sin(s) * Math.cos(e) * d, p.y - Math.cos(s) * Math.cos(e) * d, p.z + Math.sin(e) * d), new Vector3(p.x, p.y, p.z)); if (fresh) this.eye.copy(eye); else stroll(this.eye, eye, dt); eye.copy(this.eye);
		this.camera.position.copy(spot(eye.x, eye.y, eye.z)); this.camera.lookAt(spot(p.x, p.y, p.z));
		const watching = this.near?.zone.id === "starship"; this.lift = toward(this.lift, this.calm ? 0 : watching ? this.climb : home && wide && this.zoom > 0.7 ? this.follow : 0, 2.2, dt); this.camera.rotateX((this.lift * Math.PI) / 180);
		this.camera.near = Math.max(0.02, Math.min(d * 0.06, 2)); this.camera.aspect = this.size.w / this.size.h; this.camera.setViewOffset(this.size.w, this.size.h, -p.sx * this.size.w, -p.sy * this.size.h, this.size.w, this.size.h); this.camera.updateMatrixWorld();
	}
	/** Where the camera is, in the model's axes. */
	readonly eye = new Vector3();
	private climb = 0;
	/** How many metres one pixel is, where you are looking. */
	get metre() { return this.pose.high / this.size.h; }

	private lights(t: number, dt: number) {
		const k = this.clock01 = this.calm ? this.time : toward(this.clock01, this.time, 2.4, dt), day = 1 - ease(k / 0.5), night = ease((k - 0.5) / 0.5), gold = 1 - day - night; (this.u.uTime3!.value as Vector3).set(day, gold, night);
		// The sun goes down to the left of the house; the moon comes up behind it.
		const sun = k < 0.75 ? new Vector3(mix(-0.67, -0.52, k * 2), mix(0.85, 0.045, Math.min(1, k * 2)) - Math.max(0, k - 0.5) * 0.6, mix(0.6, -0.85, ease(k * 2.4))) : new Vector3(0.18, mix(-0.1, 0.33, (k - 0.75) * 4), -0.9); (this.u.uSun!.value as Vector3).copy(sun.normalize()); this.u.uClock!.value = t;
		const lamps = this.u.uLamps!.value as Color[], c = new Color();
		for (const { id } of ROOMS) { const r = this.rooms[id]; if (this.party) c.setHSL((t * 0.22 + ROOMS.findIndex((q) => q.id === id) * 0.17) % 1, 0.9, 0.55); else c.set(SHADES[r.shade]!); c.multiplyScalar(r.on ? POWER[id] * mix(0.55, 1, night) * (this.party ? 1.3 : 1) : 0); r.is.lerp(c, 1 - Math.exp(-9 * dt)); lamps[LAMPS.indexOf(id as Lamp)]!.copy(r.is); }
		lamps[6]!.set(accent()).lerp(c.set("#9fc4ff"), 0.35).multiplyScalar(2.3 + 0.25 * Math.sin(t * 7) * Math.sin(t * 3.1)); lamps[8]!.setRGB(0.10, 0.155, 0.32).multiplyScalar(night * 1.5);
		this.renderer.toneMappingExposure = day * 1.12 + gold * 1.25 + night * 1.6; if (this.bloom) { this.bloom.strength = 0.05 * day + 0.1 * gold + 0.16 * night; this.bloom.threshold = 1.3; }
	}
	private clock01 = 0;
	start(time: number) { this.time = this.clock01 = time; for (const { id } of ROOMS) this.rooms[id].on = time > 0.4; }

	frame(t: number, dt: number) {
		this.clock = t; for (const step of this.moving) step(t, this.calm ? 0 : dt); this.lights(t, dt); this.sky.step(dt, spot(this.pose.x, this.pose.y, this.pose.z), this.camera.position.distanceTo(spot(this.pose.x, this.pose.y, this.pose.z)), this.calm);
		this.surf = Math.max(0, this.surf - dt); const s = this.sea.mesh.material.uniforms.uSwell!; s.value = toward(s.value, this.swell * (this.surf > 0 ? 2.6 : 1), 1.2, dt);
		this.snow = Math.max(0, this.snow - dt); const f = this.flakes.material.uniforms; this.confetti = Math.max(0, this.confetti - dt); if (this.confetti <= 0 && f.uParty!.value) { this.party = false; this.refresh(); } f.uParty!.value = this.confetti > 0 ? 1 : 0; f.uSize!.value = this.confetti > 0 ? 0.3 : 0.16; this.flakes.visible = this.snow > 0 || this.confetti > 0; f.uT!.value = t; f.uFade!.value = this.confetti > 0 ? Math.min(1, this.confetti / 3, (16 - this.confetti) * 2) : Math.min(1, this.snow / 3, (22 - this.snow) / 1.5) * 0.9; f.uH!.value = this.sparks.material.uniforms.uH!.value = this.smoke.material.uniforms.uH!.value = this.size.h * this.renderer.getPixelRatio();
		// Only what you could read gets redrawn.
		for (const panel of this.panels.values()) if (panel.seen(this.camera.position) < 60) panel.draw(t);
		if (this.camera.position.distanceTo(spot(0, 0, 0)) > 9) this.sea.mirror(this.renderer, this.scene, this.camera, [this.flakes, this.smoke, ...this.sky.hide]);
		if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
	}
	close() { this.renderer.dispose(); this.composer?.dispose(); }
}
