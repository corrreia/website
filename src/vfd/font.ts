import { GLYPHS } from "./glyphs.js";

// The character generator: 5x7, five columns per character, bit 0 is the top dot.
const ASCII =
	"0000000000 00005f0000 0007000700 147f147f14 242a7f2a12 2313086462 3649562050 0008070300 001c224100 0041221c00 2a1c7f1c2a 08083e0808 0050300000 0808080808 0000606000 2010080402 " +
	"3e5149453e 00427f4000 4261514946 2141454b31 1814127f10 2745454539 3c4a494930 0171090503 3649494936 064949291e 0036360000 0056360000 0008142241 1414141414 0041221408 0201510906 " +
	"324979413e 7e1111117e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090901 3e4149497a 7f0808087f 00417f4100 2040413f01 7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e " +
	"7f09090906 3e4151215e 7f09192946 4649494931 01017f0101 3f4040403f 1f2040201f 3f4038403f 6314081463 0708700807 6151494543 007f414100 0204081020 0041417f00 0402010204 4040404040 " +
	"0001020400 2054545478 7f48444438 3844444420 384444487f 3854545418 087e090102 0c5252523e 7f08040478 00447d4000 2040443d00 7f10284400 00417f4000 7c04180478 7c08040478 3844444438 " +
	"7c14141408 081414187c 7c08040408 4854545420 043f444020 3c4040207c 1c2040201c 3c4030403c 4428102844 0c5050503c 4464544c44 0008364100 00007f0000 0041360800 0804081008";

const EXTRA: Record<string, string> = {
	á: "2054565578", à: "2055565478", ã: "2056555679", â: "2056555678", é: "3854565518", ê: "3856555618",
	í: "00447e4100", ó: "3844464538", õ: "3846454639", ô: "3846454638", ú: "3c40422178", ç: "1824642410",
	Á: "7814161578", Ã: "7816151679", É: "7c54565544", Í: "00447e4500", Ó: "3844464538", Õ: "3846454639", Ú: "3c4042413c", Ç: "1e21612112",
	"█": "7f7f7f7f7f", "▀": "0f0f0f0f0f", "▄": "7878787878", "▌": "7f7f7f0000", "▐": "0000007f7f",
	"■": "003e3e3e00", "∙": "0000180000", "·": "0000080000", "░": "2200080022", "▒": "552a552a55", "▓": "7755775577", "→": "08082a1c08", "√": "2040201c04", "°": "0609090600",
};

const cache = new Map<string, Uint8Array>();
const table = ASCII.split(" ");

function columns(hex: string): Uint8Array {
	const dots = new Uint8Array(35);
	for (let x = 0; x < 5; x++) {
		const column = Number.parseInt(hex.slice(x * 2, x * 2 + 2), 16);
		for (let y = 0; y < 7; y++) dots[y * 5 + x] = (column >> y) & 1;
	}
	return dots;
}

function rows(art: string[]): Uint8Array {
	const dots = new Uint8Array(35);
	art.forEach((row, y) => {
		for (let x = 0; x < 5; x++) dots[y * 5 + x] = row[x] === "#" ? 1 : 0;
	});
	return dots;
}

/** Thirty-five dots for a character. `art` holds the shapes a film brought along. */
export function dotsFor(char: string, art: Record<string, string[]>): Uint8Array {
	const known = cache.get(char);
	if (known) return known;
	const code = char.charCodeAt(0);
	const own = art[char] ?? (GLYPHS as Record<string, string[]>)[char];
	const dots = own ? rows(own) : EXTRA[char] ? columns(EXTRA[char]) : code >= 32 && code < 127 ? columns(table[code - 32] ?? "0000000000") : columns("0201510906");
	cache.set(char, dots);
	return dots;
}
