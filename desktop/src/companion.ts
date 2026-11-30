import './styles/app.css'
import { invoke } from '@tauri-apps/api/core'
import { emit, listen } from '@tauri-apps/api/event'
import { getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'
import { reactionFor } from './reactions'
import { ClickSequence, GREETING_TEXT, IDLE_SLEEP_MS, IdleTracker, MULTI_CLICK_WINDOW_MS, SLEEPY_TEXT } from './interaction'
import { createClickSound } from './sound'
import { SIZE_PX, loadSettings, saveSettings, type Settings } from './settings'
import { mountCompanionSprite, type MountedSprite } from './sprite'
import { isTauri } from './tauri'

const REACTION_MS = 1400
const GREETING_MS = 3000

startCompanion()

// ---------- Companion window ----------

function startCompanion() {
  document.documentElement.dataset.view = 'companion'
  const settings = loadSettings()
  const displayHeight = SIZE_PX[settings.size]

  // Pointer tracking. A press counts as a click only if the pointer does not move first.
  let movedSincePress = false
  let pressed = false
  let pressX = 0
  let pressY = 0

  let sprite: MountedSprite | null = null

  // Layout: controls, reaction text, sprite and name are stacked in normal flow. Nothing is
  // positioned over the sprite, so the controls and text can never cover it.
  const app = document.querySelector<HTMLElement>('#app')!
  app.innerHTML = `
    <main class="companion-root">
      <div class="companion-controls">
        <button type="button" id="open-dashboard">Dashboard</button>
        <button type="button" id="quit">Quit</button>
      </div>
      <div class="companion-bubble-space" aria-hidden="true"></div>
      <div class="companion-stage" role="img" aria-label="Companion. Drag to move. Click for a reaction.">
        <div class="companion-art">
          <div class="companion-sprite"></div>
        </div>
      </div>
      <p class="companion-name"></p>
      <p class="companion-bubble" role="status" aria-live="polite"></p>
    </main>
  `

  const nameLabel = app.querySelector<HTMLElement>('.companion-name')!
  nameLabel.textContent = settings.name
  const bubble = app.querySelector<HTMLElement>('.companion-bubble')!
  const stage = app.querySelector<HTMLElement>('.companion-stage')!
  const art = app.querySelector<HTMLElement>('.companion-art')!
  const spriteElement = app.querySelector<HTMLElement>('.companion-sprite')!
  const clickSound = createClickSound(settings.companionId)

  // Facing. The sprite sheets face LEFT by default: the head is on the left and the tail on the
  // right in every walk frame. 'right' applies a horizontal flip. The flip is a CSS transform on
  // the wrapper, so the pixels stay crisp and the anchor stays centred.
  function setFacing(direction: 'left' | 'right') {
    art.style.transform = direction === 'right' ? 'scaleX(-1)' : ''
    if (bubble.classList.contains('is-visible')) placeBubble()
  }

  const root = app.querySelector<HTMLElement>('.companion-root')!

  // Places the speech bubble inside the window. It tries three positions in order: right of the mouth,
  // left of the mouth, then above the visible body. It takes the first one that lies fully inside the
  // window and overlaps the visible body least. If no position lies fully inside, it takes the
  // least-overlapping one moved back inside, and records that in data-placement. A flipped sprite mirrors
  // both the mouth and the visible body.
  function placeBubble() {
    const mouth = sprite?.mouth ?? { x: art.offsetWidth / 2, y: art.offsetHeight / 2 }
    const visible = sprite?.visible ?? { left: 0, top: 0, right: art.offsetWidth, bottom: art.offsetHeight }
    const rootRect = root.getBoundingClientRect()
    const artRect = art.getBoundingClientRect()
    const flipped = art.style.transform === 'scaleX(-1)'
    const artLeft = artRect.left - rootRect.left
    const artTop = artRect.top - rootRect.top
    const mirror = (x: number) => (flipped ? artRect.width - x : x)
    const mouthX = artLeft + mirror(mouth.x)
    const mouthY = artTop + mouth.y
    const bodyLeft = artLeft + Math.min(mirror(visible.left), mirror(visible.right))
    const bodyRight = artLeft + Math.max(mirror(visible.left), mirror(visible.right))
    const bodyTop = artTop + visible.top
    const bodyBottom = artTop + visible.bottom

    const rootWidth = rootRect.width
    const rootHeight = rootRect.height
    bubble.style.maxWidth = `${Math.max(90, rootWidth - 12)}px`
    const width = bubble.offsetWidth
    const height = bubble.offsetHeight
    const gap = 6
    const margin = 4
    const candidates = [
      { name: 'right', left: mouthX + gap, top: mouthY - height / 2 },
      { name: 'left', left: mouthX - gap - width, top: mouthY - height / 2 },
      { name: 'above', left: (bodyLeft + bodyRight) / 2 - width / 2, top: bodyTop - gap - height },
    ]
    const overlapWithBody = (left: number, top: number) => {
      const w = Math.max(0, Math.min(left + width, bodyRight) - Math.max(left, bodyLeft))
      const h = Math.max(0, Math.min(top + height, bodyBottom) - Math.max(top, bodyTop))
      return w * h
    }
    const fitsInside = (left: number, top: number) =>
      left >= margin && top >= margin && left + width <= rootWidth - margin && top + height <= rootHeight - margin
    const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), Math.max(low, high))

    let best: { name: string; left: number; top: number; overlap: number; fits: boolean } | null = null
    for (const candidate of candidates) {
      if (!fitsInside(candidate.left, candidate.top)) continue
      const overlap = overlapWithBody(candidate.left, candidate.top)
      if (!best || overlap < best.overlap) best = { ...candidate, overlap, fits: true }
    }
    if (!best) {
      for (const candidate of candidates) {
        const left = clamp(candidate.left, margin, rootWidth - width - margin)
        const top = clamp(candidate.top, margin, rootHeight - height - margin)
        const overlap = overlapWithBody(left, top)
        if (!best || overlap < best.overlap) best = { name: candidate.name, left, top, overlap, fits: false }
      }
    }
    if (!best) return
    bubble.style.left = `${best.left}px`
    bubble.style.top = `${best.top}px`
    bubble.dataset.placement = best.fits ? best.name : 'clamped'
    bubble.dataset.overlap = String(Math.round(best.overlap))
  }

  // Shows text in the speech bubble. hideAfterMs null keeps the text until hideMessage() runs.
  let bubbleTimer = 0
  const hideMessage = () => bubble.classList.remove('is-visible')
  const showMessage = (text: string, hideAfterMs: number | null = REACTION_MS) => {
    bubble.textContent = text
    placeBubble()
    bubble.classList.remove('is-visible')
    void bubble.offsetWidth // restart the fade-in
    bubble.classList.add('is-visible')
    window.clearTimeout(bubbleTimer)
    if (hideAfterMs !== null) bubbleTimer = window.setTimeout(hideMessage, hideAfterMs)
  }

  // Idle tracking. Hover, clicks, and drags all count as interaction. A sleeping companion wakes on
  // any of them, and the idle timer restarts.
  const idle = new IdleTracker(IDLE_SLEEP_MS, Date.now())
  const wake = () => {
    hideMessage()
    sprite?.play('idle')
  }
  const touch = () => {
    if (idle.touch(Date.now()) === 'wake') wake()
  }
  const enterSleep = () => {
    sprite?.play('sleep')
    showMessage(SLEEPY_TEXT, null)
  }

  // Multi-click sequences: a double-click jumps, a triple-click hurts and cancels the jump.
  let pendingJump = 0
  const cancelPendingJump = () => {
    window.clearTimeout(pendingJump)
    pendingJump = 0
  }

  mountCompanionSprite(art, spriteElement, settings.companionId, displayHeight)
    .then((mounted) => {
      sprite = mounted
      showMessage(GREETING_TEXT, GREETING_MS)
      window.setInterval(() => {
        if (idle.poll(Date.now()) === 'sleep') enterSleep()
      }, 1000)
    })
    .catch((error: unknown) => console.error('Could not load companion artwork', error))

  const reportError = (action: string, error: unknown) => {
    const detail = error instanceof Error ? error.message : String(error)
    nameLabel.textContent = `${action} failed: ${detail}`.slice(0, 80)
    console.error(action, error)
  }

  if (!isTauri()) {
    app.querySelectorAll<HTMLButtonElement>('.companion-controls button').forEach((button) => {
      button.disabled = true
    })
    return
  }

  const current = getCurrentWebviewWindow()

  // A click on the companion: a reaction, a happy animation, and a sound if sound is on.
  // The reaction shows whether sound is on or off. Presses that became drags never get here.
  // Clicks are counted from timestamps, so the count does not depend on the operating system.
  // One click reacts. Two clicks schedule a jump. Three clicks cancel that jump and play hurt.
  const clicks = new ClickSequence()
  stage.addEventListener('click', () => {
    if (movedSincePress) return
    touch()
    const count = clicks.record(performance.now())
    clickSound.play(loadSettings().soundEnabled)
    if (count === 3) {
      cancelPendingJump()
      sprite?.play('hurt')
      return
    }
    if (count === 2) {
      cancelPendingJump()
      pendingJump = window.setTimeout(() => {
        pendingJump = 0
        sprite?.play('jump')
      }, MULTI_CLICK_WINDOW_MS)
      return
    }
    sprite?.play('happy')
    showMessage(reactionFor(settings.companionId))
  })

  // Hover: play the patting animation only if the companion has one. No "pat" animation exists in
  // the current atlases, so nothing plays until one is added.
  const PAT_ANIMATION = 'pat'
  let patting = false
  stage.addEventListener('pointerenter', () => {
    touch()
    if (sprite?.has(PAT_ANIMATION)) {
      patting = true
      sprite.play(PAT_ANIMATION)
    }
  })
  stage.addEventListener('pointerleave', () => {
    if (!patting) return
    patting = false
    sprite?.play(idle.isSleeping ? 'sleep' : 'idle')
  })

  stage.addEventListener('pointerdown', (event) => {
    touch()
    pressed = true
    movedSincePress = false
    pressX = event.clientX
    pressY = event.clientY
  })
  const endPress = () => {
    pressed = false
  }
  stage.addEventListener('pointerup', endPress)
  stage.addEventListener('pointercancel', endPress)
  stage.addEventListener('pointermove', (event) => {
    touch()
    if (!pressed || movedSincePress) return
    if (Math.hypot(event.clientX - pressX, event.clientY - pressY) < 4) return
    movedSincePress = true
    pressed = false
    // The companion is idle and faces left while it is dragged.
    sprite?.play('idle')
    setFacing('left')
    void current.startDragging().catch((error: unknown) => console.error('Drag failed', error))
  })

  // Saving the position after a move is debounced, so it is not written on every pixel.
  let saveTimer = 0
  void current.onMoved(({ payload }) => {
    window.clearTimeout(saveTimer)
    saveTimer = window.setTimeout(async () => {
      const scale = await current.scaleFactor()
      const latest: Settings = loadSettings()
      saveSettings({ ...latest, position: { x: payload.x / scale, y: payload.y / scale } })
    }, 300)
  })

  app.querySelector<HTMLButtonElement>('#open-dashboard')!.addEventListener('click', async () => {
    try {
      await emit('show-dashboard')
    } catch (error) {
      reportError('Dashboard', error)
    }
  })

  app.querySelector<HTMLButtonElement>('#quit')!.addEventListener('click', async () => {
    try {
      await invoke('quit_app')
    } catch (error) {
      reportError('Quit', error)
    }
  })

  // The dashboard's "Show companion" button brings this window forward.
  void listen('show-companion', async () => {
    await current.show()
    await current.setFocus()
  })

  // The sound switch on the dashboard. Turning sound off also stops any sound already playing.
  void listen<{ enabled: boolean }>('sound-setting', (event) => {
    if (!event.payload.enabled) clickSound.stop()
  })
}
