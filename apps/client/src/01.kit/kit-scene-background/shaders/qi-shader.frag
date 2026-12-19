precision highp float;
uniform float uTime;
uniform float uPulse;
uniform vec3 uFlow;
uniform vec3 uColorDeep;
uniform vec3 uColorDark;
uniform vec3 uColorMid;
uniform vec3 uColorHighlight;
varying vec2 vUv;

float hash(vec2 p) {
    vec3 h = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    h += dot(h, h.yzx + 33.33);
    return fract((h.x + h.y) * h.z);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
        mix(hash(i), hash(i + vec2(1., 0.)), f.x),
        mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x),
        f.y
    );
}

// Three octaves per layer. Rotate the grain to break up the grid.
float wash(vec2 p) {
    const mat2 turn = mat2(1.6, 1.2, -1.2, 1.6);
    float v = noise(p) * 0.57;
    p = turn * p + 7.1;
    v += noise(p) * 0.29;
    return v + noise(turn * p) * 0.14;
}

void main() {
    float t = uTime * 0.055;
    vec2 p = vUv * vec2(3.2, 4.1);
    float back = wash(p * 0.78 + vec2(-t, 0.32 * t));
    float wind = wash(p + vec2(t * 0.65, back * 1.8 - t)) - 0.5;
    float silk = wash(p * vec2(1.0, 1.9) + vec2(wind, 2.6 * wind) - t * 1.5);
    float height = uFlow.x + (vUv.x - 0.5) * uFlow.y;
    float d = (vUv.y - height) / uFlow.z + wind * 1.8 + (back - 0.5);
    float banks = 1.0 - smoothstep(0.08, 1.6, abs(d));
    float veil = banks * smoothstep(0.08, 0.92, silk);
    float thread = 1.0 - smoothstep(0.0, 0.12, abs(d + silk - 0.55));

    // A soft wave travelling outwards after a brush stroke or a placed tablet.
    float pulse = sin(uPulse * 3.141593);
    float radius = length((vUv - 0.5) * vec2(1.45, 1.0));
    float wave = pulse * (1.0 - smoothstep(0.0, 0.24, abs(radius - (0.25 + 0.55 * (1.0 - uPulse)))));

    vec3 ink = mix(uColorDeep, uColorDark, 0.44 + 0.54 * back);
    vec3 mist = mix(uColorMid, uColorHighlight, clamp(0.24 + 0.66 * silk + 0.26 * wave, 0.0, 1.0));
    float light = clamp(0.14 * back + 0.76 * veil + 0.16 * thread + wave * 0.28, 0.0, 1.0);
    float alpha = 0.48 + 0.13 * wind + 0.1 * veil;
    gl_FragColor = vec4(mix(ink, mist, light) * alpha, alpha);
}
