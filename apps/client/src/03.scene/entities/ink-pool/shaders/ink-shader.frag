uniform float uTime;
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
    vec2 shift = vec2(100.0);
    mat2 rot = mat2(cos(0.5), sin(0.5), -sin(0.5), cos(0.5));
    for (int i = 0; i < 5; ++i) {
        v += a * noise(p);
        p = rot * p * 2.0 + shift;
        a *= 0.5;
    }
    return v;
}

void main() {
    vec2 uv = vUv;
    
    // Create a fluid-like swirling motion
    vec2 q = vec2(0.);
    q.x = fbm(uv + 0.00 * uTime);
    q.y = fbm(uv + vec2(1.0));

    vec2 r = vec2(0.);
    r.x = fbm(uv + 1.0 * q + vec2(1.7, 9.2) + 0.15 * uTime);
    r.y = fbm(uv + 1.0 * q + vec2(8.3, 2.8) + 0.126 * uTime);

    float f = fbm(uv + r);
    
    // Ink colors: dark base with some magical dark blue/purple highlights
    vec3 color = mix(vec3(0.01, 0.01, 0.03), vec3(0.05, 0.07, 0.15), clamp((f*f)*4.0, 0.0, 1.0));
    color = mix(color, vec3(0.1, 0.15, 0.25), clamp(length(q), 0.0, 1.0));
    color = mix(color, vec3(0.0, 0.0, 0.0), clamp(length(r.x), 0.0, 1.0));

    // Magical edge highlight
    float edge = smoothstep(0.4, 0.6, f);
    color += vec3(0.1, 0.2, 0.3) * edge * 0.4;

    // Fade edges to make it look like a pool
    float dist = distance(uv, vec2(0.5));
    float alpha = smoothstep(0.5, 0.4, dist);

    gl_FragColor = vec4(color, alpha);
}
