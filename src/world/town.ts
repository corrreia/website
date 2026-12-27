import {
	BufferAttribute, BufferGeometry, ClampToEdgeWrapping, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoColorSpace, ShaderMaterial, SRGBColorSpace, Texture, TextureLoader, Vector3, type IUniform,
} from "three";
import { SKY } from "./glsl";

/**
 * Loads the town that model/ builds in Blender. No light is worked out here: every corner and every texel knows how
 * much it gets from the day, the sunset, the moon and each lamp, bounces included, so a lamp can change its colour or
 * go out for the price of a multiplication.
 */
type Row = number[];
interface Part { kind: "small" | "house" | "land" | "glass"; node: string; count: number; tris: number; lo: Row; size: number; pos: number; nor: number; idx: number; ext: [number, string, number][] }
export interface Screen { name: string; node: string; w: number; h: number; m: Row[] }
interface Town { parts: Part[]; where: Record<string, Row[]>; range: Record<string, number>; lamps: string[]; screens: Screen[]; paths: Record<string, Row[]> }
export const LAMPS = ["office", "workshop", "kitchen", "living", "garage", "street", "screen", "barn", "moon"] as const;
export type Lamp = (typeof LAMPS)[number];
export type Uniforms = Record<string, IUniform>;

const HEAD = /* glsl */ `
${SKY}
uniform vec3 uLamps[9]; uniform float uRange[11]; uniform float uClip; uniform vec3 uTint;
varying vec3 vWorld; varying vec3 vN;
vec3 lit(vec3 day, vec3 gold, vec3 a, vec3 b, vec3 c) {
	day *= day; gold *= gold; a *= a; b *= b; c *= c;
	#ifdef FAR
		b.z *= .13; // the floodlights at the feet of the name
	#endif
	// Behind clouds the sun gives less, and what it gives is grey.
	float dull = max(uSky.w, uSky.y); vec3 l = day * uRange[0] * uTime3.x + gold * uRange[1] * uTime3.y; l = mix(l, vec3(dot(l, vec3(.3, .55, .15))) * vec3(.60, .64, .68), dull * .8);
	l += day * uRange[0] * vec3(.55, .62, .85) * uSky.z * .7;
	l += a.x * uRange[2] * uLamps[0] + a.y * uRange[3] * uLamps[1] + a.z * uRange[4] * uLamps[2];
	l += b.x * uRange[5] * uLamps[3] + b.y * uRange[6] * uLamps[4] + b.z * uRange[7] * uLamps[5];
	l += c.x * uRange[8] * uLamps[6] + c.y * uRange[9] * uLamps[7] + c.z * uRange[10] * uLamps[8];
	return l;
}
vec3 finish(vec3 c) { vec3 way = vWorld - cameraPosition; return haze(c, normalize(way), length(way)); }
`;
const VERT = /* glsl */ `vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w;`;
const END = /* glsl */ `
#include <tonemapping_fragment>
#include <colorspace_fragment>`;

export function materials(u: Uniforms, tex: (name: string, color?: boolean) => Texture) {
	const small = new ShaderMaterial({
		uniforms: u, side: DoubleSide,
		vertexShader: `attribute vec4 paint; attribute vec4 l0; attribute vec4 l1; attribute vec4 l2; attribute vec4 l3; varying vec3 vPaint; varying float vGloss; varying vec3 vLight; varying vec3 vGlow; ${HEAD}
			void main() { ${VERT} vPaint = pow(paint.rgb, vec3(2.2)); vGloss = paint.a; vLight = lit(l0.xyz, vec3(l0.w, l1.xy), vec3(l1.zw, l2.x), l2.yzw, l3.xyz);
			int id = int(l3.w * 255. / 20. + .5); vGlow = vec3(0.); for (int i = 0; i < 9; i++) if (id == i + 1) vGlow = uLamps[i]; }`,
		fragmentShader: `varying vec3 vPaint; varying float vGloss; varying vec3 vLight; varying vec3 vGlow; ${HEAD}
			void main() { if (vWorld.y < uClip) discard;
			vec3 v = normalize(cameraPosition - vWorld), n = normalize(vN); if (dot(n, v) < 0.) n = -n;
			vec3 c = vPaint * uTint * vLight; float f = pow(1. - max(dot(n, v), 0.), 4.);
			float open = clamp(dot(vLight, vec3(.45)), 0., 1.);
			c += sky(reflect(-v, n)) * vGloss * vGloss * (.05 + .55 * f) * mix(open, 1., .12);
			c += vPaint * vGlow * 1.7;
			gl_FragColor = vec4(rich(finish(c)), 1.); ${END} }`,
	});
	const mapped = (g: string, far = false) => new ShaderMaterial({
		defines: far ? { FAR: 1 } : {},
		uniforms: { ...u, tA: { value: tex(`${g}-albedo`, true) }, tD: { value: tex(`${g}-day`) }, tG: { value: tex(`${g}-gold`) }, t0: { value: tex(`${g}-lamps0`) }, t1: { value: tex(`${g}-lamps1`) }, t2: { value: tex(`${g}-lamps2`) } }, side: DoubleSide,
		vertexShader: `attribute vec2 uv1; varying vec2 vUv; ${HEAD} void main() { ${VERT} vUv = uv1; }`,
		fragmentShader: `varying vec2 vUv; uniform sampler2D tA, tD, tG, t0, t1, t2; ${HEAD}
			void main() { if (vWorld.y < uClip) discard;
			vec3 l = lit(texture2D(tD, vUv).rgb, texture2D(tG, vUv).rgb, texture2D(t0, vUv).rgb, texture2D(t1, vUv).rgb, texture2D(t2, vUv).rgb);
			gl_FragColor = vec4(rich(finish(texture2D(tA, vUv).rgb * l)), 1.); ${END} }`,
	});
	const glass = new ShaderMaterial({
		uniforms: u, side: DoubleSide, transparent: true, depthWrite: false, vertexShader: `${HEAD} void main() { ${VERT} }`,
		fragmentShader: `${HEAD} void main() { if (vWorld.y < uClip) discard; vec3 v = normalize(cameraPosition - vWorld), n = normalize(vN); if (dot(n, v) < 0.) n = -n; float f = .10 + .8 * pow(1. - max(dot(n, v), 0.), 4.); gl_FragColor = vec4(sky(reflect(-v, n)), f); ${END} }`,
	});
	return { small, house: mapped("house"), land: mapped("land"), letters: mapped("land", true), glass };
}

async function unzip(response: Response) {
	const bytes = new Uint8Array(await response.arrayBuffer());
	// A server may already have undone the gzip for us.
	if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes.buffer;
	return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
}
/** Undoes the differences, and turns columns back into rows. */
function rows(source: Uint8Array | Uint16Array | Int8Array, count: number, width: number, wide: number, sums: boolean) {
	const Kind = source.constructor as Uint16ArrayConstructor, out = new Kind(count * wide);
	for (let c = 0; c < width; c++) for (let i = 0, at = c * count, sum = 0; i < count; i++) { sum = sums ? sum + source[at + i]! : source[at + i]!; out[i * wide + c] = sum; }
	return out;
}

export class Model {
	/** x to the right, y away from the viewer, z up, as in Blender. */
	readonly root = new Group();
	readonly nodes = new Map<string, Group>();
	readonly town: Town;
	private constructor(town: Town) { this.town = town; this.root.rotation.x = -Math.PI / 2; }

	static async load(u: Uniforms, light: boolean, progress: (done: number) => void) {
		const loader = new TextureLoader(), waits: Promise<unknown>[] = []; let done = 0, all = 14;
		const step = <T>(p: Promise<T>) => { waits.push(p); return p.then((v) => { progress(++done / all); return v; }); };
		const tex = (name: string, color = false) => {
			const texture = new Texture(); texture.colorSpace = color ? SRGBColorSpace : NoColorSpace; texture.wrapS = texture.wrapT = ClampToEdgeWrapping; texture.minFilter = LinearMipmapLinearFilter; texture.magFilter = LinearFilter; texture.anisotropy = color ? 8 : 2;
			waits.push(step(loader.loadAsync(`/town/${name}${light ? "-s" : ""}.webp`)).then((t) => { texture.image = t.image; texture.needsUpdate = true; }));
			return texture;
		};
		const get = async (path: string) => { const r = await fetch(path); if (!r.ok) throw new Error(`${path}: ${r.status}`); return r; };
		const made = materials(u, tex), [town, data] = await Promise.all([step(get("/town/town.json").then((r) => r.json() as Promise<Town>)), step(get("/town/town.bin").then(unzip))]);
		await Promise.all(waits);
		(u.uRange as IUniform).value = ["day", "gold", ...LAMPS].map((k) => town.range[k]!);
		const model = new Model(town);
		for (const part of town.parts) model.node(part.node).add(model.mesh(part, data, part.node === "letters" ? made.letters : made[part.kind]));
		model.root.updateMatrixWorld(true);
		return model;
	}

	/** A part that can move. The outer group is where Blender put it; the inner one is ours to push around. */
	node(name: string) {
		const known = this.nodes.get(name); if (known) return known;
		const place = new Group(), inner = new Group(), m = this.town.where[name];
		if (m) { new Matrix4().set(...(m.flat() as Parameters<Matrix4["set"]>)).decompose(place.position, place.quaternion, place.scale); }
		inner.name = name; place.add(inner); this.root.add(place); this.nodes.set(name, inner);
		return inner;
	}
	private mesh(p: Part, data: ArrayBuffer, material: ShaderMaterial) {
		const g = new BufferGeometry(), n = p.count;
		const q = rows(new Uint16Array(data, p.pos, n * 3), n, 3, 4, true), pos = new BufferAttribute(q, 4, true);
		g.setAttribute("position", pos); g.setAttribute("normal", new BufferAttribute(rows(new Int8Array(data, p.nor, n * 3), n, 3, 4, false), 4, true));
		const step = new Int32Array(data, p.idx, p.tris * 3), index = new Uint32Array(step.length); for (let i = 0, s = 0; i < step.length; i++) index[i] = s += step[i]!;
		g.setIndex(new BufferAttribute(n < 65536 ? new Uint16Array(index) : index, 1));
		if (p.kind === "house" || p.kind === "land") g.setAttribute("uv1", new BufferAttribute(rows(new Uint16Array(data, p.ext[0]![2], n * 2), n, 2, 2, true), 2, true));
		if (p.kind === "small") {
			g.setAttribute("paint", new BufferAttribute(rows(new Uint8Array(data, p.ext[0]![2], n * 4), n, 4, 4, true), 4, true));
			for (const k of [1, 2]) { const at = p.ext[k]![2]; for (const h of [0, 1]) g.setAttribute(`l${(k - 1) * 2 + h}`, new BufferAttribute(rows(new Uint8Array(data, at + h * 4 * n, n * 4), n, 4, 4, true), 4, true)); }
		}
		const mesh = new Mesh(g, material); mesh.scale.setScalar(p.size); mesh.position.set(...(p.lo as [number, number, number])); mesh.userData.kind = p.kind;
		g.computeBoundingSphere(); if (p.kind === "glass") mesh.renderOrder = 3;
		return mesh;
	}
}
/** From Blender's axes to the ones the camera uses. */
export const spot = (x: number, y: number, z: number) => new Vector3(x, z, -y);
