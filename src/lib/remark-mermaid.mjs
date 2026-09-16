/**
 * Turns ```mermaid fenced blocks into raw <pre class="mermaid"> elements so the
 * client-side renderer can pick them up.
 *
 * This has to run before remark-expressive-code, which would otherwise claim the
 * fence and syntax-highlight the diagram source as if it were code. Plugins
 * listed in `markdown.remarkPlugins` run ahead of the ones integrations append,
 * so declaring this one in astro.config.mjs is enough.
 *
 * The diagram body is HTML-escaped: mermaid reads it back with `textContent`,
 * so entities decode cleanly and label markup like <br/> survives instead of
 * being parsed into real DOM nodes and lost.
 */

const ESCAPE = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

function escapeHtml(value) {
	return value.replace(/[&<>]/g, (char) => ESCAPE[char]);
}

export default function remarkMermaid() {
	return (tree) => {
		transform(tree);
	};
}

function transform(node) {
	if (!node || !Array.isArray(node.children)) return;

	for (let index = 0; index < node.children.length; index += 1) {
		const child = node.children[index];

		if (child.type === "code" && child.lang === "mermaid") {
			node.children[index] = {
				type: "html",
				value: `<pre class="mermaid" data-diagram>${escapeHtml(child.value)}</pre>`,
			};
			continue;
		}

		transform(child);
	}
}
