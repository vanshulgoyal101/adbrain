export function creativeThumbnailUrl(originalUrl: string): string {
  try {
    const url = new URL(originalUrl);
    const match = url.pathname.match(/^(\/storage\/v1\/object\/public\/creatives\/[^/]+\/[^/]+)\/originals-v1\/([^/]+)\.(?:png|jpg|jpeg|webp)$/);
    if (!match) return originalUrl;
    url.pathname = `${match[1]}/thumbnails-v1/${match[2]}.webp`;
    return url.toString();
  } catch {
    return originalUrl;
  }
}

/** #3439: a stored URL that stops at a folder has no file to show; callers render the placeholder instead of a broken image. */
export function hasCreativeImageFile(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    const name = new URL(url).pathname.split("/").pop() ?? "";
    return name.length > 0;
  } catch {
    return false;
  }
}
