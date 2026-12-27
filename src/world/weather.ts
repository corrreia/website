import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, Vector3, type Scene, type Vector4 } from "three";
import type { Air } from "../lib/live";
import type { Uniforms } from "./town";

/** What it is doing outside, each from 0 to 1. */
export interface Weather { rain: number; fog: number; cloud: number; storm: boolean }

/** How much cloud each of IPMA's kinds of sky has. The ones that are missing have rain in them. */
const CLOUD: Record<number, number> = { 1: 0, 2: 0.1, 3: 0.3, 4: 0.85, 5: 0.25, 16: 0.6, 17: 0.7, 22: 0.1, 24: 0.7, 25: 0.4, 26: 0.7, 27: 0.8 };
/** Rain and thunder are what was measured. Nobody measures fog in Lisbon, so it takes a forecast of it and air that is full of water. */
export function weather({ rain: mm = 0, humidity = 0, strikes, sky = 1 }: Air): Weather {
	const storm = strikes > 0, wet = mm >= 0.1 ? Math.min(1, 0.28 + 0.25 * Math.log2(1 + mm)) : 0, rain = storm ? Math.max(0.55, wet) : wet;
	const fog = [16, 17, 26].includes(sky) && humidity >= 95;
	return { storm, rain, fog: fog ? 1 : rain * 0.22, cloud: storm ? 1 : rain ? 0.75 + rain * 0.2 : CLOUD[sky] ?? 0.6 };
}

/** Rain that falls around whatever you are looking at, but not through a roof, and lightning far out at sea. */
export class Sky {
	want: Weather = { rain: 0, fog: 0, cloud: 0, storm: false };
	private readonly drops: Mesh<InstancedBufferGeometry, ShaderMaterial>;
	private readonly bolt: Mesh<BufferGeometry, ShaderMaterial>;
	private next = 3; private since = 99;
	constructor(scene: Scene, private readonly u: Uniforms, many: number) {
		const g = new InstancedBufferGeometry(), seed = new Float32Array(many * 4); for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
		g.setAttribute("position", new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute("seed", new InstancedBufferAttribute(seed, 4)); g.instanceCount = many;
		this.drops = new Mesh(g, new ShaderMaterial({
			uniforms: { ...u, uAt: { value: new Vector3() }, uSpan: { value: 60 }, uAmount: { value: 0 } }, transparent: true, depthWrite: false, side: DoubleSide,
			vertexShader: /* glsl */ `attribute vec4 seed; uniform vec3 uAt; uniform float uSpan, uAmount, uClock; varying float vA; varying vec2 vP;
				bool under(vec3 p, vec4 b, float h) { return p.x > b.x && p.x < b.y && p.z > b.z && p.z < b.w && p.y < h; }
				void main() {
					float size = uSpan, pace = 13. + seed.w * 5.; vec3 fall = vec3(1.6, -pace, 0.), p = seed.xyz * size + fall * uClock; p = uAt + mod(p - uAt, vec3(size)) - size * .5;
					vec3 way = normalize(fall), eye = normalize(cameraPosition - p), wide = normalize(cross(way, eye)); float far = distance(cameraPosition, p), thick = max(.0022, far * .00055), tall = .32 + .012 * far;
					vP = position.xy; vA = step(seed.w * .999, uAmount) * smoothstep(.6, 2.2, far) * smoothstep(size * 1.9, size * .9, far);
					if (under(p, vec4(-8.7, 8.7, -5., 4.8), 9.) || under(p, vec4(-14.9, -8.4, -4.3, 3.8), 3.5) || under(p, vec4(-25.3, -15.9, -12.4, -2.), 8.) || under(p, vec4(14.9, 21.9, 1.2, 5.6), 3.9)) vA = 0.;
					vec4 q = viewMatrix * vec4(p + wide * position.x * thick - way * position.y * tall, 1.); gl_Position = projectionMatrix * q; if (vA < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
			fragmentShader: /* glsl */ `uniform vec3 uTime3; uniform vec4 uSky; varying float vA; varying vec2 vP; void main() { vec3 c = vec3(.80, .87, .93) * uTime3.x + vec3(.85, .66, .60) * uTime3.y + vec3(.20, .26, .42) * uTime3.z + uSky.z * .6;
				gl_FragColor = vec4(c, vA * .34 * (1. - vP.x * vP.x) * sin(vP.y * 3.14159)); 
				#include <colorspace_fragment>
			}`,
		}));
		const b = new BufferGeometry(); b.setAttribute("position", new BufferAttribute(new Float32Array(60 * 6 * 3), 3));
		this.bolt = new Mesh(b, new ShaderMaterial({ uniforms: { uSky: u.uSky! }, transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, vertexShader: "void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }", fragmentShader: "uniform vec4 uSky; void main() { gl_FragColor = vec4(vec3(5., 5.4, 7.) * uSky.z, 1.); }" }));
		for (const m of [this.drops, this.bolt]) { m.frustumCulled = false; m.visible = false; m.renderOrder = 6; scene.add(m); }
	}
	get hide() { return [this.drops, this.bolt]; }
	private strike() {
		const at = this.bolt.geometry.getAttribute("position") as BufferAttribute; let i = 0;
		const piece = (x: number, y: number, a: number, b: number, w: number) => { for (const [p, q] of [[x - w, y], [x + w, y], [a + w * 0.8, b], [x - w, y], [a + w * 0.8, b], [a - w * 0.8, b]] as const) if (i < at.count) at.setXYZ(i++, p, q, -760); };
		let x = -190 + Math.random() * 400, y = 230; const lean = (Math.random() - 0.5) * 9;
		while (y > -4 && i < at.count - 48) { const a = x + lean + (Math.random() - 0.5) * 17, b = y - 7 - Math.random() * 9; piece(x, y, a, b, 0.75); if (Math.random() < 0.13) { let c = a, d = b; const off = Math.sign(Math.random() - 0.5) * 7; for (let k = 0; k < 4; k++) { const e = c + off + (Math.random() - 0.5) * 9, f = d - 6 - Math.random() * 5; piece(c, d, e, f, 0.35); c = e; d = f; } } x = a; y = b; }
		while (i < at.count) at.setXYZ(i++, 0, -900, 0); at.needsUpdate = true;
	}
	/** `at` is what you look at and `far` from how far. Whoever asked for less motion gets the clouds, without rain or flashes. */
	step(dt: number, at: Vector3, far: number, calm: boolean) {
		const s = this.u.uSky!.value as Vector4, w = this.want, k = calm ? 1 : 1 - Math.exp(-0.9 * dt); s.x += (w.rain - s.x) * k; s.y += (w.fog - s.y) * k; s.w += (w.cloud - s.w) * k;
		const d = this.drops.material.uniforms; d.uAmount!.value = s.x; (d.uAt!.value as Vector3).copy(at); d.uSpan!.value = Math.min(120, Math.max(16, far * 1.15)); this.drops.visible = s.x > 0.01 && !calm;
		this.since += dt; if (w.storm && !calm && (this.next -= dt) < 0) { this.next = 6 + Math.random() * 9; this.since = 0; this.strike(); }
		// One soft pulse and an afterglow. Never a flicker.
		s.z = this.since < 0.07 ? this.since / 0.07 : Math.exp(-(this.since - 0.07) * 4.2); s.z *= 1 - 0.55 * (this.u.uTime3!.value as Vector3).z; // at night less is enough
		if (s.z < 0.004 || calm) s.z = 0; this.bolt.visible = s.z > 0.08;
	}
}
