import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { create } from "fontkitten";
import sharp from "sharp";

/**
 * Open Graph card renderer: the title over the model. The letters are drawn as outlines from the site's own font, so
 * the result does not depend on what is installed on the machine that runs the build.
 */

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

export interface OgCard {
	title: string;
	/** Small line under the title: date, reading time. */
	meta?: string;
}

const file = (path: string) => readFileSync(resolve(process.cwd(), path));
// Hubot Sans at weight 640 and width 88, cut from the variable font the pages use.
const bold = create(file("src/assets/fonts/hubot-sans-title.ttf")) as any;

/** One line of text as a path, and how wide it is. `tight` is letter spacing in ems. */
function outline(font: any, text: string, size: number, tight: number) {
	const scale = size / font.unitsPerEm;
	let x = 0, path = "";
	for (const glyph of font.glyphsForString(text)) {
		path += `<path transform="translate(${x.toFixed(2)} 0) scale(${scale} ${-scale})" d="${glyph.path.toSVG()}"/>`;
		x += glyph.advanceWidth * scale + tight * size;
	}
	return { path, width: x };
}

function wrap(title: string, size: number, room: number): string[] {
	const lines: string[] = [];
	for (const word of title.split(/\s+/)) {
		const longer = lines.length ? `${lines[lines.length - 1]} ${word}` : word;
		if (lines.length && outline(bold, longer, size, -0.035).width <= room) lines[lines.length - 1] = longer;
		else lines.push(word);
	}
	return lines;
}

export async function renderOgImage({ title, meta }: OgCard): Promise<Buffer> {
	const left = 56, room = OG_WIDTH - left * 2;
	let size = 176, lines = wrap(title, size, room);
	while (size > 60 && (lines.length > 2 || lines.some((line) => outline(bold, line, size, -0.035).width > room))) lines = wrap(title, (size -= 4), room);

	const top = 52, step = size * 0.92;
	const text = lines.map((line, i) => `<g transform="translate(${left} ${top + size * 0.76 + i * step})">${outline(bold, line, size, -0.035).path}</g>`).join("");
	const small = meta ? `<g transform="translate(${left} ${OG_HEIGHT - 48})">${outline(bold, meta, 36, -0.01).path}</g>` : "";
	const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}" fill="#0c2030">${text}${small}</svg>`;

	// The house by day, under a clear bit of sky for the title.
	const sky = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}"><defs><linearGradient id="g" x2="0" y2="1"><stop offset="0" stop-color="#c3dcea"/><stop offset="${(top + lines.length * step) / OG_HEIGHT}" stop-color="#c3dcea" stop-opacity=".86"/><stop offset="1" stop-color="#c3dcea" stop-opacity="0"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>`);
	return sharp(file("public/img/house-day.webp")).resize(OG_WIDTH, OG_HEIGHT, { fit: "cover", position: "bottom" }).composite([{ input: sky }, { input: Buffer.from(svg) }]).png().toBuffer();
}
