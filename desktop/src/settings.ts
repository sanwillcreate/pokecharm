import { companions, type CompanionId } from '../../src/companions'

// Shared by the dashboard and the companion window. Both windows run in the same
// app origin, so they read and write the same stored settings.
export type CompanionSize = 'small' | 'medium' | 'large'

// Sprite display heights in CSS pixels. These match the website installer's size options.
export const SIZE_PX: Record<CompanionSize, number> = { small: 72, medium: 96, large: 128 }
export const SIZE_LABELS: Record<CompanionSize, string> = { small: 'Small', medium: 'Medium', large: 'Large' }
export const NAME_MAX_LENGTH = 18

export interface Position {
  x: number // logical pixels
  y: number
}

export interface Settings {
  companionId: CompanionId
  name: string
  size: CompanionSize
  position: Position | null
  soundEnabled: boolean
}

const STORAGE_KEY = 'pokecharm.desktop.settings.v1'
const companionIds = companions.map((companion) => companion.id)

export function defaultSettings(): Settings {
  const first = companions[0]
  return { companionId: first.id, name: first.defaultName, size: 'medium', position: null, soundEnabled: true }
}

export function companionDefaultName(id: CompanionId) {
  return companions.find((companion) => companion.id === id)?.defaultName ?? 'Companion'
}

export function loadSettings(): Settings {
  const fallback = defaultSettings()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    const parsed = JSON.parse(raw) as Partial<Settings>
    const companionId = companionIds.includes(parsed.companionId as CompanionId)
      ? (parsed.companionId as CompanionId)
      : fallback.companionId
    const size = parsed.size && parsed.size in SIZE_PX ? parsed.size : fallback.size
    const name = typeof parsed.name === 'string' ? parsed.name.trim().slice(0, NAME_MAX_LENGTH) : ''
    const position =
      parsed.position && Number.isFinite(parsed.position.x) && Number.isFinite(parsed.position.y)
        ? { x: parsed.position.x, y: parsed.position.y }
        : null
    const soundEnabled = typeof parsed.soundEnabled === 'boolean' ? parsed.soundEnabled : true
    return { companionId, size, name: name || companionDefaultName(companionId), position, soundEnabled }
  } catch {
    return fallback
  }
}

export function saveSettings(next: Settings) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
}

// Window size for a companion. The window has a row of controls above the sprite, a row for
// the reaction text, and a row for the name below. Those rows are reserved in the window, so the
// sprite is never covered by them.
export function companionWindowSize(size: CompanionSize): { width: number; height: number } {
  const sprite = SIZE_PX[size]
  return { width: Math.max(160, Math.round(sprite * 1.5) + 16), height: sprite + 96 }
}
