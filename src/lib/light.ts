/** The switch at the top of every page: noon, sunset, night. */
const root = document.documentElement;
const NEXT: Record<string, [string, string]> = { day: ["gold", "Make it sunset"], gold: ["night", "Make it night"], night: ["day", "Make it day"] };
const now = () => NEXT[root.dataset.light ?? "day"] ?? NEXT.day!;
const label = () => { for (const lamp of document.querySelectorAll("[data-lamp]")) { lamp.setAttribute("aria-label", now()[1]); lamp.setAttribute("title", now()[1]); } };
export function light(name: string) {
	root.dataset.light = name;
	try { sessionStorage.setItem("light", name); } catch {}
	label();
}
document.addEventListener("click", (event) => { if ((event.target as Element).closest?.("[data-lamp]")) light(now()[0]); });
document.addEventListener("astro:page-load", label);
