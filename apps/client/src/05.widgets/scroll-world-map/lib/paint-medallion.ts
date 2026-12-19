/** Draw once per shared parchment texture. Keep the centre clear for the puzzle. */
export function paintMedallion(ctx: CanvasRenderingContext2D, radius: number, trim: string) {
  ctx.save()
  ctx.translate(ctx.canvas.width / 2, ctx.canvas.height / 2)
  ctx.scale(radius / 400, radius / 400)
  ctx.save()
  ctx.beginPath()
  ctx.arc(
    0,
    0,
    399,
    0,
    Math.PI * 2,
  )
  ctx.clip()

  // Distant ridges, lake and receding banks, in translucent washes.
  ctx.fillStyle = '#294c4014'
  ctx.fill(new Path2D('M-400 50 Q-355 146 -314 152 L-293 143 L-256 177 L-245 172 Q-197 226 -143 240 Q-122 232 -93 254 L-43 265 L-6 249 L13 255 L85 217 L97 220 L169 178 L192 181 L239 129 L254 138 L325 49 L341 61 L400 13 V270 H-400Z'))
  ctx.fillStyle = '#3559431c'
  ctx.fill(new Path2D('M-400 98 L-307 197 L-281 188 L-253 209 L-238 202 Q-199 242 -164 247 L-133 277 H-400Z M400 69 L327 135 L298 132 L217 214 L199 212 L156 249 L74 272 H400Z'))
  ctx.fillStyle = '#1f403428'
  ctx.fill(new Path2D('M-400 170 L-267 241 L-244 238 L-163 278 L-110 282 L-250 299 L-400 290Z M400 137 L304 175 L253 231 L230 232 L189 271 L112 286 L400 292Z'))

  ctx.strokeStyle = '#475d463d'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.beginPath()

  for (let i = 0; i < 24; i++) {
    const x = Math.sin(i * 42) * 142
    const y = 273 + i * 3.2
    ctx.moveTo(x, y)
    ctx.lineTo(x + 14 + i % 5 * 10, y)
  }

  ctx.stroke()

  ctx.fillStyle = '#b04a3038'
  ctx.beginPath()
  ctx.arc(
    68,
    -252,
    37,
    0,
    2 * Math.PI,
  )
  ctx.fill()
  ctx.strokeStyle = '#534c394d'
  ctx.lineWidth = 3
  ctx.stroke(new Path2D('M-213 -194 H-97 C-119 -197 -111 -213 -97 -212 C-101 -236 -64 -238 -62 -217 C-39 -222 -39 -193 -63 -199 H-8 M-170 -183 H-75 M24 -234 H158 M86 -224 H198 M-26 -271 Q-10 -272 -5 -260 Q1 -277 19 -276 M-64 -255 Q-52 -255 -48 -247 Q-44 -256 -35 -258'))
  ctx.restore()

  // Repeating thunder-key fret cut into the walnut rim.
  ctx.strokeStyle = trim
  ctx.globalAlpha = 0.78
  ctx.lineWidth = 2.4
  const key = new Path2D('M-27 -420 H-4 V-404 H-20 V-412 H-13 M27 -404 H4 V-420 H20 V-412 H13')

  for (let i = 0; i < 48; i++) {
    ctx.stroke(key)
    ctx.rotate(Math.PI / 24)
  }

  ctx.restore()
}
