/**
 * Turns the path spellings used by `sample-content/manifest.json`
 * ("images/page-01.jpg", "audio/graceful-lady/page-01.mp3") into bundled URLs.
 *
 * The files are imported eagerly from `sample-content/` at the repository root,
 * which is read-only for the app: nothing is copied or written there.
 */

// The default export of an asset import is its URL, so every value is a string.
const pictures = import.meta.glob('../../../sample-content/images/*.jpg', {
  eager: true,
  import: 'default',
}) as Record<string, string>

const clips = import.meta.glob('../../../sample-content/audio/graceful-lady/*.mp3', {
  eager: true,
  import: 'default',
}) as Record<string, string>

function resolve(modules: Record<string, string>, manifestPath: string): string | null {
  const suffix = `/${manifestPath}`
  for (const [key, url] of Object.entries(modules)) {
    if (key.endsWith(suffix)) {
      return url
    }
  }
  return null
}

/** The bundled URL of a picture, or null when the file is not on disk. */
export function imageUrl(manifestPath: string): string | null {
  return resolve(pictures, manifestPath)
}

/**
 * The bundled URL of an audio clip, or null when the file is not on disk.
 * Only the graceful lady voice is bundled; the gentle voiced man clips stay
 * on disk and are never loaded.
 */
export function audioUrl(manifestPath: string): string | null {
  return resolve(clips, manifestPath)
}
