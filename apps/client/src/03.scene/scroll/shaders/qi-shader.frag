precision highp float;
uniform float uTime;
uniform vec3 uColorDeep;
uniform vec3 uColorDark;
uniform vec3 uColorMid;
uniform vec3 uColorHighlight;
varying vec2 vUv;

float hash(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453123);
}

float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
    for (int i = 0; i < 5; ++i) {
        v += a * noise(p);
        p = rot * p * 2.0 + vec2(100.0);
        a *= 0.5;
    }
    return v;
}

void main() {
    vec2 uv = vUv * 2.0; // scale up the pattern
    
    vec2 q = vec2(0.0);
    q.x = fbm(uv + 0.05 * uTime);
    q.y = fbm(uv + vec2(1.0));

    vec2 r = vec2(0.0);
    r.x = fbm(uv + 1.0 * q + vec2(1.7, 9.2) + 0.1 * uTime);
    r.y = fbm(uv + 1.0 * q + vec2(8.3, 2.8) + 0.08 * uTime);

    float f = fbm(uv + r);
    
    // Daoist Qi mist palette
    vec3 color = mix(uColorDeep, uColorDark, clamp((f * f) * 3.0, 0.0, 1.0));
    color = mix(color, uColorMid, clamp(length(q), 0.0, 1.0));
    color = mix(color, uColorHighlight, clamp(length(r.x) * 1.5, 0.0, 1.0));

    // Premultiplied alpha keeps the background visible through the moving Qi.
    float alpha = 0.18 + smoothstep(0.2, 0.75, f) * 0.62;
    gl_FragColor = vec4(color * f * 1.5 * alpha, alpha);
}
