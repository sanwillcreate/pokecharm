import './styles/app.css'
import { invoke } from '@tauri-apps/api/core'
import { emit, listen } from '@tauri-apps/api/event'
import { WebviewWindow, getAllWebviewWindows, getCurrentWebviewWindow } from '@tauri-apps/api/webviewWindow'
import { companions, type CompanionId } from '../../src/companions'
import { NAME_MAX_LENGTH, SIZE_LABELS, companionWindowSize, loadSettings, saveSettings, type CompanionSize, type Settings } from './settings'
import { mountCompanionSprite, type MountedSprite } from './sprite'
import { isTauri } from './tauri'
import { availableMonitors, currentMonitor, type Monitor } from '@tauri-apps/api/window'
import { bottomRightPosition, fitsInside, type Point, type Rect } from './launch-position'

document.documentElement.dataset.view = 'dashboard'

const sizes: CompanionSize[] = ['small', 'medium', 'large']
const thumbs: MountedSprite[] = []
let settings: Settings = loadSettings()

const app = document.querySelector<HTMLElement>('#app')!
app.innerHTML = `
  <main class="dashboard">
    <header class="dashboard-header">
      <h1>Pokecharm</h1>
      <p>Choose a companion, name it, then launch it on your desktop.</p>
    </header>

    <section class="dashboard-section" aria-labelledby="choose-heading">
      <h2 id="choose-heading">Companion</h2>
      <div class="companion-choices" role="group" aria-labelledby="choose-heading">
        ${companions
          .map(
            (companion) => `
          <button class="companion-choice" type="button" data-companion="${companion.id}" aria-pressed="false">
            <span class="choice-thumb" aria-hidden="true"><span class="choice-art"><span class="choice-sprite"></span></span></span>
            <span><b>${companion.label}</b><small>${companion.description}</small></span>
          </button>`,
          )
          .join('')}
      </div>
    </section>

    <section class="dashboard-section field">
      <label for="companion-name">Name</label>
      <input id="companion-name" type="text" maxlength="${NAME_MAX_LENGTH}" autocomplete="off" spellcheck="false" />
    </section>

    <section class="dashboard-section">
      <h2 id="size-heading">Size</h2>
      <div class="segmented" role="group" aria-labelledby="size-heading">
        ${sizes
          .map((size) => `<button type="button" data-size="${size}" aria-pressed="false">${SIZE_LABELS[size]}</button>`)
          .join('')}
      </div>
    </section>

    <section class="dashboard-section">
      <label class="switch-row" for="sound-toggle">
        <span class="switch-label">Click sound</span>
        <span class="switch-control">
          <input class="switch-input" type="checkbox" id="sound-toggle" role="switch" />
          <span class="switch-track" aria-hidden="true"><span class="switch-knob"></span></span>
          <span class="switch-state" id="sound-state">On</span>
        </span>
      </label>
      <p class="hint">Plays the companion's sound when you click it. Reactions appear either way.</p>
    </section>

    <div class="button-row" id="button-row">
      <button class="secondary-action" type="button" id="show-companion" hidden>Show companion</button>
      <button class="primary-action" type="button" id="launch">Launch companion</button>
    </div>
    <p class="hint" id="running-line" aria-live="polite"></p>

    <p class="status" id="status" role="status" aria-live="polite"></p>

    <footer class="dashboard-footer">
      <span></span>
      <button class="secondary-action" type="button" id="quit">Quit Pokecharm</button>
    </footer>
  </main>
`

const nameInput = app.querySelector<HTMLInputElement>('#companion-name')!
const statusLine = app.querySelector<HTMLElement>('#status')!
const launchButton = app.querySelector<HTMLButtonElement>('#launch')!
const soundToggle = app.querySelector<HTMLInputElement>('#sound-toggle')!
const runningLine = app.querySelector<HTMLElement>('#running-line')!
const showButton = app.querySelector<HTMLButtonElement>('#show-companion')!
const buttonRow = app.querySelector<HTMLElement>('#button-row')!
let companionRunning = false

function setStatus(message: string, isError = false) {
  statusLine.textContent = message
  statusLine.classList.toggle('is-error', isError)
}

function defaultNameFor(id: CompanionId) {
  return companions.find((companion) => companion.id === id)?.defaultName ?? ''
}

function renderSettings() {
  app.querySelectorAll<HTMLButtonElement>('[data-companion]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.companion === settings.companionId))
  })
  app.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.size === settings.size))
  })
  nameInput.value = settings.name
  soundToggle.checked = settings.soundEnabled
  app.querySelector<HTMLElement>('#sound-state')!.textContent = settings.soundEnabled ? 'On' : 'Off'
}

function commit(patch: Partial<Settings>) {
  settings = { ...settings, ...patch }
  saveSettings(settings)
  renderSettings()
}

app.querySelectorAll<HTMLButtonElement>('[data-companion]').forEach((button) => {
  button.addEventListener('click', () => {
    const id = button.dataset.companion as CompanionId
    // Switching companion gives it the default name unless the name was customised.
    const keepCustom = settings.name !== defaultNameFor(settings.companionId)
    commit({ companionId: id, name: keepCustom ? settings.name : defaultNameFor(id) })
  })
})

app.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((button) => {
  button.addEventListener('click', () => commit({ size: button.dataset.size as CompanionSize }))
})

nameInput.addEventListener('change', () => {
  const trimmed = nameInput.value.trim().slice(0, NAME_MAX_LENGTH)
  commit({ name: trimmed || defaultNameFor(settings.companionId) })
})


// The switch is a native checkbox. Its change event saves the new value immediately.
soundToggle.addEventListener('change', () => {
  commit({ soundEnabled: soundToggle.checked })
  void emit('sound-setting', { enabled: settings.soundEnabled }).catch((error: unknown) => console.error('Sound setting not sent', error))
})

showButton.addEventListener('click', async () => {
  try {
    await emit('show-companion')
  } catch (error) {
    setStatus(`Could not show the companion. ${String(error)}`, true)
  }
})

app.querySelector<HTMLButtonElement>('#quit')!.addEventListener('click', () => void quitApp())
launchButton.addEventListener('click', () => void launchCompanion())

function renderCompanionState() {
  runningLine.textContent = companionRunning
    ? `${settings.name} is on your desktop. Launching again moves it to these settings without creating a second companion.`
    : 'No companion is running.'
  showButton.hidden = !companionRunning
  buttonRow.classList.toggle('has-show', companionRunning)
  launchButton.textContent = companionRunning ? 'Relaunch companion' : 'Launch companion'
}

// Keeps the running state current. The dashboard can be hidden or shown at any time.
async function refreshCompanionState() {
  if (!isTauri()) return
  try {
    const running = (await getAllWebviewWindows()).some((item) => item.label === 'companion')
    if (running !== companionRunning) {
      companionRunning = running
      renderCompanionState()
    }
  } catch {
    // Keep the last known state if the window list cannot be read.
  }
}

// The usable area of a monitor in logical (CSS) pixels. The work area already excludes the Dock on
// macOS and the taskbar on Windows, so companions never open underneath them.
function usableArea(monitor: Monitor): Rect {
  const scale = monitor.scaleFactor
  return {
    x: monitor.workArea.position.x / scale,
    y: monitor.workArea.position.y / scale,
    width: monitor.workArea.size.width / scale,
    height: monitor.workArea.size.height / scale,
  }
}

// Where a companion window opens. A saved position (from an earlier drag) is kept while the whole
// window still fits on a connected screen's usable area. Otherwise, including after a display change
// leaves the saved position off-screen, the window opens at the bottom-right of the usable area of the
// screen the dashboard is on. If no screen can be read, the system centres the window.
async function launchPositionFor(size: CompanionSize, saved: Point | null): Promise<Point | { center: true }> {
  const windowSize = companionWindowSize(size)
  const screens = (await availableMonitors().catch(() => [])).map(usableArea)
  if (screens.length === 0) return { center: true }
  if (saved && screens.some((area) => fitsInside(area, saved, windowSize))) return saved
  const active = await currentMonitor().catch(() => null)
  return bottomRightPosition(active ? usableArea(active) : screens[0], windowSize)
}

async function launchCompanion() {
  // Pick up a name that was typed but not yet committed.
  if (nameInput.value.trim() !== settings.name) {
    const trimmed = nameInput.value.trim().slice(0, NAME_MAX_LENGTH)
    commit({ name: trimmed || defaultNameFor(settings.companionId) })
  }
  if (!isTauri()) {
    setStatus('Launch needs the Pokecharm desktop app. Run it from the desktop folder with “pnpm tauri dev”.', true)
    return
  }
  launchButton.disabled = true
  setStatus('Launching…')
  try {
    // One companion at a time. An existing companion is closed first, so the new one takes
    // the current size and saved position.
    const existing = await WebviewWindow.getByLabel('companion')
    if (existing) await existing.close()

    const companionWindow = new WebviewWindow('companion', {
      url: 'companion.html',
      title: `Pokecharm: ${settings.name}`,
      width: companionWindowSize(settings.size).width,
      height: companionWindowSize(settings.size).height,
      transparent: true,
      decorations: false,
      shadow: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      resizable: false,
      ...(await launchPositionFor(settings.size, settings.position)),
    })
    await new Promise<void>((resolve, reject) => {
      void companionWindow.once('tauri://created', () => resolve())
      void companionWindow.once('tauri://error', (event) => reject(new Error(String(event.payload))))
    })
    companionRunning = true
    renderCompanionState()
    setStatus(`${settings.name} is on your desktop. Drag it to move it.`)
  } catch (error) {
    setStatus(`The companion could not be opened. ${error instanceof Error ? error.message : ''}`.trim(), true)
  } finally {
    launchButton.disabled = false
  }
}

async function quitApp() {
  if (!isTauri()) {
    setStatus('Quit works in the desktop app.', true)
    return
  }
  // Quit is the only way to exit the whole app. Closing or hiding the dashboard does not quit.
  await invoke('quit_app')
}

if (isTauri()) {
  const dashboardWindow = getCurrentWebviewWindow()

  // Closing the dashboard hides it. The app keeps running, with the companion (if any) and
  // the tray or Dock icon that brings the dashboard back.
  void dashboardWindow.onCloseRequested((event) => {
    event.preventDefault()
    void dashboardWindow.hide()
  })

  // Menu buttons in the companion and the tray ask for the dashboard to be shown.
  void listen('show-dashboard', async () => {
    try {
      await dashboardWindow.show()
      await dashboardWindow.setFocus()
    } catch (error) {
      console.error('Could not show the dashboard', error)
    }
  })

  window.setInterval(() => void refreshCompanionState(), 1000)
}

companions.forEach((companion) => {
  const button = app.querySelector<HTMLElement>(`[data-companion="${companion.id}"] .choice-art`)!
  const sprite = button.querySelector<HTMLElement>('.choice-sprite')!
  mountCompanionSprite(button, sprite, companion.id, 56)
    .then((mounted) => thumbs.push(mounted))
    .catch((error: unknown) => console.error(`Could not load ${companion.label} artwork`, error))
})


renderSettings()
renderCompanionState()
void refreshCompanionState()
if (!isTauri()) setStatus('Preview mode: open the desktop app to launch companions.')
