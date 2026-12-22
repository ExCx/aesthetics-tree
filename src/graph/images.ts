/**
 * Sized versions of Fandom/Wikia pictures. The originals are up to 1920×1080,
 * far more than a map thumbnail or the inspector can show.
 */

/** Map thumbnails: a 23px circle, still sharp when zoomed in on dense screens. */
export const THUMBNAIL_IMAGE_WIDTH = 160;
/** Inspector picture: panel width on a 2x screen. */
export const INSPECTOR_IMAGE_WIDTH = 800;

const WIKIA_REVISION = /^(https:\/\/static\.wikia\.nocookie\.net\/.+\/revision\/latest)(\?.*)?$/;

/**
 * Address of `url` scaled down to `width` px; smaller originals stay as they
 * are. Unknown address formats are returned unchanged. Callers must fall back
 * to the original when the sized version fails to load.
 */
export function sizedImageUrl(url: string, width: number): string {
  return url.replace(
    WIKIA_REVISION,
    (_match, base: string, query: string = '') =>
      `${base}/scale-to-width-down/${width}${query}`
  );
}
