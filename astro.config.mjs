import expressiveCode from "astro-expressive-code";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeSlug from "rehype-slug";
import { unified } from "@astrojs/markdown-remark";
import { defineConfig } from "astro/config";
import remarkMermaid from "./src/lib/remark-mermaid.mjs";

export default defineConfig({
	// Must match the custom domain in wrangler.jsonc: it is the origin used for
	// canonical URLs in sitemap.xml, robots.txt, RSS and the markdown endpoints.
	site: "https://tomascorreia.net",

	integrations: [
		expressiveCode({
			// The switch at the top decides, not the system: see BaseLayout.
			useDarkModeMediaQuery: false,
			themeCssSelector: (theme) => `[data-light="${theme.type === "dark" ? "night" : "day"}"]`,
			themes: ["github-light-high-contrast", "vitesse-dark"],
			styleOverrides: {
				borderRadius: "4px",
				borderColor: "var(--rule)",
				codeBackground: "var(--sheet)",
				codeFontFamily: "var(--mono)",
				codeFontSize: "0.9rem",
				uiFontFamily: "var(--sans)",
				frames: {
					shadowColor: "transparent",
					editorTabBarBackground: "var(--sheet)",
					editorActiveTabBackground: "var(--sheet)",
					terminalBackground: "var(--sheet)",
					terminalTitlebarBackground: "var(--sheet)",
					terminalTitlebarBorderBottomColor: "var(--rule)",
				},
			},
		}),
	],

	// Keeps the space between inline elements that sit on separate lines.
	compressHTML: true,

	markdown: {
		processor: unified({
			// Claims ```mermaid fences before Expressive Code can highlight them as
			// source: user plugins run ahead of the ones integrations append.
			remarkPlugins: [remarkMermaid],
			rehypePlugins: [
				rehypeSlug,
				[
					rehypeAutolinkHeadings,
					{
						behavior: "append",
						properties: { class: "heading-anchor", ariaHidden: "true", tabIndex: -1 },
						// The link is left empty and its "#" comes from CSS: any real
						// text node here would end up inside the heading, and so in
						// the `headings` list Astro derives the table of contents from.
						content: [],
					},
				],
			],
		}),
	},
});
