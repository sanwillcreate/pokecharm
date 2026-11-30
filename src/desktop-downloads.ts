// Desktop app downloads. The desktop workflow (.github/workflows/desktop.yml) attaches these two files to
// a GitHub Release whenever a tag named desktop-v<version> is pushed. The "latest" download links below
// always point to the newest release.
//
// Keep DESKTOP_DOWNLOADS_PUBLISHED false until a release exists and both links have been checked to
// return the installer files. While it is false, the cards keep showing "Coming soon" and no link is shown.
export const DESKTOP_DOWNLOADS_PUBLISHED = false

const LATEST_RELEASE = 'https://github.com/sanwillcreate/pokecharm/releases/latest/download'

export const DESKTOP_DOWNLOADS = {
  macos: {
    file: 'Pokecharm-macOS-Universal.dmg',
    url: `${LATEST_RELEASE}/Pokecharm-macOS-Universal.dmg`,
  },
  windows: {
    file: 'Pokecharm-Windows-Setup.exe',
    url: `${LATEST_RELEASE}/Pokecharm-Windows-Setup.exe`,
  },
} as const
