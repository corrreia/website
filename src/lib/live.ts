/** The numbers the model runs on: power, sea and the weather in Lisbon, all from open-data.pt. Anything that does not answer stays undefined. */
export interface Live { share?: number; swell?: number; water?: number; air?: Air }
/** Lisbon now: millimetres of rain in the last hour and humidity, as measured; how many strikes of lightning near the city in the last three quarters of an hour; and the kind of sky IPMA forecasts for today, by its own number. */
export interface Air { rain?: number; humidity?: number; strikes: number; sky?: number }

async function get(path: string) {
	const response = await fetch(`https://open-data.pt/api/products/${path}`, { signal: AbortSignal.timeout(8000) });
	if (!response.ok) throw new Error(String(response.status));
	return (await response.json()).data as Record<string, any>[];
}

const number = (v: unknown) => (v !== null && v !== undefined && Number.isFinite(Number(v)) ? Number(v) : undefined);
const middle = (list: number[]) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)];

/** Right now, in Lisbon, wherever the visitor is. */
async function outside(today: string): Promise<Air> {
	const [stations, strikes, days] = await Promise.allSettled([
		get("ipma-stations-latest/records?bbox=-9.25,38.68,-9.08,38.81&limit=50"), get("ipma-lightning-discharges/records?bbox=-9.6,38.4,-8.7,39.1&limit=500"), get("ipma-forecast-daily/records?where=city:Lisboa"),
	]);
	const since = (time: unknown) => (Date.now() - Date.parse(String(time))) / 60000;
	const fresh = stations.status === "fulfilled" ? stations.value.filter((s) => since(s.observationTime) < 200) : [];
	const read = (key: string) => fresh.map((s) => number(s[key])).filter((v) => v !== undefined);
	return {
		// The one in the middle, so a single broken gauge cannot make it rain.
		rain: middle(read("precipitation")), humidity: middle(read("humidity")),
		strikes: strikes.status === "fulfilled" ? strikes.value.filter((s) => since(s.occurredAt) < 45).length : 0,
		sky: days.status === "fulfilled" ? number(days.value.find((d) => d.forecastDate === today)?.weatherTypeId) : undefined,
	};
}

export async function live(): Promise<Live> {
	const grid = (key: string) => get(`ren-renewables-share-series/series?seriesKey=${key}&limit=1`).then((d) => Number(d[0]!.value));
	const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Lisbon" }).format(new Date());
	const [used, green, sea, air] = await Promise.allSettled([
		grid("consumption"), grid("renewable"),
		get("ipma-sea-forecast/records").then((d) => { const here = d.filter((r) => String(r.location).startsWith("Lisboa")); return here.find((r) => String(r.forecastDate).startsWith(today)) ?? here[0]; }),
		outside(today),
	]);
	const power = used.status === "fulfilled" ? number(used.value) : undefined, made = green.status === "fulfilled" ? number(green.value) : undefined, row = sea.status === "fulfilled" ? sea.value : undefined;
	const low = number(row?.waveHeightMin), high = number(row?.waveHeightMax);
	return { share: power && made !== undefined ? made / power : undefined, swell: low !== undefined && high !== undefined ? (low + high) / 2 : undefined, water: number(row?.seaSurfaceTemperatureMax), air: air.status === "fulfilled" ? air.value : undefined };
}
