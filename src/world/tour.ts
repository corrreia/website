import { light } from "../lib/light";
import { live } from "../lib/live";
import type { Room, View, World } from "./world";

/** Walks the page through the model. Lives as long as the homepage is on screen. */
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;
const TIME: Record<string, number> = { day: 0, gold: 0.5, night: 1 };
const all = <T extends HTMLElement>(what: string) => [...document.querySelectorAll<T>(what)];

async function open(canvas: HTMLCanvasElement, end: AbortSignal) {
	const tip = document.querySelector<HTMLElement>("#tip")!, bar = document.querySelector<HTMLElement>("#loading")!;
	const parts = all("[data-stop]"), stops = new Set(parts.map((p) => p.dataset.stop!)), narrow = innerWidth < 800;
	const note = (id: string) => document.querySelector<HTMLElement>(`[data-stop="${id}"] [data-note]`);

	const data = live().then((now) => {
		const out = document.querySelector<HTMLElement>("[data-live]"), said: string[] = [];
		if (now.share !== undefined) said.push(`${Math.round(now.share * 100)}% renewable right now`);
		if (now.swell !== undefined) said.push(`${now.swell.toFixed(1)} m waves today`);
		if (out && said.length && !end.aborted) { out.textContent = said.join(", "); out.hidden = false; }
		return now;
	});

	let VIEWS: Record<string, View>, world: World;
	try {
		const made = await import("./world");
		VIEWS = made.VIEWS;
		[world] = await Promise.all([made.World.open(canvas, narrow, (k) => { bar.style.scale = `${k} 1`; }), document.fonts.load("600 20px 'Hubot Sans Variable'")]);
	} catch (error) {
		console.warn("The model could not start:", error);
		if (!end.aborted) { root.classList.add("flat"); root.classList.remove("tour"); }
		return;
	}
	if (end.aborted) return world.close();
	end.addEventListener("abort", () => world.close());
	void data.then((now) => world.feed(now));
	const time = () => TIME[root.dataset.light ?? "day"] ?? 0;
	world.start(time());
	world.say = (id, text) => {
		// These two say it on their own button.
		const button = document.querySelector<HTMLElement>(`[data-stop="${id}"] [data-act]`), line = note(id);
		if (button && ["speaker", "media"].includes(id)) button.textContent = text; else if (line && line.textContent !== text) line.textContent = text;
	};
	if (import.meta.env.DEV) Object.assign(window, { world, VIEWS });

	// ---------------------------------------------------------------- the phone
	const phone = () => {
		for (const row of all("[data-room]")) {
			const r = world.rooms[row.dataset.room as Room]; row.style.setProperty("--lamp", world.color(row.dataset.room as Room)); row.classList.toggle("on", r.on);
			row.querySelector("[data-switch]")!.setAttribute("aria-checked", String(r.on));
		}
		document.querySelector("[data-garage]")?.setAttribute("aria-checked", String(world.garage));
	};
	world.changed = () => { phone(); const name = Object.keys(TIME).find((k) => TIME[k] === world.time); if (name && name !== root.dataset.light) light(name); };
	phone();
	const press = (target: Element) => {
		const room = target.closest<HTMLElement>("[data-room]")?.dataset.room as Room | undefined;
		if (room && target.closest("[data-switch]")) { world.lamp(room); return true; }
		if (room && target.closest("[data-shade]")) { world.shade(room); return true; }
		if (target.closest("[data-garage]")) { world.act("garage"); return true; }
		const scene = target.closest<HTMLElement>("[data-scene]")?.dataset.scene;
		if (scene) { world.scene_(scene as "on"); return true; }
		return false;
	};

	const size = () => world.resize(canvas.clientWidth, canvas.clientHeight, Math.min(devicePixelRatio, quality));
	let quality = narrow ? 1.75 : 2; size();
	const watch = new ResizeObserver(size); watch.observe(canvas);
	end.addEventListener("abort", () => watch.disconnect());

	// ---------------------------------------------------------------- pointing at things
	const lean = { x: 0, y: 0 };
	const free = (event: Event) => !(event.target as Element).closest("a, button, input, .plate, .card, .dock, .index, .end");
	let at = { x: 0, y: 0 }, look = false, over = false;
	const hover = (label: string | null) => {
		over = !!label; root.style.cursor = label ? "pointer" : ""; tip.hidden = !label;
		if (label) { if (tip.textContent !== label) tip.textContent = label; tip.style.transform = `translate(${Math.min(at.x + 16, innerWidth - tip.offsetWidth - 8)}px, ${at.y + 18}px)`; }
	};
	addEventListener("pointermove", (event) => {
		if (event.pointerType !== "mouse") return;
		if (!calm.matches) { lean.x = event.clientX / innerWidth - 0.5; lean.y = event.clientY / innerHeight - 0.5; }
		at = { x: event.clientX, y: event.clientY }; look = free(event);
		if (!look && over) hover(null);
	}, { signal: end, passive: true });
	end.addEventListener("abort", () => { root.style.cursor = ""; });
	/** The page jumps, the camera flies: straight there, not past everything in between. */
	const go = (id: string) => { const part = parts.find((p) => p.dataset.stop === id); if (part) scrollTo({ top: id === "all" ? 0 : scrollY + part.getBoundingClientRect().top + part.offsetHeight / 2 - innerHeight / 2, behavior: "instant" }); };
	const index = document.querySelector<HTMLElement>(".index")!;

	// ---------------------------------------------------------------- walking up to one, and along it
	const card = document.querySelector<HTMLElement>(".card")!, arrows = document.querySelector<HTMLElement>(".walk")!;
	const near = (id: string | null) => {
		if (!id) world.leave(); else if (!world.approach(id)) return;
		root.classList.toggle("near", !!id); card.hidden = !id; card.classList.toggle("quiet", !id || !document.querySelector(`[data-card="${id}"]`));
		for (const one of all("[data-card]")) one.hidden = one.dataset.card !== id;
	};
	world.lost = () => near(null);
	const step = (way: number) => { if (world.focus) world.orbit(way * 18, 0); else world.side += way * Math.max(0.12, (VIEWS[here]?.wide ?? 4) * 0.3); };
	/** To the stop before or after this one. After the last one comes the list. */
	const turn = (way: number) => { const i = parts.findIndex((p) => p.dataset.stop === here) + way; if (i >= parts.length) index.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" }); else if (i >= 0) go(parts[i]!.dataset.stop!); };
	end.addEventListener("abort", () => root.classList.remove("near", "tour"));
	// Scrolling steps back from something. That one scroll does only that; the page stays where it was.
	let spent = 0;
	addEventListener("wheel", (event) => {
		if (event.ctrlKey) return;
		if (Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.5) { if (world.focus) world.orbit(event.deltaX * 0.08, 0); else world.side += (event.deltaX / innerWidth) * (VIEWS[here]?.wide ?? 4) * 0.8; return event.preventDefault(); }
		const now = performance.now(); if (!world.focus && now > spent) return;
		event.preventDefault(); spent = now + 160; if (world.focus) near(null);
	}, { signal: end, passive: false });
	addEventListener("keydown", (event) => {
		const on = event.target instanceof Element ? event.target : null;
		if (event.altKey || event.ctrlKey || event.metaKey || on?.closest("input, textarea")) return;
		if (event.key === "Escape" && world.focus) return near(null);
		if (index.getBoundingClientRect().top < innerHeight * 0.5) return;
		if (event.key === "ArrowLeft") return step(-1); if (event.key === "ArrowRight") return step(1);
		const way = ["ArrowDown", "PageDown"].includes(event.key) || (event.key === " " && !event.shiftKey && !on?.closest("button, a")) ? 1 : ["ArrowUp", "PageUp"].includes(event.key) ? -1 : 0;
		if (way) { event.preventDefault(); if (world.focus) near(null); else turn(way); }
	}, { signal: end });
	// Drag to walk along, with a finger or the mouse. With the right button, or the wheel pressed, you look around instead; close to something, every drag does.
	let held: { id: number; x: number; y: number; touch: boolean; look: boolean; moved: boolean; pace: number; at: number } | null = null, dragged = false;
	addEventListener("pointerdown", (event) => { dragged = false; if (event.button > 2 || !free(event) || index.getBoundingClientRect().top < innerHeight * 0.5) return; held = { look: event.button > 0, id: event.pointerId, x: event.clientX, y: event.clientY, touch: event.pointerType !== "mouse", moved: false, pace: 0, at: event.timeStamp }; }, { signal: end });
	addEventListener("pointermove", (event) => {
		if (!held || event.pointerId !== held.id) return; const dx = event.clientX - held.x, dy = event.clientY - held.y;
		if (!held.moved && (Math.hypot(dx, dy) < 6 || (held.touch && Math.abs(dx) < Math.abs(dy)))) return;
		if (!held.moved) root.classList.add("held");
		held.moved = dragged = world.grip = true; held.x = event.clientX; held.y = event.clientY;
		if (world.focus || held.look) world.orbit(-dx * 0.22, dy * 0.16); else world.side -= dx * world.metre;
		held.pace = held.pace * 0.6 + 0.4 * (dx / Math.max(4, event.timeStamp - held.at)); held.at = event.timeStamp;
	}, { signal: end, passive: true });
	const drop = (event: PointerEvent) => {
		// Let go while moving, and it glides on for a moment.
		if (held?.moved && event.type === "pointerup" && event.timeStamp - held.at < 60) { if (world.focus || held.look) world.orbit(-held.pace * 26, 0); else world.side -= held.pace * 190 * world.metre; }
		held = null; world.grip = false; root.classList.remove("held");
	};
	addEventListener("pointerup", drop, { signal: end }); addEventListener("pointercancel", drop, { signal: end });
	// The wheel button would start the browser's own scrolling, and on Linux the menu opens before you can drag.
	addEventListener("mousedown", (event) => { if (event.button === 1 && held) event.preventDefault(); }, { signal: end });
	addEventListener("contextmenu", (event) => { if (held || dragged) event.preventDefault(); }, { signal: end });
	addEventListener("dragstart", (event) => { if (free(event)) event.preventDefault(); }, { signal: end });

	addEventListener("click", (event) => {
		const target = event.target as Element, button = target.closest<HTMLElement>("[data-act]");
		if (button) return world.act(button.dataset.act!);
		if (target.closest("[data-leave]")) return near(null);
		const jump = target.closest<HTMLElement>("[data-go]"); if (jump) { near(null); return go(jump.dataset.go!); }
		const way = target.closest<HTMLElement>("[data-walk]"); if (way) return step(Number(way.dataset.walk));
		if (press(target) || !free(event) || dragged) return;
		const found = world.pick(event.clientX, event.clientY);
		if (!found) return near(null);
		if (found.id.startsWith("lamp-") || found.id === "garage") return world.act(found.id);
		// The first click takes you there; the next one does something. The secrets do both at once.
		if (stops.has(found.id)) { if (world.focus) near(null); if (found.id !== here) go(found.id); else world.act(found.id, found.part); return; }
		if (world.focus !== found.id) { near(found.id); if (!found.secret) return; }
		world.act(found.id, found.part);
	}, { signal: end });

	// ---------------------------------------------------------------- every frame
	let here = "all", shown = false, before = performance.now(), start = before, beat = 0, slow = 0;
	const tick = (now: number) => {
		if (end.aborted) return;
		requestAnimationFrame(tick);
		const gone = Math.max(0, (now - before) / 1000), dt = Math.min(0.05, gone); before = now;
		const list = index.getBoundingClientRect().top; root.classList.toggle("listed", list < innerHeight * 0.75);
		if (list < 0) { canvas.style.visibility = "hidden"; return; }
		canvas.style.visibility = "";
		// The stop that has the middle of the window is where you are.
		const middle = innerHeight / 2; let i = 0, box = parts[0]!.getBoundingClientRect(); while (i < parts.length - 1 && box.bottom <= middle) box = parts[++i]!.getBoundingClientRect();
		const name = parts[i]!.dataset.stop!, first = i === 0 ? 1 : 0, slim = innerWidth < 800;
		if (name !== here || !shown) {
			if (shown && world.focus) near(null);
			here = name; shown = true; world.side = 0; world.face(); world.visit(here); world.workspace(here === "csrs" ? 2 : here === "speaker" ? 3 : 1);
			parts.forEach((p, k) => p.classList.toggle("here", k === i)); for (const b of all("[data-go]")) if (b.dataset.go === here) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
		}
		arrows.hidden = i === 0 || list < innerHeight * 0.75;
		const aside = slim ? { x: 0, y: first ? 0.02 : -0.21 } : { x: first ? 0 : 0.16, y: 0 }, room = slim ? { w: 0.98, h: first ? 0.6 : 0.42 } : { w: first ? 1 : 0.6, h: first ? 1 : 0.8 };
		world.calm = calm.matches; world.time = time();
		// Every bit of scrolling moves something, so you feel the next stop coming.
		const peek = first ? Math.min(1, scrollY / Math.max(1, box.bottom + scrollY - middle)) : Math.min(1, Math.max(-1, ((middle - box.top) / Math.max(1, box.height)) * 2 - 1));
		world.look(VIEWS[first && slim ? "small" : name]!, aside, room, lean, Math.min(0.05, gone), peek);
		world.frame((now - start) / 1000, dt);
		if (look && (beat = (beat + 1) % 4) === 0) { const found = held?.moved ? null : world.pick(at.x, at.y); hover(found && !found.secret && found.id !== world.focus ? found.label : null); };
		// A slower machine gets fewer pixels instead of fewer frames.
		if (now - start > 2500 && document.visibilityState === "visible") { slow = gone > 0.026 && gone < 0.25 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 45 && quality > 0.8) { quality = Math.max(0.8, Math.min(quality, devicePixelRatio) * 0.8); slow = 0; size(); } }
		if (!root.classList.contains("live")) root.classList.add("live");
	};
	requestAnimationFrame(tick);
}

let leave: AbortController | null = null;
document.addEventListener("astro:page-load", () => {
	leave?.abort(); leave = null;
	const canvas = document.querySelector<HTMLCanvasElement>("#model");
	root.classList.remove("live", "flat", "tour", "listed", "held");
	if (canvas) { root.classList.add("tour"); leave = new AbortController(); void open(canvas, leave.signal); }
});
