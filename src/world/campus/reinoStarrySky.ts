import {Vector3} from 'three';
import {reinoNoiseTexture, reinoTime} from './reinoMaterials';

/** Night sky of the Reino painted after "The Starry Night": thick brush strokes that coil around two interlocking
 * vortices, stars wrapped in concentric halos and a crescent moon in a golden ring. Pure shader on the sky dome. */

/** Direction on the dome from azimuth (0 = towards the castle, -z) and elevation, in radians. */
const dir = (az: number, el: number) => new Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));

// [azimuth, elevation, size]. Clustered over the castle side, where the panorama looks.
const STARS: [number, number, number][] = [
  [-1.3, .14, 1.1], [-1.02, .27, .8], [-.7, .1, .9], [-.46, .3, 1.0], [-.12, .2, .75], [.24, .08, .85],
  [.4, .26, .9], [.74, .13, 1.2], [1.3, .2, .8], [1.65, .1, .7], [-1.8, .22, .8], [2.4, .16, .9], [-2.5, .12, .8],
  [3.05, .24, .8], [-.95, .4, .7], [.1, .42, .8], [2.0, .3, .75],
];
// [azimuth, elevation, radius, strength]: the great double spiral, then smaller eddies around the stars.
const SWIRLS: [number, number, number, number][] = [
  [-.3, .19, .2, 2.8], [-.02, .22, .15, -2.4], [-.88, .17, .14, 1.8], [.5, .2, .13, 1.6], [1.1, .17, .15, -1.7], [-1.6, .2, .17, 1.6], [2.3, .2, .18, 1.5], [-2.4, .18, .17, -1.5],
];
const MOON: [number, number] = [.95, .27];

export const starryUniforms = () => ({
  reinoTime, reinoNoise: {value: reinoNoiseTexture()},
  stars: {value: STARS.map(([a, e, s]) => {const d = dir(a, e); return new Vector3(d.x, d.y, d.z).multiplyScalar(s);})},
  swirls: {value: SWIRLS.map(([a, e]) => dir(a, e))},
  swirlShape: {value: SWIRLS.map(([, , r, s]) => new Vector3(r, s, 0))},
  moon: {value: dir(...MOON)},
});

export const starryFragment = /* glsl */`
uniform float reinoTime;
uniform sampler3D reinoNoise;
uniform vec3 stars[${STARS.length}];
uniform vec3 swirls[${SWIRLS.length}];
uniform vec3 swirlShape[${SWIRLS.length}];
uniform vec3 moon;
uniform vec3 horizon;
varying vec3 vDir;

float n3(vec3 p) { return texture(reinoNoise, p * .125).r; }
float chord(vec3 a, vec3 b) { return sqrt(max(0.0, 2.0 - 2.0 * dot(a, b))); }
vec3 twirl(vec3 d, vec3 c, float a) { float s = sin(a), k = cos(a); return d * k + cross(c, d) * s + c * dot(c, d) * (1.0 - k); }

void main() {
  vec3 d = normalize(vDir);
  float t = reinoTime;
  // Below the hills only the fog colour shows: skip the painting there.
  if (d.y < -.03) { gl_FragColor = vec4(horizon, 1.0); return; }
  // Coil the sky around each vortex: the closer to the eye of a swirl, the more it is turned.
  vec3 w = d; float eddy = 0.0;
  for (int i = 0; i < ${SWIRLS.length}; i++) {
    float ang = chord(w, swirls[i]), r = swirlShape[i].x;
    if (ang > r * 2.6) continue;                      // beyond the eddy: exp(-6.8) ~ 0
    float f = exp(-ang * ang / (r * r)); eddy += f;
    w = twirl(w, swirls[i], swirlShape[i].y * f * (1.0 + .08 * sin(t * .15 + float(i) * 1.7)));
  }
  // Brush strokes: noise stretched across the elevation reads as long horizontal strokes, bent by the twirl.
  vec3 q = vec3(w.x * 3.0, w.y * 34.0, w.z * 3.0) + vec3(t * .012, 0.0, 0.0);
  float stroke = n3(q * 1.6) * .6 + n3(q * 4.1 + 7.0) * .4;
  float dab = n3(vec3(d.x, d.y * 2.5, d.z) * 34.0 + 3.0);
  float paint = stroke * 6.0 + dab * .9, band = floor(paint) / 6.0;   // posterised like paint dabs
  float edge = smoothstep(.0, .12, fract(paint)) * smoothstep(1.0, .88, fract(paint));   // dark seams between strokes
  float el = d.y, swirl = clamp(eddy, 0.0, 1.0);
  // Palette in sRGB, converted to linear at the end (the composer tone-maps the whole frame).
  vec3 ultra = vec3(.06, .13, .42), cobalt = vec3(.12, .3, .7), turquoise = vec3(.3, .6, .78), cream = vec3(.85, .9, .82), ochre = vec3(.95, .82, .36);
  vec3 col = mix(cobalt, ultra, smoothstep(.08, .45, el));
  col = mix(col, turquoise, smoothstep(.5, .75, band) * .8);
  col = mix(col, ultra * .8, smoothstep(.34, .12, band) * .7);
  // The spiral arms carry the light strokes: cream with touches of ochre.
  col = mix(col, mix(cream, ochre, smoothstep(.75, .95, dab)), smoothstep(.62, .85, band) * (.25 + .75 * swirl));
  col *= mix(.72, 1.0, edge);

  // Stars: cream core, a gold halo, then turquoise and cobalt rings like brushed circles.
  for (int i = 0; i < ${STARS.length}; i++) {
    float s = length(stars[i]); vec3 c = stars[i] / s;
    float a = chord(d, c) / s;
    if (a > .07) continue;
    float pulse = .9 + .1 * sin(t * 1.3 + float(i) * 2.1);
    float wobble = a + (stroke - .5) * .006;
    vec3 ring = mix(turquoise * 1.1, cream, .5 + .5 * sin(wobble * 260.0 - t * .5));
    col = mix(col, ring, smoothstep(.07, .035, a) * .75);
    col = mix(col, ochre, smoothstep(.03, .014, wobble) * pulse);
    col = mix(col, vec3(1.0, .97, .82), smoothstep(.011, .005, a));
  }
  // Crescent moon in a golden ring.
  float ma = chord(d, moon);
  vec3 off = normalize(moon + vec3(.03, .022, .02));
  float mb = chord(d, off);
  float mw = ma + (stroke - .5) * .008;
  col = mix(col, mix(ochre, cream, .5 + .5 * sin(mw * 150.0)), smoothstep(.11, .06, ma) * .8);
  col = mix(col, vec3(.98, .74, .25), smoothstep(.055, .045, ma));
  col = mix(col, vec3(1.0, .9, .5), smoothstep(.034, .028, ma) * smoothstep(.022, .03, mb));
  // A sprinkle of tiny stars between the strokes.
  float sp = n3(d * 160.0); col = mix(col, cream, smoothstep(.84, .9, sp) * smoothstep(.02, .2, el));

  // To linear, then melt into the fog at the hills.
  col = pow(col, vec3(2.2)) * .85;
  col = mix(horizon, col, smoothstep(-.02, .1, el));
  gl_FragColor = vec4(col, 1.0);
}`;
