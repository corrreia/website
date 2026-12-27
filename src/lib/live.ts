/** The numbers the model runs on: power and sea from open-data.pt, the sky over Lisbon from Open-Meteo. Anything that does not answer stays undefined. */
export interface Live { share?: number; swell?: number; water?: number; code?: number; cover?: number }

async function get(path: string) {
	const response = await fetch(`https://open-data.pt/api/products/${path}`, { signal: AbortSignal.timeout(8000) });
	if (!response.ok) throw new Error(String(response.status));
	return (await response.json()).data as Record<string, any>[];
}

/** Right now, in Lisbon, wherever the visitor is. */
async function outside() {
	const response = await fetch("https://api.open-meteo.com/v1/forecast?latitude=38.72&longitude=-9.14&current=weather_code,cloud_cover", { signal: AbortSignal.timeout(8000) });
	if (!response.ok) throw new Error(String(response.status));
	return (await response.json()).current as Record<string, unknown>;
}

export async function live(): Promise<Live> {
	const grid = (key: string) => get(`ren-renewables-share-series/series?seriesKey=${key}&limit=1`).then((d) => Number(d[0]!.value));
	const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());
	const [used, green, sea, air] = await Promise.allSettled([
		grid("consumption"), grid("renewable"),
		get("ipma-sea-forecast/records").then((d) => { const here = d.filter((r) => String(r.location).startsWith("Lisboa")); return here.find((r) => String(r.forecastDate).startsWith(today)) ?? here[0]; }),
		outside(),
	]);
	const number = (v: unknown) => (v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : undefined);
	const power = used.status === "fulfilled" ? number(used.value) : undefined, made = green.status === "fulfilled" ? number(green.value) : undefined, row = sea.status === "fulfilled" ? sea.value : undefined, now = air.status === "fulfilled" ? air.value : undefined;
	const low = number(row?.waveHeightMin), high = number(row?.waveHeightMax);
	return { share: power && made !== undefined ? made / power : undefined, swell: low !== undefined && high !== undefined ? (low + high) / 2 : undefined, water: number(row?.seaSurfaceTemperatureMax), code: number(now?.weather_code), cover: number(now?.cloud_cover) };
}
