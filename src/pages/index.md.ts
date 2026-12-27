import type { APIContext } from "astro";
import { formatDate, getPosts } from "../lib/blog";
import { others, stops } from "../lib/projects";

/** Markdown twin of the homepage, served to agents that ask for text/markdown. */
export const GET = async ({ site }: APIContext) => {
	const origin = site ?? new URL("https://tomascorreia.net");
	const latest = (await getPosts()).slice(0, 3);

	const body = `# Tomás Correia

Engineering at MEO. The rest of the time I build things.

## Things I made

${stops.map((stop) => `### ${stop.name}\n\n${stop.about}\n\n${stop.links.map((link) => `- [${link.label}](${new URL(link.href, origin).href})`).join("\n")}`).join("\n\n")}

### Also

${others.map((other) => `- ${other.label}. ${other.about}: ${other.links.map((link) => `[${link.label}](${link.href})`).join(", ")}`).join("\n")}

## Latest posts

${latest.map((post) => `- [${post.title}](${new URL(post.href, origin).href}) — ${formatDate(post.date)}, ${post.readingMinutes} min read${post.description ? `. ${post.description}` : ""}`).join("\n")}

All posts: ${new URL("/blog/", origin).href}
Feed: ${new URL("/rss.xml", origin).href}

## Elsewhere

- CV: https://cv.tomascorreia.net
- GitHub: https://github.com/corrreia
- Email: me@tomascorreia.net
`;

	return new Response(body, {
		headers: { "Content-Type": "text/markdown; charset=utf-8" },
	});
};
