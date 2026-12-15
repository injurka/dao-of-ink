import { describe, expect, it } from 'bun:test'
import { chooseCoachSide } from './coach-placement'

describe('chooseCoachSide', () => {
  it('keeps right placement when there is enough space on the right even if left space is larger', () => {
    const side = chooseCoachSide(
      { top: 360, bottom: 388, left: 760, right: 830 },
      { width: 264, height: 100 },
      { width: 1280, height: 720 },
      'right',
    )

    expect(side).toBe('right')
  })

  it('falls back to bottom or top before left when right placement does not fit', () => {
    const sideWithBottom = chooseCoachSide(
      { top: 360, bottom: 388, left: 980, right: 1050 },
      { width: 264, height: 100 },
      { width: 1280, height: 720 },
      'right',
    )

    expect(sideWithBottom).toBe('bottom')

    const sideWithTop = chooseCoachSide(
      { top: 480, bottom: 508, left: 980, right: 1050 },
      { width: 264, height: 100 },
      { width: 1280, height: 600 },
      'right',
    )

    expect(sideWithTop).toBe('top')
  })

  it('falls back to top when bottom placement does not fit', () => {
    const side = chooseCoachSide(
      { top: 480, bottom: 508, left: 760, right: 830 },
      { width: 264, height: 100 },
      { width: 1280, height: 580 },
      'bottom',
    )

    expect(side).toBe('top')
  })

  it('chooses the side with maximum space in auto mode', () => {
    const side = chooseCoachSide(
      { top: 360, bottom: 388, left: 760, right: 830 },
      { width: 264, height: 100 },
      { width: 1280, height: 720 },
      'auto',
    )

    expect(side).toBe('left')
  })
})
