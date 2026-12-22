type FullscreenFlags = { fullscreenEnabled?: boolean; webkitFullscreenEnabled?: boolean }

/**
 * Whether the document may go fullscreen. useFullscreen's isSupported only checks that the API
 * exists; a cross-origin iframe without allow="fullscreen" has the API but refuses every request.
 * Browsers without either flag are left to isSupported.
 */
export const isFullscreenAllowed = (doc: FullscreenFlags = document): boolean =>
  (doc.fullscreenEnabled ?? doc.webkitFullscreenEnabled) !== false
