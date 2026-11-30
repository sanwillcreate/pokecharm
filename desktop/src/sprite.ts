import { getCreatureForCompanion, loadCreature, type LoadedCreature } from '../../src/creature-registry'
import { createAnimationController, type AnimationState } from '../../src/creature-animation'
import type { CompanionId } from '../../src/companions'
import { MOUTH_CELL } from './mouth'

export interface MountedSprite {
  // Plays an animation by name. Check has() first: a missing name falls back to idle.
  play(state: string): void
  // True when the companion's atlas contains this animation.
  has(name: string): boolean
  // Mouth position in CSS pixels inside the art box, before any horizontal flip.
  mouth: { x: number; y: number }
  // Bounds of the drawn pixels in CSS pixels inside the art box, before any horizontal flip.
  visible: { left: number; top: number; right: number; bottom: number }
  destroy(): void
}

// Renders a companion's real sprite sheet with the existing animation controller.
// displayHeight sets the on-screen size; the controller scales by that value, so pixel
// art stays at whole-pixel scale rather than being stretched with CSS.
export async function mountCompanionSprite(
  wrapper: HTMLElement,
  sprite: HTMLElement,
  companionId: CompanionId,
  displayHeight: number,
): Promise<MountedSprite> {
  const config = getCreatureForCompanion(companionId)
  if (!config) throw new Error(`No artwork is registered for ${companionId}`)
  const loaded: LoadedCreature = await loadCreature(config)
  const sized: LoadedCreature = { ...loaded, displayHeight }
  const controller = createAnimationController()
  controller.bind(sprite, wrapper)
  controller.setCreature(sized)
  // The controller scales by displayHeight / cell height, so the mouth scales the same way.
  const scale = displayHeight / loaded.cell[1]
  const mouthCell = MOUTH_CELL[companionId]
  return {
    play: (state) => controller.play(state as AnimationState),
    has: (name) => Object.prototype.hasOwnProperty.call(loaded.animations, name),
    mouth: { x: mouthCell.x * scale, y: mouthCell.y * scale },
    visible: {
      left: loaded.visualBounds.left * scale,
      top: loaded.visualBounds.top * scale,
      right: loaded.visualBounds.right * scale,
      bottom: loaded.visualBounds.bottom * scale,
    },
    destroy: () => controller.destroy(),
  }
}
