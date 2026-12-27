import { CanvasTexture, Mesh, NoColorSpace, PlaneGeometry, ShaderMaterial, type Vector3 } from "three";
import { SKY } from "./glsl";
import type { Uniforms } from "./town";

/** The two halves of a mark that anyone who has pointed a domain somewhere will know. */
const BACK = "M16.5088 16.8447c.1475-.5068.0908-.9707-.1553-1.3154-.2246-.3164-.6045-.499-1.0615-.5205l-8.6592-.1123a.1559.1559 0 0 1-.1333-.0713c-.0283-.042-.0351-.0986-.021-.1553.0278-.084.1123-.1484.2036-.1562l8.7359-.1123c1.0351-.0489 2.1601-.8868 2.5537-1.9136l.499-1.3013c.0215-.0561.0293-.1128.0147-.168-.5625-2.5463-2.835-4.4453-5.5499-4.4453-2.5039 0-4.6284 1.6177-5.3876 3.8614-.4927-.3658-1.1187-.5625-1.794-.499-1.2026.119-2.1665 1.083-2.2861 2.2856-.0283.31-.0069.6128.0635.894C1.5683 13.171 0 14.7754 0 16.752c0 .1748.0142.3515.0352.5273.0141.083.0844.1475.1689.1475h15.9814c.0909 0 .1758-.0645.2032-.1553l.12-.4268z";
const FRONT = "M19.2656 11.2813c-.0771 0-.1611 0-.2383.0112-.0566 0-.1054.0415-.127.0976l-.3378 1.1744c-.1475.5068-.0918.9707.1543 1.3164.2256.3164.6055.498 1.0625.5195l1.8437.1133c.0557 0 .1055.0263.1329.0703.0283.043.0351.1074.0214.1562-.0283.084-.1132.1485-.204.1553l-1.921.1123c-1.041.0488-2.1582.8867-2.5527 1.914l-.1406.3585c-.0283.0713.0215.1416.0986.1416h6.5977c.0771 0 .1474-.0489.169-.126.1122-.4082.1757-.837.1757-1.2803 0-2.6025-2.125-4.727-4.7344-4.727z";

/** Red is the big half, green the small one, blue how thick the vapour is. */
function shape() {
	const w = 512, h = 288, canvas = document.createElement("canvas"); canvas.width = w; canvas.height = h;
	const c = canvas.getContext("2d")!, k = w / 28; c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.globalCompositeOperation = "lighter";
	const put = (path: string, color: string, blur: number) => { c.setTransform(k, 0, 0, k, 2 * k, -4 * k); c.filter = `blur(${blur}px)`; c.fillStyle = color; c.fill(new Path2D(path)); };
	put(BACK, "#f00", 3); put(FRONT, "#0f0", 3); for (const path of [BACK, FRONT]) put(path, "#00f", 20);
	const t = new CanvasTexture(canvas); t.colorSpace = NoColorSpace; return t;
}

/** A cloud far behind the name. It takes the light of the hour, so at sunset it turns orange on its own. */
export function cloud(u: Uniforms, at: Vector3, wide: number) {
	const mesh = new Mesh(new PlaneGeometry(wide, (wide * 288) / 512), new ShaderMaterial({
		uniforms: { ...u, map: { value: shape() } }, transparent: true, depthWrite: false,
		vertexShader: `varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vec4 c = modelMatrix * vec4(0., 0., 0., 1.); c.x += sin(uClock * .021) * 9.; vAt = c.xyz; vec4 q = viewMatrix * c; q.xy += position.xy; gl_Position = projectionMatrix * q; }`.replace("varying vec2", "uniform float uClock; varying vec2"),
		fragmentShader: /* glsl */ `uniform sampler2D map; varying vec2 vUv; varying vec3 vAt; ${SKY}
			void main() {
				vec2 p = vUv * vec2(1.78, 1.); float t = uClock * .035;
				vec2 curl = vec2(fbm(p * 5. + t), fbm(p * 5. + 7. - t)) - .5, fine = vec2(fbm(p * 15. - t * 2.), fbm(p * 15. + 3. + t * 2.)) - .5;
				vec2 q = vUv + curl * vec2(.035, .05) + fine * vec2(.022, .036); vec3 m = texture2D(map, q).rgb;
				float body = max(m.r, m.g), a = smoothstep(.12, .75, body + (fbm(p * 9. + t) - .5) * .35 * (1. - m.b));
				// It is thicker where the shape is, and lit from above.
				float lump = fbm(p * 8. - t) - fbm(p * 8. - t + vec2(-.12, .34)); float up = texture2D(map, q + vec2(-.012, .05)).b, puff = clamp(.62 + (m.b - up) * 1.5 + lump * 1.5, 0., 1.), small = m.g / max(.01, m.r + m.g);
				vec3 day = mix(vec3(.70, .77, .86), vec3(1.02), puff), gold = mix(mix(vec3(.80, .24, .06), vec3(1.25, .46, .10), puff), mix(vec3(1.0, .44, .12), vec3(1.4, .74, .26), puff), small), night = mix(vec3(.05, .07, .13), vec3(.13, .16, .26), puff);
				vec3 c = day * uTime3.x + gold * uTime3.y + night * uTime3.z; c = mix(c, skyBase(.15) * mix(.8, 1.2, puff), uSky.w * .7) + vec3(.5, .55, .75) * uSky.z * puff;
				gl_FragColor = vec4(rich(c), a * .94 * (1. - uSky.y) * (1. - .5 * uSky.x));
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
			}`,
	}));
	mesh.position.copy(at); mesh.frustumCulled = false; mesh.renderOrder = -5; return mesh;
}
