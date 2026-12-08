import { Mesh, MeshGeometry, Shader, UniformGroup } from 'pixi.js'
import fragmentSource from '../shaders/qi-shader.frag?raw'
import vertexSource from '../shaders/qi-shader.vert?raw'

export type RgbTuple = readonly [number, number, number]

export interface QiFogPalette {
  deep: RgbTuple
  dark: RgbTuple
  mid: RgbTuple
  highlight: RgbTuple
}

export const QI_FOG_PALETTES = {
  azure: {
    deep: [0.0, 0.008, 0.025],
    dark: [0.012, 0.055, 0.16],
    mid: [0.04, 0.22, 0.54],
    highlight: [0.18, 0.56, 0.88],
  },
  cinnabar: {
    deep: [0.022, 0.006, 0.002],
    dark: [0.14, 0.032, 0.012],
    mid: [0.48, 0.11, 0.035],
    highlight: [0.82, 0.32, 0.06],
  },
  sage: {
    deep: [0.035, 0.055, 0.042],
    dark: [0.13, 0.18, 0.145],
    mid: [0.34, 0.41, 0.34],
    highlight: [0.61, 0.67, 0.57],
  },
} as const satisfies Record<string, QiFogPalette>

export function createQiFogMesh(palette: QiFogPalette) {
  const uniforms = new UniformGroup({
    uTime: { value: 0, type: 'f32' },
    uColorDeep: { value: new Float32Array(palette.deep), type: 'vec3<f32>' },
    uColorDark: { value: new Float32Array(palette.dark), type: 'vec3<f32>' },
    uColorMid: { value: new Float32Array(palette.mid), type: 'vec3<f32>' },
    uColorHighlight: { value: new Float32Array(palette.highlight), type: 'vec3<f32>' },
  })

  const shader = Shader.from({
    gl: {
      vertex: vertexSource,
      fragment: fragmentSource,
    },
    resources: {
      uniforms,
    },
  })

  const geometry = new MeshGeometry({
    positions: new Float32Array([
      -1,
      -1,
      1,
      -1,
      -1,
      1,
      1,
      1,
    ]),
    indices: new Uint32Array([0, 1, 2, 1, 3, 2]),
  })

  const mesh = new Mesh({ geometry, shader })

  return { mesh, uniforms }
}
