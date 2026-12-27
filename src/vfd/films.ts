import { ART, FILMS as HIS, LENGTH, piece, put, stage } from "./scenes.js";

/**
 * A film paints four lines of twenty characters for step `s`; four steps make a second. Lines 0 and 1 are the upper
 * display, 2 and 3 the lower one. The hardware's rule holds here too: at most nine shapes of our own per display.
 * `still` is the step shown to people who asked for less motion.
 */
export type Canvas = string[][];
export interface Film { paint: (c: Canvas, s: number) => void; length: number; still: number }

const film = (length: number, still: number, paint: Film["paint"]): Film => ({ length, still, paint });
const middle = (text: string) => Math.floor((20 - text.length) / 2);
const centre = (c: Canvas, y: number, text: string) => put(c, middle(text), y, text);
const right = (c: Canvas, y: number, text: string) => put(c, 20 - text.length, y, text);
const typed = (text: string, s: number, speed = 3) => text.slice(0, Math.max(0, Math.floor(s * speed)));
const LEVELS = [" ", "_", "▂", "▄", "▆", "█"];

export const lisbon = (options: Intl.DateTimeFormatOptions) =>
	new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Lisbon", ...options }).format(new Date());

// ---------------------------------------------------------------- what the real one says when it gets power
const BOOT = [["VFD EEPROM : OK", "PASST: None"], ["Firmware Ver: 8.2", "RS232: 9600,n,8,1"], ["Command: EPSON", "Char: U.S.A/EUROPE"]];
const boot = film(16, 15, (c, s) => {
	[s - 1, s - 2].forEach((t, k) => {
		const page = BOOT[Math.floor(t / 4)];
		if (t >= 0 && page) page.forEach((line, y) => put(c, 0, k * 2 + y, line));
	});
});

const name = film(44, 20, (c, s) => {
	centre(c, 0, typed("TOMÁS CORREIA", s, 2));
	if (s > 7) centre(c, 1, "Portugal");
	if (s > 9) centre(c, 2, lisbon({ hour: "2-digit", minute: "2-digit", second: "2-digit" }));
	if (s > 10) centre(c, 3, lisbon({ weekday: "long", day: "numeric", month: "short" }).replace(",", "").toUpperCase());
});

// ---------------------------------------------------------------- open-data.pt, live
interface Live { at: string; rows: [string, string][] }
let live: Live | null = null;
let asked = false;
async function ask() {
	if (asked) return;
	asked = true;
	const get = async (path: string) => {
		const response = await fetch(`https://open-data.pt/api/products/${path}`, { signal: AbortSignal.timeout(8000) });
		if (!response.ok) throw new Error(String(response.status));
		return (await response.json()).data as Record<string, any>[];
	};
	const results = await Promise.allSettled([
		get("carris-fleet-summary/records").then((d) => ["Buses out", String(d.find((r) => r.id === "all")!.activeVehicles)]),
		get("ren-renewables-share-series/series?seriesKey=consumption&limit=1").then((d) => ["Grid MW", String(Math.round(d[0]!.value))]),
		get("ipma-stations-latest/records?where=stationId:1200535").then((d) => ["Lisbon °C", Number(d[0]!.temperature).toFixed(1)]),
	]);
	const rows = results.flatMap((r) => (r.status === "fulfilled" && !/NaN|undefined/.test(r.value[1]!) ? [r.value as [string, string]] : []));
	live = { at: lisbon({ hour: "2-digit", minute: "2-digit" }), rows };
}
const opendata = film(400, 40, (c, s) => {
	void ask();
	if (!live) {
		put(c, 0, 0, "open-data.pt");
		put(c, 0, 1, `GET /api${".".repeat(s % 4)}`);
		return;
	}
	if (!live.rows.length) {
		put(c, 0, 0, "open-data.pt");
		put(c, 0, 1, "no answer right now");
		return;
	}
	put(c, 0, 0, "Portugal now");
	right(c, 0, live.at);
	live.rows.forEach(([label, value], i) => {
		if (s < 4 + i * 3) return;
		put(c, 0, i + 1, label);
		// Digits roll until they settle.
		right(c, i + 1, [...value].map((d, k) => (/\d/.test(d) && s < 9 + i * 3 + k ? String((s * 7 + k * 3) % 10) : d)).join(""));
	});
});

// ---------------------------------------------------------------- celeiro: a node dies, the object moves, nothing is lost
const NODE = piece("nodes", ["#####", "#...#", "#...#", "#...#", "#...#", "#...#", "#####"]);
const HOME = piece("nodes", ["#####", "#...#", "#.#.#", "#####", "#.#.#", "#...#", "#####"]);
const celeiro = film(96, 20, (c, s) => {
	const round = Math.floor(s / 48), t = s % 48, killed = [1, 2][round % 2]!, next = [2, 1][round % 2]!;
	const dead = t >= 16 && t < 40, moved = t >= 24;
	[0, 1, 2, 3].forEach((n) => {
		const x = 2 + n * 5, down = n === killed && dead;
		put(c, x, 0, down ? (t < 19 ? "▒" : "░") : n === (moved ? next : killed) ? HOME : NODE);
		put(c, x - 1, 1, down ? "---" : `n-${n + 1}`);
	});
	const paused = Math.max(0, Math.min(t, 24) - 16);
	put(c, 0, 2, t < 14 ? "one object, 4 nodes" : t < 24 ? `$ kill -9 n-${killed + 1}` : t < 40 ? `moved to n-${next + 1}` : "back in the cluster");
	put(c, 0, 3, `writes ${1200 + (s - paused - round * 8) * 3}`);
	right(c, 3, "lost 0");
});

// ---------------------------------------------------------------- csrs: save the file, the match goes on
const csrs = film(72, 50, (c, s) => {
	const t = s % 72, clock = 115 - Math.floor(s / 4);
	put(c, 0, 0, "CT 7");
	centre(c, 0, `${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, "0")}`);
	right(c, 0, "4 T");
	put(c, 0, 1, "♥ 100");
	right(c, 1, "K 23  D 11");
	if (t < 12) put(c, 0, 2, `vim slay.rs${s % 2 ? "_" : ""}`);
	else if (t < 36) {
		put(c, 0, 2, "saved, building");
		put(c, 0, 3, "█".repeat(Math.min(20, Math.floor((t - 12) * 0.9))));
	} else {
		put(c, 0, 2, "slay.rs reloaded");
		if (t > 39) put(c, 0, 3, "state kept");
	}
});

// ---------------------------------------------------------------- hl: one command, every box in the house
const SERVICES = ["proxmox", "truenas", "portainer", "home-assistant", "unifi", "adguard", "jellyfin", "immich", "audiobookshelf", "kavita", "komga", "sonarr", "radarr", "lidarr", "prowlarr", "seerr", "overseerr", "frigate", "grafana", "authentik", "karakeep", "speedtest-tracker"];
const hl = film(110, 60, (c, s) => {
	put(c, 0, 0, typed("$ hl services", s, 1.6));
	const n = Math.floor((s - 12) / 3);
	if (n < 0) return;
	for (let y = 1; y < 4; y++) {
		const at = Math.min(n, SERVICES.length + 1) - 3 + y;
		const service = SERVICES[at];
		if (service) {
			put(c, 0, y, service.slice(0, 17));
			right(c, y, "✓");
		} else if (at === SERVICES.length) put(c, 0, y, `${SERVICES.length} services, one CLI`);
	}
});

// ---------------------------------------------------------------- Home Assistant: the house goes up to the cloud
const ROOF = ["....#", "...##", "..###", ".####", "#####", ".####", ".####"], WALL = [".####", ".####", ".##..", ".##..", ".##..", ".##..", ".##.."];
const HOUSE = [[piece("home", ROOF), piece("home", ROOF.map((r) => [...r].reverse().join("")))], [piece("home low", WALL), piece("home low", WALL.map((r) => [...r].reverse().join("")))]];
const CLOUD = [piece("home", ["...##", "..###", ".####", "#####", "#####", "#####", ".####"]), piece("home", ["#....", "###..", "####.", "#####", "#####", "#####", "####."])];
const backup = film(80, 40, (c, s) => {
	put(c, 1, 0, HOUSE[0]!.join(""));
	put(c, 1, 1, HOUSE[1]!.join(""));
	put(c, 17, 0, CLOUD.join(""));
	put(c, 17, 1, "R2");
	const part = Math.min(1, Math.max(0, (s - 6) / 56));
	if (part < 1 && s > 5) for (let x = 4; x < 16; x++) if ((x - s + 400) % 4 === 0) put(c, x, 0, "■");
	put(c, 0, 2, part < 1 ? "backup.tar" : "backup complete");
	right(c, 2, `${Math.round(part * 100)}%`);
	put(c, 0, 3, "█".repeat(Math.floor(part * 20)));
});

// ---------------------------------------------------------------- speaker mode: made-up music, honest about it
const speaker = film(240, 33, (c, s) => {
	put(c, 0, 0, "♪ phone connected");
	right(c, 0, s % 8 < 4 ? "■" : " ");
	put(c, 0, 1, "volume");
	const volume = 6 + Math.round(3 * Math.sin(s / 11));
	put(c, 8, 1, "▌".repeat(volume));
	for (let x = 0; x < 20; x++) {
		const h = Math.abs(Math.sin(s * 0.9 + x * 1.7) * Math.cos(s * 0.37 - x * 0.6)) * (1.15 - x / 34) * 10;
		const low = Math.min(5, Math.round(h)), high = Math.min(5, Math.max(0, Math.round(h) - 5));
		c[3]![x] = LEVELS[Math.max(1, low)]!;
		if (high) c[2]![x] = LEVELS[high]!;
	}
});

// ---------------------------------------------------------------- the bot that disagrees
const QUARREL = [["Nice website.", "It really is not."], ["The sky is blue.", "Only when it's up."], ["You are a bot.", "Prove it."], ["Fine, you win.", "I disagree."]];
const disagree = film(QUARREL.length * 26, 20, (c, s) => {
	const t = s % 26, [you, bot] = QUARREL[Math.floor(s / 26) % QUARREL.length]!;
	put(c, 0, 0, "you");
	put(c, 0, 1, typed(you!, t, 2));
	if (t > 11) right(c, 2, "bot");
	if (t > 12) right(c, 3, bot!);
});

// ---------------------------------------------------------------- the MEO outage: his own measurements, replayed
// Blocks of MEO's home network answering pings, every ten minutes from 15:00 on 14 September 2026 (IODA, AS3243).
const PINGS = [5938, 5933, 5930, 5933, 5933, 5923, 5928, 5930, 5933, 5932, 5932, 5937, 5933, 5930, 5287, 2905, 1670, 1039, 368, 817, 524, 3957, 5467, 5648, 5834, 5917, 5932, 5939, 5936, 5941, 5939, 5946, 5944, 5942, 5947, 5944];
const outage = film(120, 58, (c, s) => {
	const i = Math.min(PINGS.length - 1, Math.max(0, Math.floor((s - 4) / 2.6)));
	const minutes = 15 * 60 + i * 10;
	put(c, 0, 0, "MEO, 14 Sep");
	right(c, 0, `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`);
	put(c, 0, 1, `${PINGS[i]} up`);
	const lost = Math.round((1 - PINGS[i]! / 5938) * 1000) / 10;
	right(c, 1, lost > 1 ? `-${lost.toFixed(1)}%` : "normal");
	for (let x = 0; x < 20; x++) {
		const v = PINGS[i - 19 + x];
		if (v === undefined) continue;
		const h = Math.round((v / 5950) * 10);
		c[3]![x] = LEVELS[Math.max(1, Math.min(5, h))]!;
		if (h > 5) c[2]![x] = LEVELS[h - 5]!;
	}
});

// ---------------------------------------------------------------- Kubernetes at home: a rolling upgrade
const kubernetes = film(110, 30, (c, s) => {
	const n = Math.floor((s - 6) / 18), t = (s - 6) % 18;
	for (let i = 0; i < 5; i++) {
		const now = i === n && s >= 6;
		const char = now ? (t < 6 ? "▓" : t < 9 ? "▒" : t < 13 ? "░" : "█") : "█";
		put(c, i * 4 + 1, 0, char + char);
		put(c, i * 4 + 1, 1, `0${i + 1}`);
	}
	if (n >= 0 && n < 5) {
		put(c, 0, 2, `talos-0${n + 1}`);
		right(c, 2, t < 6 ? "draining" : t < 13 ? "rebooting" : "ready");
	} else if (n >= 5) put(c, 0, 2, "all five upgraded");
	put(c, 0, 3, "cluster still up");
});

const hello = film(60, 40, (c, s) => {
	centre(c, 0, "Say hello:");
	centre(c, 1, typed("me@tomascorreia.net", s - 3, 1.5));
	if (s > 18) centre(c, 2, "(19 characters.");
	if (s > 22) centre(c, 3, "It just fits.)");
});

const his = (key: string, still: number): Film => film(LENGTH, still, (c, s) => void (HIS as Record<string, (...args: unknown[]) => unknown>)[key]!(c, s, seed, { big: ["", ""], small: ["", ""] }));
const seed = Math.floor(Math.random() * 40);

/** What plays for each thing on the page. More than one plays in turn. */
export const REELS: Record<string, Film[]> = {
	home: [name, his("cat", 30)],
	vfd: [his("sea", 90), his("desk", 135), his("snow", 160), his("ball", 40)],
	opendata: [opendata], celeiro: [celeiro], csrs: [csrs], hl: [hl], backup: [backup], speaker: [speaker], disagree: [disagree],
	outage: [outage], kubernetes: [kubernetes], hello: [hello],
};
export const BOOTING = boot;

/** Two lines of heading and how far along you are, for a post. */
export function reading(heading: string, part: number, minutes: number): string[] {
	const words = heading.replace(/[–—]/g, "-").replace(/[“”]/g, '"').replace(/[‘’]/g, "'").split(/\s+/);
	const lines = [""];
	for (const word of words) {
		const line = lines[lines.length - 1]!;
		if (!line) lines[lines.length - 1] = word.slice(0, 20);
		else if (line.length + word.length < 20) lines[lines.length - 1] = `${line} ${word}`;
		else lines.push(word.slice(0, 20));
	}
	if (lines.length > 2) lines[1] = `${lines[1]!.slice(0, 18)}..`;
	const left = Math.ceil(minutes * (1 - part));
	return [lines[0]!, lines[1] ?? "", "█".repeat(Math.round(part * 20)).padEnd(20, "·"), `${Math.round(part * 100)}%`.padEnd(8) + (left ? `${left} min left` : "the end").padStart(12)];
}

export { stage };
export const SHAPES = ART as Record<string, string[]>;
