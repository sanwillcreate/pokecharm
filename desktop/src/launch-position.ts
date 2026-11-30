// Launch placement for companion windows. Pure functions, so they can be tested without a window.
// All values are logical (CSS) pixels.

export type Rect = { x: number; y: number; width: number; height: number }
export type WindowSize = { width: number; height: number }
export type Point = { x: number; y: number }

// Gap between a launched companion and the right and bottom edges of the usable area.
export const LAUNCH_MARGIN = 16

// Bottom-right corner of a usable area, inset by the margin. If the window is larger than the area,
// the result is clamped to the top-left corner, so the window never starts off-screen.
export function bottomRightPosition(area: Rect, size: WindowSize, margin = LAUNCH_MARGIN): Point {
  const x = area.x + area.width - size.width - margin
  const y = area.y + area.height - size.height - margin
  return { x: Math.max(area.x, x), y: Math.max(area.y, y) }
}

// True when the whole window lies inside the usable area.
export function fitsInside(area: Rect, position: Point, size: WindowSize): boolean {
  return (
    position.x >= area.x &&
    position.y >= area.y &&
    position.x + size.width <= area.x + area.width &&
    position.y + size.height <= area.y + area.height
  )
}
