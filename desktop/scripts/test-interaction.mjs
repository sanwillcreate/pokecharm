// Tests for the companion's interaction rules. Run with:
//   node --experimental-strip-types scripts/test-interaction.mjs
import assert from 'node:assert/strict'
import { ClickSequence, IdleTracker, IDLE_SLEEP_MS, MULTI_CLICK_WINDOW_MS, GREETING_TEXT, SLEEPY_TEXT } from '../src/interaction.ts'

// Self-counted clicks, from timestamps.
{
  const clicks = new ClickSequence()
  assert.equal(clicks.record(1000), 1, 'first click is a single')
  assert.equal(clicks.record(1200), 2, 'second click within the window is a double')
  assert.equal(clicks.record(1400), 3, 'third click within the window is a triple')
  assert.equal(clicks.record(1600), 3, 'a fourth fast click stays a triple')
}
{
  const clicks = new ClickSequence()
  clicks.record(1000)
  assert.equal(clicks.record(1000 + MULTI_CLICK_WINDOW_MS), 2, 'exactly at the window still continues')
  assert.equal(clicks.record(1000 + 2 * MULTI_CLICK_WINDOW_MS + 1), 1, 'after the window a new sequence starts')
}
{
  const clicks = new ClickSequence()
  clicks.record(0)
  clicks.record(100)
  assert.equal(clicks.record(100 + MULTI_CLICK_WINDOW_MS + 1), 1, 'a slow third click is not a triple')
}

// Triple-click window must cover the typical 500 ms OS double-click time.
assert.ok(MULTI_CLICK_WINDOW_MS >= 500, 'multi-click window must be at least 500 ms')

// Messages.
assert.equal(GREETING_TEXT, 'hi master')
assert.equal(SLEEPY_TEXT, 'ah! feeling sleepy')

// Idle: no sleep before 60 seconds.
{
  const tracker = new IdleTracker(IDLE_SLEEP_MS, 0)
  assert.equal(tracker.poll(IDLE_SLEEP_MS - 1), null)
  assert.equal(tracker.isSleeping, false)
}

// Idle: sleep exactly once after 60 seconds, not repeated while idle.
{
  const tracker = new IdleTracker(IDLE_SLEEP_MS, 0)
  assert.equal(tracker.poll(IDLE_SLEEP_MS), 'sleep')
  assert.equal(tracker.isSleeping, true)
  assert.equal(tracker.poll(IDLE_SLEEP_MS + 1000), null)
  assert.equal(tracker.poll(IDLE_SLEEP_MS + 60000), null)
}

// Interaction resets the idle timer.
{
  const tracker = new IdleTracker(IDLE_SLEEP_MS, 0)
  assert.equal(tracker.touch(50000), null)
  assert.equal(tracker.poll(IDLE_SLEEP_MS), null, 'timer was reset at 50 s, so no sleep at 60 s')
  assert.equal(tracker.poll(50000 + IDLE_SLEEP_MS), 'sleep')
}

// Interaction wakes a sleeping companion, reports it once, and restarts the timer.
{
  const tracker = new IdleTracker(IDLE_SLEEP_MS, 0)
  tracker.poll(IDLE_SLEEP_MS)
  assert.equal(tracker.touch(IDLE_SLEEP_MS + 5), 'wake')
  assert.equal(tracker.isSleeping, false)
  assert.equal(tracker.touch(IDLE_SLEEP_MS + 10), null, 'second interaction is not another wake')
  assert.equal(tracker.poll(IDLE_SLEEP_MS + 10 + IDLE_SLEEP_MS - 1), null)
  assert.equal(tracker.poll(IDLE_SLEEP_MS + 10 + IDLE_SLEEP_MS), 'sleep', 'sleeps again after a fresh idle period')
}

console.log('interaction tests passed')
