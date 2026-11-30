// Tracks whether a sound is still playing, using wall-clock time. A playback counts as finished when its
// duration has passed, even if the audio engine never reports "ended". So a sound that stalls cannot block
// the next click for good.

// Time allowed for a sound to load and decode after a click, before its reservation expires.
export const LOAD_RESERVE_MS = 15_000

// Extra time added after a sound's duration, so it is never considered finished too early.
const SAFETY_MS = 250

export class PlaybackTracker {
  private readonly endsAt = new Map<number, number>()
  private nextId = 1

  // True while any playback (or a reservation for one) is still running at the given time.
  isPlaying(now: number): boolean {
    for (const [id, end] of this.endsAt) {
      if (end <= now) this.endsAt.delete(id)
    }
    return this.endsAt.size > 0
  }

  // Marks a playback as running for durationMs from now, and returns an id for end().
  begin(now: number, durationMs: number): number {
    const id = this.nextId++
    this.endsAt.set(id, now + durationMs + SAFETY_MS)
    return id
  }

  end(id: number): void {
    this.endsAt.delete(id)
  }

  clear(): void {
    this.endsAt.clear()
  }
}
