// True only inside the Tauri shell. In a plain browser (for layout checks) the native
// window calls are skipped and the page explains that they need the desktop app.
export const isTauri = () => '__TAURI_INTERNALS__' in window
