import type { InkstoneTool } from './inkstone-layout'
import { Container, FillGradient, Graphics, Rectangle, Text } from 'pixi.js'
import { PAPER_SIZE } from './inkstone-layout'

function gradient(light: number, dark: number, horizontal = false) {
  return new FillGradient({
    end: horizontal ? { x: 1, y: 0 } : { x: 0, y: 1 },
    colorStops: [{ offset: 0, color: light }, { offset: 1, color: dark }],
  })
}

export function destroyInkstoneTree(root: Container) {
  const gradients = new Set<FillGradient>()

  function collect(node: Container) {
    if (node instanceof Graphics) {
      for (const instruction of node.context.instructions) {
        if (instruction.action === 'fill' && 'style' in instruction.data && typeof instruction.data.style !== 'number' && instruction.data.style.fill instanceof FillGradient)
          gradients.add(instruction.data.style.fill)
      }
    }

    node.children.forEach(collect)
  }

  collect(root)
  root.destroy({ children: true })

  for (const fill of gradients)
    fill.destroy()
}

export function createInkstone() {
  const stone = new Graphics()
    .ellipse(
      6,
      21,
      174,
      108,
    )
    .fill({ color: 0x160D08, alpha: 0.62 })
    .ellipse(
      1,
      11,
      170,
      105,
    )
    .fill(gradient(0x413B32, 0x131413))
    .ellipse(
      0,
      0,
      170,
      103,
    )
    .fill(gradient(0x666054, 0x262724))
    .ellipse(
      0,
      0,
      168,
      101,
    )
    .stroke({ width: 2, color: 0x9D8B6F, alpha: 0.5 })
    .ellipse(
      -1,
      -1,
      151,
      87,
    )
    .fill(0x201E1A)
    .ellipse(
      0,
      1,
      147,
      82,
    )
    .fill(gradient(0x272622, 0x47473D))
    .ellipse(
      0,
      0,
      149,
      85,
    )
    .stroke({ width: 2, color: 0xA9997B, alpha: 0.33 })

  for (let i = 0; i < 250; i++) {
    const angle = i * 2.399963
    const radius = Math.sqrt((i + 1) / 250)
    const x = Math.cos(angle) * radius * 168
    const y = Math.sin(angle) * radius * 100

    stone.ellipse(
      x,
      y,
      0.45 + i % 4 * 0.26,
      0.5,
    )
      .fill({ color: i % 3 ? 0xB5AB91 : 0x10100E, alpha: 0.16 })
  }

  return stone
}

export function createSamplePaper() {
  const w = PAPER_SIZE.x / 2
  const h = PAPER_SIZE.y / 2
  const paper = new Graphics()
    .roundRect(
      -w + 5,
      -h + 9,
      w * 2,
      h * 2,
      4,
    )
    .fill({ color: 0x140B05, alpha: 0.58 })
    .poly([-w, -h + 2, w - 5, -h, w, h - 4, -w + 2, h], true)
    .fill(gradient(0xF4DFAD, 0xC3A475))
    .rect(
      -w + 10,
      -h + 10,
      w * 2 - 20,
      h * 2 - 20,
    )
    .stroke({ width: 1, color: 0x8E573D, alpha: 0.32 })
    .moveTo(-w + 22, 15)
    .lineTo(w - 22, 15)
    .stroke({ width: 1, color: 0x83573A, alpha: 0.24 })
    .roundRect(
      w - 31,
      h - 36,
      16,
      16,
      2,
    )
    .stroke({ width: 1, color: 0x9C4636, alpha: 0.55 })

  for (let i = 0; i < 90; i++) {
    const x = (i * 43.27 % 206) - 103
    const y = (i * 24.7 % 129) - 64

    paper.ellipse(
      x,
      y,
      1.3,
      0.45,
    ).fill({ color: 0x947348, alpha: 0.12 })
  }

  return paper
}

const toolLabels: Record<InkstoneTool, string> = {
  dropper: 'Пипетка',
  stick: 'Брусок',
  brush: 'Кисть',
  cloth: 'Тряпочка',
}

export function createToolLabel(tool: InkstoneTool) {
  const label = new Text({
    text: toolLabels[tool],
    style: {
      fontFamily: 'Maple Mono CN, monospace',
      fill: 0xF3D7AB,
      fontSize: 15,
      dropShadow: { alpha: 0.8, distance: 1, blur: 4 },
    },
  })

  label.anchor.set(0.5, 0)

  return label
}

function drawDropper() {
  return new Graphics()
    .ellipse(
      -34,
      3,
      43,
      13,
    )
    .fill({ color: 0x150D08, alpha: 0.5 })
    .roundRect(
      -96,
      -19,
      39,
      31,
      12,
    )
    .fill(gradient(0xBF945D, 0x533520))
    .roundRect(
      -65,
      -16,
      15,
      25,
      4,
    )
    .fill(gradient(0xDAC28C, 0x9B713A))
    .poly([-52, -13, -22, -11, 0, -4, 3, 0, -23, 3, -52, 8], true)
    .fill(gradient(0xD3E0CA, 0x547B76))
    .moveTo(-48, -9)
    .lineTo(-18, -7)
    .lineTo(-2, -2)
    .stroke({ color: 0xEFF4CF, alpha: 0.67, width: 2 })
}

function drawStick() {
  const stick = new Graphics()
    .ellipse(
      6,
      4,
      27,
      8,
    )
    .fill({ color: 0x15100B, alpha: 0.63 })
    .poly([-15, -52, 2, -62, 18, -53, 18, -1, 0, 6, -15, 0], true)
    .fill(0x171715)
    .poly([-15, -52, 0, -45, 0, 6, -15, 0], true)
    .fill(gradient(0x53504A, 0x23211D))
    .poly([-15, -52, 2, -62, 18, -53, 0, -45], true)
    .fill(0x6A6457)
    .poly([0, -45, 18, -53, 18, -1, 0, 6], true)
    .fill(gradient(0x35312C, 0x151416))
    .moveTo(9, -38)
    .lineTo(9, -15)
    .stroke({ width: 2, color: 0xBB975A, alpha: 0.72 })

  return stick
}

function drawBrush() {
  return new Graphics()
    .ellipse(
      -51,
      6,
      51,
      7,
    )
    .fill({ color: 0x160D07, alpha: 0.5 })
    .roundRect(
      -108,
      -12,
      72,
      12,
      5,
    )
    .fill(gradient(0xD9A25C, 0x674018))
    .roundRect(
      -51,
      -12.5,
      19,
      13,
      3,
    )
    .fill(gradient(0x665C4B, 0x241D19))
    .moveTo(-34, -12)
    .quadraticCurveTo(
      -15,
      -16,
      1,
      -1,
    )
    .quadraticCurveTo(
      -21,
      7,
      -34,
      1,
    )
    .closePath()
    .fill(gradient(0xD4B992, 0x241910, true))
    .moveTo(-103, -10)
    .lineTo(-54, -10)
    .stroke({ width: 1, color: 0xF1C47C, alpha: 0.65 })
}

function drawCloth() {
  return new Graphics()
    .roundRect(
      -39,
      -19,
      82,
      49,
      9,
    )
    .fill({ color: 0x1E130A, alpha: 0.55 })
    .poly([-41, -21, 38, -25, 43, 20, -35, 25], true)
    .fill(gradient(0xC0AD89, 0x88765D))
    .poly([-41, -21, 34, -25, 37, 11, -34, 14], true)
    .fill(gradient(0xD5C4A4, 0xA38B6D))
    .moveTo(-34, 9)
    .lineTo(35, 6)
    .stroke({ width: 1, color: 0x6F5841, alpha: 0.58 })
    .moveTo(-40, -18)
    .lineTo(33, -22)
    .stroke({ width: 1, color: 0xEEE1C0, alpha: 0.7 })
}

const toolArt = {
  dropper: {
    draw: drawDropper,
    bounds: new Rectangle(
      -106,
      -31,
      120,
      53,
    ),
    restAngle: -0.14,
  },
  stick: {
    draw: drawStick,
    bounds: new Rectangle(
      -27,
      -72,
      54,
      91,
    ),
    restAngle: 0.34,
  },
  brush: {
    draw: drawBrush,
    bounds: new Rectangle(
      -118,
      -24,
      126,
      46,
    ),
    restAngle: 0.12,
  },
  cloth: {
    draw: drawCloth,
    bounds: new Rectangle(
      -49,
      -30,
      101,
      63,
    ),
    restAngle: -0.17,
  },
}

export function createInkstoneTool(tool: InkstoneTool) {
  const { draw, bounds, restAngle } = toolArt[tool]
  const node = new Container()

  node.eventMode = 'static'
  node.cursor = 'grab'
  node.hitArea = bounds
  node.rotation = restAngle
  node.addChild(draw())

  return { node, restAngle, label: createToolLabel(tool) }
}
