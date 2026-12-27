import { BackSide, HalfFloatType, Mesh, NoColorSpace, PerspectiveCamera, PlaneGeometry, ShaderMaterial, SphereGeometry, TextureLoader, Vector3, Vector4, Matrix4, WebGLRenderTarget, type Scene, type Texture, type WebGLRenderer } from "three";
import { SKY } from "./glsl";
import type { Uniforms } from "./town";

export const LEVEL = -7;

export function dome(u: Uniforms) {
	const mesh = new Mesh(new SphereGeometry(1, 32, 24), new ShaderMaterial({
		uniforms: u, side: BackSide, depthWrite: false, depthTest: false,
		vertexShader: `varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * 50., 1.); gl_Position = p.xyww; }`,
		fragmentShader: `${SKY} varying vec3 vWay; void main() { vec3 d = normalize(vWay); gl_FragColor = vec4(rich(clouds(d, sky(d))), 1.);
			#include <tonemapping_fragment>
			#include <colorspace_fragment>
		}`,
	}));
	mesh.frustumCulled = false; mesh.renderOrder = -10; return mesh;
}

/** The Atlantic. It mirrors what stands in it, and the swell is as high as IPMA says it is today. */
export class Sea {
	readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
	readonly target: WebGLRenderTarget | null;
	private readonly eye = new PerspectiveCamera();
	private readonly matrix = new Matrix4();
	constructor(private readonly u: Uniforms, mirror: boolean) {
		this.target = mirror ? new WebGLRenderTarget(1, 1, { type: HalfFloatType }) : null;
		const shore: Texture = new TextureLoader().load("/town/shore.webp"); shore.colorSpace = NoColorSpace;
		this.mesh = new Mesh(new PlaneGeometry(5000, 5000), new ShaderMaterial({
			uniforms: { ...u, tMirror: { value: this.target?.texture ?? null }, uMirror: { value: this.matrix }, tShore: { value: shore }, uSwell: { value: 1.5 }, uSplash: { value: new Vector4(0, 0, -1, 0) } },
			defines: mirror ? { MIRROR: 1 } : {},
			vertexShader: `uniform mat4 uMirror; varying vec4 vMirror; varying vec3 vWorld; void main() { vec4 w = modelMatrix * vec4(position, 1.); vWorld = w.xyz; vMirror = uMirror * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
			fragmentShader: /* glsl */ `${SKY}
				uniform sampler2D tMirror, tShore; uniform float uSwell; uniform vec4 uSplash; varying vec4 vMirror; varying vec3 vWorld;
				float height(vec2 p, float t) {
					float h = sin(dot(p, vec2(.10, .16)) + t * .8 + noise(p * .03) * 5.) * .55 * uSwell * .5;
					h += (noise(p * .33 + vec2(t * .45, t * .3)) - .5) * 1.1 + (noise(p * .9 - vec2(t * .5, -t * .35)) - .5) * .5 + (noise(p * 2.6 + t * .8) - .5) * .17;
					return h * (.45 + uSwell * .2);
				}
				void main() {
					vec2 p = vec2(vWorld.x, -vWorld.z); float t = uClock; vec3 way = vWorld - cameraPosition; float far = length(way); vec3 v = -way / far;
					float e = .10 + far * .0025, h = height(p, t), calm = 1. / (1. + far * far * 3e-5);
					vec3 n = normalize(vec3(-(height(p + vec2(e, 0.), t) - h) / e * .24 * calm, 1., (height(p + vec2(0., e), t) - h) / e * .24 * calm));
					vec2 s = (p - vec2(-20., 55.)) / 260. + .5; float d = 24.; if (all(greaterThan(s, vec2(0.))) && all(lessThan(s, vec2(1.)))) { d = texture2D(tShore, s).r; d = d * d * 24.; }
					vec3 sun = vec3(1., .96, .88) * uTime3.x + vec3(.80, .46, .30) * uTime3.y + vec3(.035, .06, .13) * uTime3.z; sun = mix(sun, vec3(dot(sun, vec3(.33))) * .62, max(uSky.w, uSky.y) * .85) + vec3(.3, .34, .45) * uSky.z;
					vec3 deep = vec3(.006, .085, .135), clear = vec3(.03, .36, .36);
					vec3 c = mix(deep, clear, exp(-d * .24)) * sun * (1. + h * .25);
					c = mix(c, vec3(dot(c, vec3(.3, .5, .2))) * vec3(.80, .98, 1.05), max(uSky.w, uSky.y) * .6);
					float f = .025 + .975 * pow(1. - max(dot(n, v), 0.), 5.); f = min(f, .82);
					vec3 r = reflect(-v, n); r.y = abs(r.y); vec3 m = sky(r);
					#ifdef MIRROR
						vec2 uv = vMirror.xy / vMirror.w + n.xz * vec2(.9, 1.5) * min(1., 9. / far + .035); vec4 q = texture2D(tMirror, clamp(uv, .002, .998)); m = mix(m, q.rgb, q.a);
						f = max(f, q.a * .20);
					#endif
					c = mix(c, m, f);
					float edge = d + (noise(p * .8 + t * .15) - .5) * 1.8, wash = sin(d * 1.5 - t * 1.05 + noise(p * .25) * 4.) * .5 + .5;
					float foam = smoothstep(1.5, .15, edge) * .9 + smoothstep(.62, 1., wash) * smoothstep(5.5 + uSwell, .8, d) * smoothstep(.36, .7, noise(p * 1.9 + vec2(t * .2, 0.))) * .75;
					foam += smoothstep(.80, .98, noise(p * .12 + t * .05) * .55 + noise(p * .7 + t * .2) * .5) * .35 * clamp(uSwell - 1.2, 0., 1.5) * calm;
					if (uSplash.z >= 0.) { float q = length(p - uSplash.xy), k = uSplash.z; foam += smoothstep(.9, .0, abs(q - k * 5.)) * exp(-k * 1.3) + smoothstep(2.4, 0., q) * exp(-k * 1.6); }
					c = mix(c, vec3(.95, .98, 1.) * (sun * .9 + .02), clamp(foam, 0., 1.) * (.55 + .45 * noise(p * 5. + t * .3)));
					gl_FragColor = vec4(rich(mix(c, skyBase(.02), veil(-v, far))), 1.);
					#include <tonemapping_fragment>
					#include <colorspace_fragment>
				}`,
		}));
		this.mesh.rotation.x = -Math.PI / 2; this.mesh.position.y = LEVEL; this.mesh.renderOrder = -1; this.mesh.frustumCulled = false;
	}
	resize(w: number, h: number) { this.target?.setSize(Math.max(2, Math.round(w * 0.5)), Math.max(2, Math.round(h * 0.5))); }
	/** Draws the town again, seen from under the water. */
	mirror(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera, hide: { visible: boolean }[]) {
		if (!this.target) return;
		const eye = this.eye, at = camera.position, look = camera.getWorldDirection(new Vector3());
		eye.position.set(at.x, 2 * LEVEL - at.y, at.z); eye.up.set(0, -1, 0);
		// The same eye under the surface, looking up; it comes out upside down, which is what a mirror does.
		eye.lookAt(eye.position.x + look.x, eye.position.y - look.y, eye.position.z + look.z);
		eye.projectionMatrix.copy(camera.projectionMatrix); eye.updateMatrixWorld();
		this.matrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye.projectionMatrix).multiply(eye.matrixWorldInverse);
		const was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); this.mesh.visible = false;
		(this.u.uClip as { value: number }).value = LEVEL + 0.02;
		const old = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; renderer.setRenderTarget(this.target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, eye); renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto;
		(this.u.uClip as { value: number }).value = -1e4; this.mesh.visible = true; hide.forEach((o, i) => { o.visible = was[i]!; });
	}
}
