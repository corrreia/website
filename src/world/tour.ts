import { light } from "../lib/light";
import { live } from "../lib/live";
import type { Room, View, World } from "./world";

/** Lets you drag the model around and click what is in it. Lives as long as the homepage is on screen. */
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;
const TIME: Record<string, number> = { day: 0, gold: 0.5, night: 1 };
/** The rooms you can stand in, and which one a thing is in. */
const ROOMS = new Set(["office", "workshop", "kitchen", "living"]);
const ROOM: Record<string, string> = { csrs: "office", speaker: "office", gadgets: "office", rack: "workshop", media: "living" };
const all = <T extends HTMLElement>(what: string) => [...document.querySelectorAll<T>(what)];

/**
 * The list over the house. It works from the first moment, also while the model is still on its way,
 * and it has its own place in the history, so the browser's Back closes it.
 */
const list = {
	open: false, since: 0, returning: false,
	/** What to walk up to once the model is in. */
	then: null as string | null,
	show(open: boolean) {
		if (open === this.open) return; this.open = open; this.since = performance.now(); root.classList.toggle("listed", open);
		if (open) document.querySelector<HTMLElement>(".sheet")!.scrollTop = 0; document.querySelector<HTMLElement>(open ? ".sheet .back-one" : ".tools a")?.focus({ preventScroll: true });
	},
	enter() { if (this.open) return; history.pushState({ ...history.state, list: true }, ""); this.show(true); },
	leave() { if (!this.open) return; this.show(false); if (history.state?.list) { this.returning = true; history.back(); } },
};
declare global { interface Window { /** Says whether it took care of a step through the history. The head of the page asks, before the router can load everything again. */ turned?: (event: PopStateEvent) => boolean } }
window.turned = (event) => {
	if (!root.classList.contains("tour")) return false;
	const listed = !!event.state?.list; if (!list.returning && listed === list.open) return false;
	list.returning = false; list.show(listed); return true;
};
addEventListener("click", (event) => {
	if (!root.classList.contains("tour") || event.ctrlKey || event.metaKey || event.shiftKey || !(event.target instanceof Element)) return;
	if (event.target.closest('a[href="#index"]')) { event.preventDefault(); list.enter(); }
	else if (event.target.closest("[data-shut]")) list.leave();
	else { const jump = event.target.closest<HTMLElement>("[data-go]"); if (jump) { list.then = jump.dataset.go!; list.leave(); } }
}, true);
addEventListener("keydown", (event) => { if (event.key === "Escape" && list.open) { event.stopImmediatePropagation(); list.leave(); } }, true);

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
	const free = (event: Event) => !(event.target as Element).closest("a, button, input, .plate, .card, .tools, .sheet");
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
	// ---------------------------------------------------------------- walking up to one, and back
	const card = document.querySelector<HTMLElement>(".card")!, back = document.querySelector<HTMLElement>("[data-back]")!;
	let here = "all";
	const near = (id: string | null) => {
		if (!id) world.leave(); else if (!world.approach(id)) return;
		root.classList.toggle("near", !!id); card.hidden = !id; card.classList.toggle("quiet", !id || !document.querySelector(`[data-card="${id}"]`));
		for (const one of all("[data-card]")) one.hidden = one.dataset.card !== id;
	};
	world.lost = () => near(null);
	/** Where you came from, wider and wider. */
	let trail: { id: string; side: number; rise: number; zoom: number }[] = [];
	const go = (id: string, at = { side: 0, rise: 0, zoom: 1 }, back = false) => {
		if (world.focus) near(null);
		if (!back) { if (id !== here) trail.push({ id: here, side: world.side, rise: world.rise, zoom: world.zoom }); trail = id === "all" ? [] : trail.filter((t) => t.id !== id && VIEWS[t.id]!.wide * t.zoom > VIEWS[id]!.wide * 1.15); }
		here = id; world.side = at.side; world.rise = at.rise; world.zoom = at.zoom; world.face(); world.visit(id); world.workspace(id === "csrs" ? 2 : id === "speaker" ? 3 : 1);
		for (const p of parts) p.classList.toggle("here", p.dataset.stop === id);
		for (const b of all(".dock button")) if (b.dataset.go === id) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current");
	};
	/** One step back, to exactly where you were. */
	const out = () => { if (world.focus) return near(null); const last = trail.pop(); if (last) go(last.id, last, true); else go("all"); };
	/** Already in this room, and nothing in it was pointed at. */
	const same = (id: string) => ROOMS.has(id) && (here === id || ROOM[here] === id) && !root.classList.contains("away");
	/** A step back by turning the wheel is one step, however long you keep turning. */
	let rest = 0;
	const pull = (by: number, x: number, y: number) => { const now = performance.now(); if (now < rest) { if (by > 1) rest = now + 220; return; } if (!world.pull(by, x, y) && (world.focus || here !== "all")) { out(); rest = now + 500; } };
	addEventListener("wheel", (event) => {
		const on = event.target as Element, plate = on.closest(".plate"); if (list.open || (plate && plate.scrollHeight > plate.clientHeight + 1)) return;
		event.preventDefault(); const unit = event.deltaMode === 1 ? 33 : event.deltaMode === 2 ? innerHeight : 1, most = (d: number) => Math.max(-140, Math.min(140, d * unit));
		if (Math.abs(event.deltaX) > Math.abs(event.deltaY) * 1.5) { if (world.focus) world.orbit(most(event.deltaX) * 0.08, 0); else drag(-most(event.deltaX), 0); return; }
		pull(Math.exp(most(event.deltaY) * (event.ctrlKey ? 0.009 : 0.0019)), event.clientX, event.clientY);
	}, { signal: end, passive: false });
	const drag = (dx: number, dy: number) => { world.side -= dx * world.metre; world.rise += dy * world.metre; };
	end.addEventListener("abort", () => root.classList.remove("near", "tour", "away", "in"));
	addEventListener("keydown", (event) => {
		const on = event.target instanceof Element ? event.target : null;
		if (event.altKey || event.ctrlKey || event.metaKey || on?.closest("input, textarea")) return;
		if (event.key === "Escape") return out();
		if (!list.open && ["+", "=", "-"].includes(event.key)) return pull(event.key === "-" ? 1.3 : 1 / 1.3, innerWidth / 2, innerHeight / 2);
		const way = ({ ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] } as Record<string, [number, number]>)[event.key];
		if (!way || list.open || on?.closest(".plate")) return;
		event.preventDefault(); if (world.focus) world.orbit(-way[0] * 18, way[1] * 8); else { drag(way[0] * innerHeight * 0.16, way[1] * innerHeight * 0.16); if (way[1]) world.settle(way[1]); }
	}, { signal: end });
	// Drag to move the place around, with a finger or the mouse. With the right button, or the wheel pressed, you look around instead; close to something, every drag does.
	let held: { id: number; x: number; y: number; look: boolean; moved: boolean; pace: { x: number; y: number }; at: number } | null = null, dragged = false;
	// Two fingers bring it closer or send it away, and move it along.
	const fingers = new Map<number, { x: number; y: number }>();
	const pair = () => { const [a, b] = [...fingers.values()]; return { x: (a!.x + b!.x) / 2, y: (a!.y + b!.y) / 2, far: Math.max(20, Math.hypot(a!.x - b!.x, a!.y - b!.y)) }; };
	addEventListener("pointerdown", (event) => { if (event.isPrimary) fingers.clear(); if (event.pointerType !== "touch" || !free(event)) return; fingers.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (fingers.size === 2) { held = null; root.classList.remove("held"); } }, { signal: end });
	addEventListener("pointermove", (event) => {
		if (!fingers.has(event.pointerId)) return; const two = fingers.size === 2, was = two ? pair() : null; fingers.set(event.pointerId, { x: event.clientX, y: event.clientY }); if (!was) return;
		const is = pair(); dragged = true; if (!world.focus) drag(is.x - was.x, is.y - was.y); pull(was.far / is.far, is.x, is.y);
	}, { signal: end, passive: true });
	for (const kind of ["pointerup", "pointercancel"] as const) addEventListener(kind, (event) => { fingers.delete(event.pointerId); }, { signal: end });
	addEventListener("pointerdown", (event) => { if (event.isPrimary) dragged = false; if (event.button > 2 || !free(event) || !event.isPrimary) return; held = { look: event.button > 0, id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, pace: { x: 0, y: 0 }, at: event.timeStamp }; }, { signal: end });
	addEventListener("pointermove", (event) => {
		if (!held || event.pointerId !== held.id) return; const dx = event.clientX - held.x, dy = event.clientY - held.y;
		if (!held.moved && Math.hypot(dx, dy) < 6) return;
		if (!held.moved) root.classList.add("held");
		held.moved = dragged = world.grip = true; held.x = event.clientX; held.y = event.clientY;
		if (world.focus || held.look) world.orbit(-dx * 0.22, dy * 0.16); else drag(dx, dy);
		const took = Math.max(4, event.timeStamp - held.at); held.pace = { x: held.pace.x * 0.6 + 0.4 * (dx / took), y: held.pace.y * 0.6 + 0.4 * (dy / took) }; held.at = event.timeStamp;
	}, { signal: end, passive: true });
	const drop = (event: PointerEvent) => {
		// Let go while moving, and it glides on for a moment.
		if (held?.moved && event.type === "pointerup" && event.timeStamp - held.at < 60) { if (world.focus || held.look) world.orbit(-held.pace.x * 26, 0); else drag(held.pace.x * 130, held.pace.y * 130); }
		if (held?.moved && !held.look) world.settle(held.pace.y);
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
		if (target.closest("[data-back]")) return out();
		if (press(target) || !free(event) || dragged) return;
		const found = world.pick(event.clientX, event.clientY, true);
		// A click on nothing in particular is a step back.
		if (!found) return world.focus || here !== "all" ? out() : undefined;
		if (found.id.startsWith("lamp-") || found.id === "garage") return world.act(found.id);
		if (ROOMS.has(found.id)) { if (world.focus || same(found.id)) out(); else go(found.id); return; }
		// The first click takes you there; the next one does something. The secrets do both at once.
		if (stops.has(found.id)) { if (world.focus) near(null); if (found.id !== here) go(found.id); else world.act(found.id, found.part); return; }
		if (world.focus !== found.id) { near(found.id); if (!found.secret) return; }
		world.act(found.id, found.part);
	}, { signal: end });

	// ---------------------------------------------------------------- every frame
	let before = performance.now(), start = before, beat = 0, slow = 0;
	const tick = (now: number) => {
		if (end.aborted) return;
		requestAnimationFrame(tick);
		const gone = Math.max(0, (now - before) / 1000), dt = Math.min(0.05, gone); before = now;
		// Nothing to see behind the list once it is there.
		if (list.open && now - list.since > 300) { hover(null); return; }
		if (list.then) { const id = list.then; list.then = null; if (world.focus) near(null); go(id); }
		const first = here === "all", room_ = ROOMS.has(here), slim = innerWidth < 800;
		const away = Math.hypot(world.side, world.rise) > (first ? 2.5 : VIEWS[here]!.wide * 0.7) && !world.focus || (first && world.zoom < 0.85); root.classList.toggle("away", away); back.hidden = first && !away; root.classList.toggle("in", !first || !!world.focus || world.zoom < 0.5);
		const aside = first ? { x: 0, y: slim ? 0.02 : 0 } : room_ ? { x: 0, y: 0 } : slim ? { x: 0, y: -0.21 } : { x: 0.16, y: 0 }, room = first ? { w: slim ? 0.98 : 1, h: slim ? 0.6 : 1 } : room_ ? { w: slim ? 1.9 : 0.94, h: 0.9 } : slim ? { w: 0.98, h: 0.42 } : { w: 0.6, h: 0.8 };
		world.calm = calm.matches; world.time = time();
		world.look(VIEWS[first && slim ? "small" : here]!, aside, room, lean, Math.min(0.05, gone));
		world.frame((now - start) / 1000, dt);
		if (look && (beat = (beat + 1) % 4) === 0) { const found = held?.moved || list.open ? null : world.pick(at.x, at.y, !world.focus); hover(found && !found.secret && found.id !== world.focus && !same(found.id) ? found.label : null); };
		// A slower machine gets fewer pixels instead of fewer frames.
		if (now - start > 2500 && document.visibilityState === "visible") { slow = gone > 0.026 && gone < 0.25 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 45 && quality > 0.8) { quality = Math.max(0.8, Math.min(quality, devicePixelRatio) * 0.8); slow = 0; size(); } }
		if (!root.classList.contains("live")) root.classList.add("live");
	};
	go("all");
	requestAnimationFrame(tick);
}

let leave: AbortController | null = null;
document.addEventListener("astro:page-load", () => {
	leave?.abort(); leave = null;
	const canvas = document.querySelector<HTMLCanvasElement>("#model");
	root.classList.remove("live", "flat", "tour", "listed", "held", "near", "away", "in");
	if (canvas) { root.classList.add("tour"); leave = new AbortController(); void open(canvas, leave.signal); }
	list.open = list.returning = false; list.then = null; if (canvas && history.state?.list) list.show(true);
});
