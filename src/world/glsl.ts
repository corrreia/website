/** Shared by the sky, the sea and everything shiny: what you see if you look that way. `uTime3` is day, sunset, night. */
export const SKY = /* glsl */ `
uniform vec3 uTime3; uniform vec3 uSun; uniform float uClock; uniform vec4 uSky; // rain, fog, lightning, cloud
// Whole numbers in: with fractions, two neighbours could round differently and leave a crease across the sky.
float hash(vec2 p) { uvec2 q = uvec2(ivec2(floor(p + .5))); uint n = (q.x * 1597334677u) ^ (q.y * 3812015801u); n = (n ^ (n >> 15)) * 2246822519u; n = (n ^ (n >> 13)) * 3266489917u; n ^= n >> 16; return float(n >> 8) / 16777216.; }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
vec3 skyBase(float h) {
	h = max(h, 0.);
	vec3 day = mix(vec3(.50, .75, .94), vec3(.08, .30, .72), pow(h, .48));
	vec3 gold = mix(mix(vec3(1.25, .52, .20), vec3(.93, .46, .40), smoothstep(0., .10, h)), mix(vec3(.50, .36, .52), vec3(.11, .16, .38), smoothstep(.2, .75, h)), smoothstep(.05, .32, h));
	vec3 night = mix(vec3(.050, .085, .19), vec3(.008, .014, .045), pow(h, .5));
	vec3 c = day * uTime3.x + gold * uTime3.y + night * uTime3.z;
	vec3 grey = mix(vec3(.56, .62, .67), vec3(.36, .41, .47), smoothstep(0., .5, h)) * uTime3.x + mix(vec3(.62, .43, .38), vec3(.30, .27, .34), smoothstep(0., .4, h)) * uTime3.y + vec3(.040, .055, .095) * uTime3.z;
	c = mix(c, grey * (1. - .28 * uSky.x - .05 * uSky.y), clamp(max(uSky.w, uSky.y), 0., 1.));
	return c + vec3(.34, .38, .52) * uSky.z * (.35 + .65 * exp(-h * 3.));
}
vec3 sky(vec3 d) {
	vec3 c = skyBase(d.y); float s = max(dot(d, uSun), 0.), open = 1. - .96 * max(uSky.w, uSky.y);
	c += vec3(1., .80, .55) * (pow(s, 1800.) * 14. + pow(s, 60.) * .22) * uTime3.x * open;
	c += vec3(1.3, .48, .16) * (pow(s, 1500.) * 16. + pow(s, 24.) * .55 + pow(s, 5.) * .22) * uTime3.y * open;
	c += vec3(.75, .85, 1.) * (pow(s, 5200.) * 9. + pow(s, 90.) * .10) * uTime3.z * open;
	return c;
}
vec3 clouds(vec3 d, vec3 c) {
	if (d.y < .004) return c;
	vec2 p = d.xz / (d.y + .16); float n = fbm(p * vec2(.75, 1.7) + uClock * .006), m = smoothstep(.50 - .34 * uSky.w, .86 - .10 * uSky.w, n) * (1. - .8 * uSky.y) * smoothstep(.0, .12, d.y);
	vec3 lit = vec3(1.0, 1.0, 1.0) * uTime3.x + mix(vec3(1.25, .42, .24), vec3(.95, .55, .55), smoothstep(.0, .4, d.y)) * uTime3.y + vec3(.055, .075, .15) * uTime3.z;
	lit = mix(lit, skyBase(d.y) * mix(1.28, .74, n), smoothstep(.25, .8, uSky.w)) + vec3(.5, .55, .75) * uSky.z * n;
	c = mix(c, lit, m * .75);
	vec2 q = vec2(atan(d.x, d.z) * 190., d.y * 190.), i = floor(q), f = fract(q) - .5; float r = hash(i);
	c += step(.982, r) * smoothstep(.22, .0, length(f - (vec2(hash(i + 3.), hash(i + 9.)) - .5) * .5)) * (.5 + .5 * sin(uClock * 2. + r * 900.)) * uTime3.z * (1. - m) * (1. - max(uSky.w, uSky.y)) * smoothstep(.02, .3, d.y) * 1.1;
	return c;
}
/** The tone curve takes some of the colour out; this puts it back in first. */
vec3 rich(vec3 c) { float l = dot(c, vec3(.2126, .7152, .0722)); return max(vec3(0.), mix(vec3(l), c, 1.32)) * mix(1., pow(max(l, 1e-4) / .2, .13), smoothstep(.0, .2, l)); }
/** How much of what is far away the air hides. The fog is a bank that lies behind the name (z -152): it takes the hills and the rocket, and leaves the letters and the house alone. Fly into it and it thins out, or there would be nothing to see. */
float veil(vec3 way, float far) {
	float a = -152. - cameraPosition.z, b = a - way.z * far, deep = a > 0. ? far * mix(1., .25, smoothstep(0., 200., a)) : b > 0. ? far * b / (b - a) : 0.;
	return 1. - exp(-far * far * 1.6e-6 - deep * .016 * uSky.y * uSky.y);
}
vec3 haze(vec3 c, vec3 way, float far) { return mix(c, skyBase(max(way.y, .02)), veil(way, far)); }
`;
