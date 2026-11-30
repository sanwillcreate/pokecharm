// Pure interaction rules for the companion. No DOM and no Tauri, so Node can test them directly.

// Window for counting clicks in one sequence. It must be at least the operating system's double-click
// time (500 ms on Windows by default), or a triple-click's third click can arrive after a double-click
// has already fired.
export const MULTI_CLICK_WINDOW_MS = 600

// Idle time before the companion falls asleep. Hover, clicks, and drags all count as interaction.
export const IDLE_SLEEP_MS = 60_000

export const GREETING_TEXT = 'hi master'
export const SLEEPY_TEXT = 'ah! feeling sleepy'

// Counts the clicks in one sequence from timestamps. A click within MULTI_CLICK_WINDOW_MS of the previous
// one continues the sequence. The count stops at 3, so a fourth fast click still counts as a triple.
export class ClickSequence {
  private count = 0
  private lastClick = Number.NEGATIVE_INFINITY

  record(now: number): 1 | 2 | 3 {
    const continues = now - this.lastClick <= MULTI_CLICK_WINDOW_MS
    this.count = continues ? Math.min(this.count + 1, 3) : 1
    this.lastClick = now
    return this.count as 1 | 2 | 3
  }
}

// Tracks idle time. poll() reports 'sleep' once per idle period, so the sleep message is not repeated.
// touch() reports 'wake' when a sleeping companion is interacted with, and resets the idle timer.
export class IdleTracker {
  private lastTouch: number
  private sleeping = false
  private readonly idleMs: number

  constructor(idleMs: number, now: number) {
    this.idleMs = idleMs
    this.lastTouch = now
  }

  touch(now: number): 'wake' | null {
    this.lastTouch = now
    if (!this.sleeping) return null
    this.sleeping = false
    return 'wake'
  }

  poll(now: number): 'sleep' | null {
    if (this.sleeping || now - this.lastTouch < this.idleMs) return null
    this.sleeping = true
    return 'sleep'
  }

  get isSleeping(): boolean {
    return this.sleeping
  }
}
