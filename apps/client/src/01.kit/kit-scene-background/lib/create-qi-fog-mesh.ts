import type { QiFogPalette } from '../model/qi-fog-palettes'
import { Mesh, MeshGeometry, Shader, UniformGroup } from 'pixi.js'
import fragmentSource from '../shaders/qi-shader.frag?raw'
import vertexSource from '../shaders/qi-shader.vert?raw'

export function createQiFogMesh(palette: QiFogPalette) {
  const uniforms = new UniformGroup({
    uPulse: { value: 0, type: 'f32' },
    uFlow: { value: new Float32Array(palette.flow), type: 'vec3<f32>' },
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

  return {
    mesh,
    uniforms,
    destroy() {
      mesh.destroy()
      geometry.destroy()
      shader.destroy()
    },
  }
}
