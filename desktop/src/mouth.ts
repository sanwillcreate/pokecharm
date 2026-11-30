import type { CompanionId } from '../../src/companions'

// Where the speech bubble attaches: the mouth, in pixels of one animation cell, before scaling.
// These are ESTIMATES, read by eye from the first idle frame of each sprite sheet (see the cell sizes
// in each atlas). Check them on screen and correct the numbers here. The bubble is placed relative to
// this point, so a small error moves the bubble by the same small amount.
export const MOUTH_CELL: Record<CompanionId, { x: number; y: number }> = {
  spark: { x: 86, y: 124 },
  ember: { x: 121, y: 109 },
  tide: { x: 139, y: 127 },
  moss: { x: 146, y: 145 },
}
