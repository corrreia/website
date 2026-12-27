import { CanvasTexture, Mesh, PlaneGeometry, ShaderMaterial, SRGBColorSpace, Vector3, type IUniform } from "three";
import { REELS, SHAPES, lisbon, stage } from "../vfd/films";
import { dotsFor } from "../vfd/font";
import { SKY } from "./glsl";
import { LOGO, THEMES } from "./omarchy";

type Pen = CanvasRenderingContext2D;
const SANS = "'Hubot Sans Variable', sans-serif", MONO = "ui-monospace, 'JetBrains Mono', Menlo, 'Liberation Mono', monospace";
/** A canvas that glows, and stays out of the baked light. */
export class Panel {
	readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
	private readonly pen: Pen; private readonly texture: CanvasTexture; private last = -1;
	constructor(readonly name: string, w: number, h: number, readonly px: number, readonly every: number, private readonly paint: (c: Pen, w: number, h: number, t: number) => void, sky: Record<string, IUniform>) {
		const canvas = document.createElement("canvas"); canvas.width = px; canvas.height = Math.round((px * h) / w);
		this.pen = canvas.getContext("2d")!; this.texture = new CanvasTexture(canvas); this.texture.colorSpace = SRGBColorSpace; this.texture.anisotropy = 8;
		this.mesh = new Mesh(new PlaneGeometry(w, h), new ShaderMaterial({
			uniforms: { map: { value: this.texture }, uPower: { value: 1 }, ...sky },
			vertexShader: `varying vec2 vUv; varying vec3 vAt; void main() { vUv = uv; vAt = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
			fragmentShader: `uniform sampler2D map; uniform float uPower; varying vec3 vAt; varying vec2 vUv; ${SKY} void main() { vec3 c = texture2D(map, vUv).rgb * uPower * (1.05 * uTime3.x + .85 * uTime3.y + .72 * uTime3.z), way = vAt - cameraPosition;
				gl_FragColor = vec4(haze(c, normalize(way), length(way)), 1.);
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
			}`,
		}));
	}
	draw(t: number, now = false) { if (!now && t - this.last < this.every) return; this.last = t; const { canvas } = this.pen; this.paint(this.pen, canvas.width, canvas.height, t); this.texture.needsUpdate = true; }
	set power(v: number) { this.mesh.material.uniforms.uPower!.value = v; }
	seen(eye: Vector3) { return this.mesh.getWorldPosition(new Vector3()).distanceTo(eye); }
}

const box = (c: Pen, x: number, y: number, w: number, h: number, color: string, r = 0) => { c.fillStyle = color; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
const text = (c: Pen, s: string, x: number, y: number, color: string, font: string, align: CanvasTextAlign = "left") => { c.fillStyle = color; c.font = font; c.textAlign = align; c.fillText(s, x, y); };

// ---------------------------------------------------------------- the desktop
export const desk = { theme: 0, space: 1, saved: 1e9, kills: 23, at: 0 };
export const themes = Object.keys(THEMES);
export const accent = () => THEMES[themes[desk.theme % themes.length]!]![4]!;
const PLUGIN = [
	["use ", "csrs::prelude::*;"], [""], ["plugin! ", "{ name: \"Hello\" }"], [""], ["#[action", "(title = \"Hello\")]"], ["fn ", "hello(ctx: &mut Ctx,"], ["", "         name: Option<String>)"], ["", "         -> Outcome {"], ["    let ", "who = name"], ["", "        .or_else(|| ctx.caller()"], ["", "            .player()"], ["", "            .map(|p| p.name()))"], ["", "        .unwrap_or_else("], ["", "            || \"console\".into());"], ["    Outcome", "::ok(format!("], ["", "        \"Hello, {who}!\"))"], ["", "}"],
];
export function paintDesk(c: Pen, w: number, h: number, t: number) {
	const name = themes[desk.theme % themes.length]!, p = THEMES[name]!, [bg, light, fg, dim, main, red, green, yellow, blue, pink, cyan] = p as [string, string, string, string, string, string, string, string, string, string, string];
	const u = w / 1280, m = (s: number) => `500 ${s * u}px ${MONO}`; c.setTransform(1, 0, 0, 1, 0, 0);
	// Wallpaper: the coast outside, in the colours of the theme.
	const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, bg); g.addColorStop(1, light); c.fillStyle = g; c.fillRect(0, 0, w, h);
	c.globalAlpha = 0.8; c.fillStyle = main; c.beginPath(); c.arc(w * 0.7, h * 0.5, h * 0.16, 0, 7); c.fill(); c.globalAlpha = 1;
	[blue, pink, dim].forEach((color, i) => { c.globalAlpha = 0.5; c.fillStyle = color; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 20) c.lineTo(x, h * (0.62 + i * 0.12) + Math.sin(x / (90 * u) + i * 2 + t * 0.15) * 16 * u); c.lineTo(w, h); c.fill(); }); c.globalAlpha = 1;
	c.fillStyle = bg; c.fillRect(0, 0, w, 30 * u); const space = desk.space === 2 ? 2 : 1;
	for (let i = 1; i <= 4; i++) text(c, i === space ? "■" : String(i), (24 + i * 24) * u, 21 * u, i === space ? main : fg, m(14), "center");
	text(c, lisbon({ weekday: "long", hour: "2-digit", minute: "2-digit" }), w / 2, 21 * u, fg, m(14), "center"); text(c, name, w - 20 * u, 21 * u, dim, m(14), "right");
	const win = (x: number, y: number, W: number, H: number, on: boolean) => { c.globalAlpha = 0.93; box(c, x * u, y * u, W * u, H * u, bg); c.globalAlpha = 1; c.strokeStyle = on ? main : dim; c.lineWidth = 2.5 * u; c.strokeRect(x * u, y * u, W * u, H * u); };
	if (desk.space === 2) return game(c, w, h, u, t, main);
	win(12, 42, 740, 666, true); win(764, 42, 504, 326, false); win(764, 380, 504, 328, false);
	// The logo, block by block.
	const cw = 8.6 * u, ch = 15.4 * u; c.fillStyle = main;
	LOGO.forEach((line, y) => [...line].forEach((k, x) => { const X = 34 * u + x * cw, Y = 72 * u + y * ch; if (k === "█") c.fillRect(X, Y, cw + 0.6, ch + 0.6); if (k === "▀") c.fillRect(X, Y, cw + 0.6, ch / 2); if (k === "▄") c.fillRect(X, Y + ch / 2, cw + 0.6, ch / 2 + 0.6); }));
	const facts = [["OS", "Omarchy", red], ["WM", "Hyprland", yellow], ["Theme", name, green], ["Terminal", "yes, please", cyan], ["Mouse", "over there somewhere", blue]] as const;
	facts.forEach(([k, v, color], i) => { text(c, k, 40 * u, (285 + i * 34) * u, color, m(21)); text(c, v, 190 * u, (285 + i * 34) * u, fg, m(21)); });
	[red, yellow, green, cyan, blue, pink].forEach((color, i) => box(c, (40 + i * 44) * u, 462 * u, 34 * u, 22 * u, color));
	text(c, "~ ❯", 40 * u, 550 * u, main, m(21)); const line = "omarchy theme next", n = Math.floor((t * 5) % 40); text(c, line.slice(0, n), 92 * u, 550 * u, fg, m(21)); if (t % 1 < 0.6) box(c, (94 + Math.min(n, line.length) * 12.7) * u, 532 * u, 11 * u, 23 * u, fg);
	text(c, "Click the screen for the next theme", 40 * u, 680 * u, dim, m(17));
	PLUGIN.slice(0, 13).forEach(([a, b], i) => { text(c, String(i + 1), 800 * u, (72 + i * 22.5) * u, dim, m(15), "right"); text(c, a!, 816 * u, (72 + i * 22.5) * u, pink, m(15)); text(c, b ?? "", (816 + a!.length * 9.05) * u, (72 + i * 22.5) * u, i % 4 === 2 ? green : fg, m(15)); });
	for (let i = 0; i < 60; i++) { const v = 0.35 + 0.3 * Math.sin(i * 0.35 + t * 1.3) + 0.25 * Math.sin(i * 0.9 - t * 0.8), H = Math.max(0.04, v) * 150; box(c, (782 + i * 7.9) * u, (572 - H) * u, 5.6 * u, H * u, v > 0.7 ? red : v > 0.42 ? yellow : green); }
	["cpu", "mem", "net"].forEach((k, i) => { const v = 0.3 + 0.25 * Math.sin(t * (0.5 + i * 0.3) + i * 2) + i * 0.08; text(c, k, 784 * u, (614 + i * 32) * u, fg, m(16)); box(c, 836 * u, (601 + i * 32) * u, 410 * u, 14 * u, light); box(c, 836 * u, (601 + i * 32) * u, 410 * v * u, 14 * u, [cyan, pink, blue][i]!); });
	if (desk.space === 3) speaker(c, u, t, p as string[], main);
}
/** Speaker Mode, where it lives: a card under the bar. */
function speaker(c: Pen, u: number, t: number, p: string[], main: string) {
	const on = music.on > 0, X = 640, Y = 44, W = 624, H = 330, f = (n: number, k = 500) => `${k} ${n * u}px ${SANS}`; c.fillStyle = "#0006"; c.fillRect(0, 30 * u, c.canvas.width, c.canvas.height);
	box(c, X * u, Y * u, W * u, H * u, p[0]!); c.strokeStyle = main; c.lineWidth = 2.5 * u; c.strokeRect(X * u, Y * u, W * u, H * u);
	c.save(); c.beginPath(); c.rect((X + 24) * u, (Y + 24) * u, 190 * u, 190 * u); c.clip(); c.fillStyle = "#edae49"; c.fillRect((X + 24) * u, (Y + 24) * u, 190 * u, 190 * u); c.translate((X + 119) * u, (Y + 119) * u); c.rotate(on ? t * 0.9 : 0.4); ["#d1495b", "#00798c", "#30638e", "#edae49", "#003d5b"].forEach((color, i) => { c.fillStyle = color; c.beginPath(); c.arc(0, 0, (88 - i * 17) * u, 0, i % 2 ? 4.4 : 7); c.fill(); }); c.restore();
	text(c, "Speaker Mode", (X + 240) * u, (Y + 52) * u, p[3]!, f(21)); text(c, on ? "Your phone is playing" : "Waiting for your phone", (X + 240) * u, (Y + 92) * u, p[2]!, f(31, 650));
	for (let i = 0; i < 30; i++) { const v = on ? 0.16 + 0.84 * Math.abs(Math.sin(t * (3 + ((i * 7) % 5)) + i * 1.7)) : 0.07; box(c, (X + 240 + i * 11.6) * u, (Y + 206 - v * 84) * u, 7 * u, v * 84 * u, i / 30 < 0.6 ? main : p[3]!, 2 * u); }
	box(c, (X + 24) * u, (Y + 240) * u, (W - 48) * u, 6 * u, p[1]!, 3 * u); box(c, (X + 24) * u, (Y + 240) * u, (W - 48) * (on ? 1 - music.on / 14 : 0.02) * u, 6 * u, main, 3 * u);
	const y = (Y + 288) * u, m = (X + W / 2) * u, k = 13 * u, tri = (x: number, d: number) => { c.beginPath(); c.moveTo(x - d * k * 0.8, y - k); c.lineTo(x + d * k * 0.9, y); c.lineTo(x - d * k * 0.8, y + k); c.fill(); }; c.fillStyle = p[2]!;
	tri(m - 92 * u, -1); c.fillRect(m - 108 * u, y - k, 4 * u, k * 2); tri(m + 92 * u, 1); c.fillRect(m + 104 * u, y - k, 4 * u, k * 2); if (on) { c.fillRect(m - k * 0.8, y - k * 1.1, k * 0.55, k * 2.2); c.fillRect(m + k * 0.25, y - k * 1.1, k * 0.55, k * 2.2); } else tri(m, 1.2);
}
function game(c: Pen, w: number, h: number, u: number, t: number, main: string) {
	// A dusty street, somewhere everybody has been.
	const y0 = 30 * u, H = h - y0, sway = Math.sin(t * 0.9) * 8 * u, bob = Math.abs(Math.sin(t * 3.1)) * 3 * u; c.save(); c.beginPath(); c.rect(0, y0, w, H); c.clip();
	const q = (points: number[], color: string) => { c.fillStyle = color; c.beginPath(); for (let i = 0; i < points.length; i += 2) c.lineTo(points[i]! * u + sway, points[i + 1]! * u + bob); c.fill(); };
	const s = c.createLinearGradient(0, y0, 0, h * 0.6); s.addColorStop(0, "#8fc0e6"); s.addColorStop(1, "#f3e2b8"); c.fillStyle = s; c.fillRect(0, y0, w, H);
	q([-40, 420, 1320, 420, 1320, 760, -40, 760], "#cfa766"); q([520, 400, 760, 400, 1320, 760, -40, 760], "#dcb878");
	q([-40, -20, 470, 210, 470, 440, -40, 640], "#c9985a"); q([-40, -20, 470, 210, 470, 232, -40, 40], "#a87840"); q([1320, -60, 830, 200, 830, 440, 1320, 660], "#dfb478"); q([1320, -60, 830, 200, 830, 222, 1320, 0], "#b98a4e");
	q([470, 250, 830, 250, 830, 425, 470, 425], "#e5c083"); q([575, 300, 575, 425, 725, 425, 725, 300, 700, 272, 650, 262, 600, 272], "#5d4326"); q([590, 305, 590, 425, 710, 425, 710, 305, 690, 284, 650, 276, 610, 284], "#f0d59c");
	q([90, 190, 210, 240, 210, 380, 90, 400], "#6b4a28"); q([300, 285, 370, 300, 370, 395, 300, 410], "#6b4a28"); q([960, 240, 1080, 190, 1080, 420, 960, 400], "#7a5632");
	q([830, 430, 990, 430, 1010, 600, 830, 580], "#8a6236"); q([830, 430, 930, 410, 1070, 412, 990, 430], "#b98850"); q([990, 430, 1070, 412, 1088, 560, 1010, 600], "#6e4c28"); c.strokeStyle = "#5b3f20"; c.lineWidth = 5 * u; c.beginPath(); c.moveTo(835 * u + sway, 435 * u + bob); c.lineTo(1004 * u + sway, 594 * u + bob); c.stroke();
	q([760, 760, 800, 610, 860, 560, 900, 575, 1000, 760], "#2d2f33"); q([800, 612, 690, 505, 700, 494, 830, 585], "#1d1f22"); q([690, 505, 640, 460, 646, 453, 702, 496], "#131416"); q([890, 600, 1010, 640, 1160, 760, 960, 760], "#c79a72");
	c.restore();
	c.strokeStyle = "#3dff6e"; c.lineWidth = 3 * u; for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) { c.beginPath(); c.moveTo(w / 2 + x * 7 * u, h / 2 + y * 7 * u); c.lineTo(w / 2 + x * 19 * u, h / 2 + y * 19 * u); c.stroke(); }
	const bold = (n: number) => `650 ${n * u}px ${SANS}`; box(c, 520 * u, 42 * u, 240 * u, 50 * u, "#0b0d10cc", 5 * u); text(c, "7", 555 * u, 77 * u, "#8ec5ff", bold(28), "center"); text(c, "1:24", 640 * u, 77 * u, "#fff", bold(26), "center"); text(c, "4", 725 * u, 77 * u, "#ffd27d", bold(28), "center");
	box(c, 24 * u, 640 * u, 250 * u, 56 * u, "#0b0d10aa", 5 * u); text(c, "✚ 100", 44 * u, 678 * u, "#fff", bold(27)); text(c, "⛨ 100", 160 * u, 678 * u, "#fff", bold(27)); box(c, 1056 * u, 640 * u, 200 * u, 56 * u, "#0b0d10aa", 5 * u); text(c, "30 / 90", 1156 * u, 678 * u, "#fff", bold(27), "center");
	// csrs, at work.
	const k = desk.saved, note = k < 1.6 ? "hello/plugin.rs saved, compiling" : k < 5 ? "Hello reloaded, nobody was kicked" : "Plugin loaded: Hello"; box(c, 880 * u, 108 * u, 376 * u, 92 * u, "#0b0d10d9", 6 * u); text(c, "csrs", 900 * u, 142 * u, main, bold(23)); text(c, note, 900 * u, 176 * u, "#fff", `500 ${19 * u}px ${SANS}`);
	if (k < 1.6) box(c, 880 * u, 194 * u, (376 * k) / 1.6 * u, 6 * u, main); text(c, `${desk.kills} kills, still counted`, 40 * u, 125 * u, "#ffffffdd", bold(20));
}
export function paintSide(c: Pen, w: number, h: number, t: number) {
	const p = THEMES[themes[desk.theme % themes.length]!]!, u = w / 460, f = `500 ${15.6 * u}px ${MONO}`; c.fillStyle = p[0]!; c.fillRect(0, 0, w, h); c.fillStyle = p[1]!; c.fillRect(0, 0, w, 34 * u); text(c, "plugins/hello/plugin.rs", 16 * u, 23 * u, p[2]!, f);
	PLUGIN.forEach(([a, b], i) => { const y = (70 + i * 27) * u; text(c, String(i + 1), 34 * u, y, p[3]!, f, "right"); text(c, a!, 48 * u, y, p[9]!, f); text(c, b ?? "", (48 + a!.length * 9.4) * u, y, i % 4 === 2 ? p[6]! : p[2]!, f); });
	c.fillStyle = p[1]!; c.fillRect(0, h * 0.7, w, h * 0.3); ["cargo watch", "Compiling hello", "Loaded in 1.2 s"].forEach((s, i) => { if (t % 9 > i * 1.2) text(c, s, 18 * u, h * 0.7 + (36 + i * 28) * u, i === 2 ? p[6]! : p[2]!, f); });
}

// ---------------------------------------------------------------- the rack's own screen
const SERVICES = "proxmox truenas portainer home-assistant unifi adguard jellyfin immich audiobookshelf kavita komga sonarr radarr lidarr prowlarr seerr overseerr frigate grafana authentik karakeep speedtest-tracker".split(" ");
const GUESTS: [string, string][] = [["csserver", "Counter-Strike 2, on csrs"], ["jellyfin", "films"], ["monitoring", "Grafana"], ["homelab-agent", "all of it, for AI agents"], ["netbox", "what is plugged into what"], ["pocketid", "passkeys"], ["glance", "the start page"], ["playground", "whatever this week is"], ["celeiro 1 to 4", "asleep until the next test"]];
export function paintHl(c: Pen, w: number, h: number, t: number) {
	const u = w / 800, f = (n: number) => `500 ${n * u}px ${MONO}`; c.fillStyle = "#0d1518"; c.fillRect(0, 0, w, h); if (t % 28 > 14) {
		text(c, "$ hl proxmox guests", 26 * u, 46 * u, "#7ff0c8", f(25));
		GUESTS.forEach(([s, what], i) => { if (t % 14 < i * 0.12) return; const y = (92 + i * 38) * u; box(c, 26 * u, y - 13 * u, 11 * u, 11 * u, "#7ff0c8", 6 * u); text(c, s, 50 * u, y, "#d6e6e2", f(23)); text(c, what, 330 * u, y, "#7d9a94", f(21)); });
		return;
	}
	text(c, "$ hl services", 26 * u, 46 * u, "#7ff0c8", f(25));
	SERVICES.forEach((s, i) => { if (t % 14 < i * 0.12) return; const x = (26 + (i % 2) * 390) * u, y = (88 + Math.floor(i / 2) * 32) * u; box(c, x, y - 13 * u, 11 * u, 11 * u, "#7ff0c8", 6 * u); text(c, s, x + 24 * u, y, "#d6e6e2", f(23)); });
	text(c, "22 services, one command", 26 * u, 456 * u, "#7d9a94", f(21));
}

// ---------------------------------------------------------------- small things
export const reel = { at: 0, step: 0 };
const films = [...REELS.home!, ...REELS.vfd!];
export function paintVfd(c: Pen, w: number, h: number) {
	const film = films[reel.at % films.length]!, page = stage(); film.paint(page, reel.step); if (++reel.step >= film.length) { reel.step = 0; reel.at++; }
	c.fillStyle = "#050d0c"; c.fillRect(0, 0, w, h); const u = w / 960;
	page.forEach((line: string[], y: number) => line.forEach((char, x) => { const dots = dotsFor(char, SHAPES), left = 78 + x * 41.2, top = [46, 130, 283, 367][y]!; for (let i = 0; i < 35; i++) { c.fillStyle = dots[i] ? "#8dffe6" : "#0c1b18"; c.fillRect((left + (i % 5) * 6.7) * u, (top + Math.floor(i / 5) * 10.2) * u, 5.5 * u, 8.6 * u); } }));
}
export const music = { on: 0 };
export const media = { on: 0 };
// Films anybody may show: the ones the Blender Foundation gives away.
const FILMS: [string, string, string, number][] = [["Sintel", "#c9d8e4", "#4c6a85", 0.62], ["Tears of Steel", "#e08a4a", "#3a2230", 0.3], ["Spring", "#f0b46a", "#4f7a52", 0.85], ["Cosmos Laundromat", "#8fd0c8", "#375a7a", 0.14], ["Agent 327", "#d9483b", "#2b1a2e", 0.5]];
let picture: HTMLImageElement | null = null, shown = "";
/** media-poc, in its own colours. What is on is the house, seen from the sea. */
export function paintTv(c: Pen, w: number, h: number, t: number) {
	const u = w / 1000, H = h / u, f = (n: number, k = 500) => `${k} ${n * u}px ${SANS}`, amber = "#e5a13a", ink = "#ececee", dim = "#9aa0aa", light = document.documentElement.dataset.light ?? "day"; c.fillStyle = "#0d0f12"; c.fillRect(0, 0, w, h);
	if (shown !== light) { shown = light; const next = new Image(); next.onload = () => { picture = next; }; next.src = `/img/house-${light}.webp`; }
	const still = (x: number, y: number, W: number, h2: number, zoom: number, pan: number) => { if (!picture) return; const k = Math.max((W * u) / picture.width, (h2 * u) / picture.height) * zoom, pw = picture.width * k, ph = picture.height * k; c.save(); c.beginPath(); c.rect(x * u, y * u, W * u, h2 * u); c.clip(); c.drawImage(picture, x * u - (pw - W * u) * pan, y * u - (ph - h2 * u) * 0.55, pw, ph); c.restore(); };
	const logo = (x: number, y: number, s: number) => { box(c, x * u, y * u, s * u, s * u, amber, s * 0.22 * u); c.fillStyle = "#0d0f12"; c.beginPath(); c.moveTo((x + s * 0.375) * u, (y + s * 0.28) * u); c.lineTo((x + s * 0.72) * u, (y + s * 0.5) * u); c.lineTo((x + s * 0.375) * u, (y + s * 0.72) * u); c.fill(); };
	if (media.on > 0) {
		still(0, 0, 1000, H, 1.35, 0.5 + 0.5 * Math.sin(t * 0.12)); const g = c.createLinearGradient(0, h * 0.68, 0, h); g.addColorStop(0, "#0000"); g.addColorStop(1, "#000c"); c.fillStyle = g; c.fillRect(0, h * 0.68, w, h);
		logo(36, 32, 40); text(c, "This house", 40 * u, (H - 74) * u, "#fff", f(38, 650)); box(c, 40 * u, (H - 44) * u, 920 * u, 7 * u, "#fff4", 4 * u); const k = 1 - media.on / 90; box(c, 40 * u, (H - 44) * u, 920 * k * u, 7 * u, amber, 4 * u); return;
	}
	still(300, 0, 700, 330, 1.1, 0.6); const g = c.createLinearGradient(300 * u, 0, 720 * u, 0); g.addColorStop(0, "#0d0f12"); g.addColorStop(1, "#0d0f1200"); c.fillStyle = g; c.fillRect(299 * u, 0, 422 * u, 330 * u); const d = c.createLinearGradient(0, 220 * u, 0, 331 * u); d.addColorStop(0, "#0d0f1200"); d.addColorStop(1, "#0d0f12"); c.fillStyle = d; c.fillRect(0, 220 * u, w, 112 * u);
	logo(36, 26, 38); ["Films", "Series", "Music", "Live TV"].forEach((s, i) => text(c, s, (100 + i * 92) * u, 52 * u, i ? "#c5c9d0" : ink, f(20, i ? 500 : 650)));
	text(c, "This house", 36 * u, 168 * u, ink, f(58, 680)); text(c, "Live, from the sea", 38 * u, 204 * u, dim, f(22)); box(c, 36 * u, 232 * u, 126 * u, 46 * u, amber, 10 * u); text(c, "Watch", 99 * u, 262 * u, "#17120a", f(22, 650), "center");
	text(c, "Continue watching", 36 * u, 352 * u, ink, f(24, 620));
	FILMS.forEach(([name, a, b, done], i) => { const x = 36 + i * 190, y = 370, W = 176, q = H - y - 34; const sky = c.createLinearGradient(0, y * u, 0, (y + q) * u); sky.addColorStop(0, a); sky.addColorStop(1, b); c.save(); c.beginPath(); c.roundRect(x * u, y * u, W * u, q * u, 10 * u); c.clip(); c.fillStyle = sky; c.fillRect(x * u, y * u, W * u, q * u); c.fillStyle = b; c.beginPath(); c.moveTo(x * u, (y + q) * u); for (let k = 0; k <= 8; k++) c.lineTo((x + (W * k) / 8) * u, (y + q * (0.62 + 0.2 * Math.sin(k * 1.7 + i * 2.1))) * u); c.lineTo((x + W) * u, (y + q) * u); c.fill(); c.globalAlpha = 0.85; c.fillStyle = a; c.beginPath(); c.arc((x + W * (0.3 + 0.1 * i)) * u, (y + q * 0.34) * u, (14 + i * 3) * u, 0, 7); c.fill(); c.globalAlpha = 1; box(c, x * u, (y + q - 7) * u, W * done * u, 7 * u, amber); c.restore(); text(c, name, (x + 2) * u, (H - 10) * u, dim, f(16)); });
}
export function paintScope(c: Pen, w: number, h: number, t: number) {
	c.fillStyle = "#04140f"; c.fillRect(0, 0, w, h); c.strokeStyle = "#12382c"; c.lineWidth = 1; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo((i * w) / 8, 0); c.lineTo((i * w) / 8, h); c.moveTo(0, (i * h) / 6); c.lineTo(w, (i * h) / 6); c.stroke(); }
	c.strokeStyle = "#7dffb0"; c.lineWidth = 3; c.beginPath(); for (let x = 0; x <= w; x += 3) c.lineTo(x, h / 2 + Math.sin(x * 0.045 + t * 5) * h * 0.22 * (1 + 0.5 * Math.sin(x * 0.012 - t))); c.stroke();
}
export function paintPhone(rooms: () => { name: string; on: boolean; color: string }[]) {
	return (c: Pen, w: number, h: number) => {
		const u = w / 360; c.fillStyle = "#0e1624"; c.fillRect(0, 0, w, h); text(c, lisbon({ hour: "2-digit", minute: "2-digit" }), 26 * u, 40 * u, "#fff", `600 ${17 * u}px ${SANS}`); text(c, "Home", 26 * u, 110 * u, "#fff", `650 ${46 * u}px ${SANS}`);
		rooms().slice(0, 7).forEach((r, i) => { const y = (140 + i * 80) * u; box(c, 18 * u, y, w - 36 * u, 68 * u, r.on ? "#24344f" : "#162033", 18 * u); c.fillStyle = r.on ? r.color : "#3a4a63"; c.beginPath(); c.arc(54 * u, y + 34 * u, 14 * u, 0, 7); c.fill(); text(c, r.name, 84 * u, y + 42 * u, "#fff", `550 ${22 * u}px ${SANS}`); box(c, w - 84 * u, y + 20 * u, 48 * u, 28 * u, r.on ? "#54d18c" : "#3a4a63", 14 * u); c.fillStyle = "#fff"; c.beginPath(); c.arc(w - (r.on ? 50 : 70) * u, y + 34 * u, 11 * u, 0, 7); c.fill(); });
	};
}
