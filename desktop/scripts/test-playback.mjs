// Tests for click-sound playback guard. Run with:
//   node --experimental-strip-types scripts/test-playback.mjs
import assert from 'node:assert/strict'
import { LOAD_RESERVE_MS, PlaybackTracker } from '../src/playback.ts'

// A second click while the sound is playing does not start another playback.
{
  const t = new PlaybackTracker()
  const id = t.begin(0, 1000)
  assert.equal(t.isPlaying(500), true, 'playing during the sound')
  t.end(id)
  assert.equal(t.isPlaying(500), false, 'free after the sound ends')
}

// A reservation made before the file loads blocks a second click in the same moment.
{
  const t = new PlaybackTracker()
  const reservation = t.begin(0, LOAD_RESERVE_MS)
  assert.equal(t.isPlaying(10), true, 'reserved while loading')
  t.end(reservation)
  assert.equal(t.isPlaying(10), false, 'released when loading fails')
}

// A sound that never reports "ended" does not block playback forever: its duration is enough.
{
  const t = new PlaybackTracker()
  t.begin(0, 1000)
  assert.equal(t.isPlaying(1000 + 100), true, 'still inside duration plus safety')
  assert.equal(t.isPlaying(60_000), false, 'finished by the clock even without an ended event')
}

// Several overlapping records: the tracker reports playing until all have finished.
{
  const t = new PlaybackTracker()
  const a = t.begin(0, 1000)
  t.begin(0, 3000)
  t.end(a)
  assert.equal(t.isPlaying(2000), true, 'still playing while the longer one runs')
  assert.equal(t.isPlaying(5000), false, 'free once everything has finished')
}

// clear() frees everything, as stop() does when sound is switched off.
{
  const t = new PlaybackTracker()
  t.begin(0, 10_000)
  t.clear()
  assert.equal(t.isPlaying(1), false)
}

console.log('playback tests passed')
