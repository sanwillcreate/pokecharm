import { loadSettings } from './settings'
import { LOAD_RESERVE_MS, PlaybackTracker } from './playback'

// Click sound. Each companion plays sound/<companion-id>.mp3, copied into the app at build time
// by scripts/prepare-assets.mjs. The file is fetched and decoded with the Web Audio API.
//
// Audio can only start during a user gesture, so the AudioContext is resumed synchronously inside
// the click handler, before any await. A failed load is logged and retried on the next click
// rather than disabling sound for good.
export interface ClickSound {
  play(enabled: boolean): void
  stop(): void
}

let sharedContext: AudioContext | null = null

function audioContext(): AudioContext | null {
  if (sharedContext) return sharedContext
  const Ctor =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Ctor) {
    console.error('Click sound: Web Audio is not available in this web view.')
    return null
  }
  sharedContext = new Ctor()
  return sharedContext
}

export function createClickSound(companionId: string): ClickSound {
  let buffer: AudioBuffer | null = null
  let loading: Promise<AudioBuffer | null> | null = null
  // The sources that are playing now, by playback id, so stop() can end them.
  const active = new Map<number, AudioBufferSourceNode>()
  // One tracker per companion: a click cannot start this sound again while it is still playing or loading.
  const tracker = new PlaybackTracker()

  const load = (): Promise<AudioBuffer | null> => {
    if (buffer) return Promise.resolve(buffer)
    if (!loading) {
      loading = (async () => {
        try {
          const url = `/sound/${companionId}.mp3`
          const response = await fetch(url)
          if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`)
          const bytes = await response.arrayBuffer()
          const context = audioContext()
          if (!context) return null
          buffer = await context.decodeAudioData(bytes)
          return buffer
        } catch (error) {
          console.error(`Click sound for "${companionId}" could not be loaded:`, error)
          loading = null // try again on the next click
          return null
        }
      })()
    }
    return loading
  }

  // Fetch and decode ahead of the first click. This does not need a user gesture.
  void load()

  return {
    play(enabled) {
      if (!enabled) return
      const context = audioContext()
      if (!context) return
      // Synchronous, inside the click: this is what lets the web view start audio.
      void context.resume().catch((error: unknown) => console.error('Click sound: AudioContext.resume failed', error))

      const now = performance.now()
      // Already playing or loading: do not start another copy on top of it.
      if (tracker.isPlaying(now)) return
      const reservation = tracker.begin(now, LOAD_RESERVE_MS)

      load()
        .then((decoded) => {
          tracker.end(reservation)
          // Check the setting again here, so turning sound off while a file is still loading
          // also stops this playback.
          if (!decoded || !loadSettings().soundEnabled) return
          const source = context.createBufferSource()
          source.buffer = decoded
          source.connect(context.destination)
          const playback = tracker.begin(performance.now(), decoded.duration * 1000)
          active.set(playback, source)
          const finish = () => {
            tracker.end(playback)
            active.delete(playback)
          }
          source.onended = finish
          try {
            source.start()
          } catch (error) {
            finish()
            console.error(`Click sound for "${companionId}" could not start:`, error)
          }
        })
        .catch((error: unknown) => {
          tracker.end(reservation)
          console.error(`Click sound for "${companionId}" failed:`, error)
        })
    },
    stop() {
      active.forEach((source) => {
        try {
          source.stop()
        } catch {
          // Already finished.
        }
      })
      active.clear()
      tracker.clear()
    },
  }
}
