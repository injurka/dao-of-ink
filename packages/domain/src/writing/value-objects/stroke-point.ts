export interface StrokePoint {
  x: number
  y: number
}

/** Один нарисованный штрих — последовательность точек от касания до отпускания */
export type DrawnStroke = StrokePoint[]
