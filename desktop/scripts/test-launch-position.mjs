// Tests for companion launch placement. Run with:
//   node --experimental-strip-types scripts/test-launch-position.mjs
import assert from 'node:assert/strict'
import { LAUNCH_MARGIN, bottomRightPosition, fitsInside } from '../src/launch-position.ts'

const sizes = {
  small: { width: 160, height: 168 },
  medium: { width: 160, height: 192 },
  large: { width: 208, height: 224 },
}

// Bottom-right of a usable area with the margin, for every companion size.
const screen = { x: 0, y: 0, width: 1470, height: 956 }
for (const [name, size] of Object.entries(sizes)) {
  const p = bottomRightPosition(screen, size)
  assert.equal(p.x, screen.width - size.width - LAUNCH_MARGIN, `${name}: right edge`)
  assert.equal(p.y, screen.height - size.height - LAUNCH_MARGIN, `${name}: bottom edge`)
  assert.ok(fitsInside(screen, p, size), `${name}: fully inside`)
}

// A usable area that starts below a menu bar and stops above a Dock or taskbar.
{
  const area = { x: 0, y: 25, width: 1470, height: 900 }
  const p = bottomRightPosition(area, sizes.large)
  assert.equal(p.y, area.y + area.height - sizes.large.height - LAUNCH_MARGIN)
  assert.ok(fitsInside(area, p, sizes.large))
}

// A second display to the left of the main one has a negative x origin.
{
  const area = { x: -1920, y: 0, width: 1920, height: 1080 }
  const p = bottomRightPosition(area, sizes.medium)
  assert.equal(p.x, -LAUNCH_MARGIN - sizes.medium.width)
  assert.ok(fitsInside(area, p, sizes.medium))
}

// A window larger than its area is clamped to the top-left corner, never pushed off-screen.
assert.deepEqual(bottomRightPosition({ x: 0, y: 0, width: 100, height: 100 }, sizes.large), { x: 0, y: 0 })

// fitsInside rejects positions that start outside the area or run past an edge.
assert.equal(fitsInside(screen, { x: -1, y: 0 }, sizes.small), false, 'left of the area')
assert.equal(fitsInside(screen, { x: screen.width - sizes.small.width + 1, y: 0 }, sizes.small), false, 'right of the area')
assert.equal(fitsInside(screen, { x: 0, y: screen.height - sizes.small.height + 1 }, sizes.small), false, 'below the area')
assert.equal(fitsInside(screen, { x: 10, y: 10 }, sizes.small), true, 'inside')

// A saved position on a disconnected second display is outside every remaining area.
{
  const remaining = [{ x: 0, y: 0, width: 1470, height: 956 }]
  const savedOnRemovedMonitor = { x: 2000, y: 300 }
  assert.equal(remaining.some((area) => fitsInside(area, savedOnRemovedMonitor, sizes.large)), false)
}

console.log('launch position tests passed')
