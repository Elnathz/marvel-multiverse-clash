// Centralized HD image asset cache for Canvas 2D rendering (zero flicker, lazy-loaded per hero/stage)

const imageCache = new Map<string, HTMLImageElement>();
const failedUrls = new Set<string>();

export function getHeroAssetUrl(heroId: string): string {
  return `/assets/heroes/${heroId}.webp`;
}

export function getStageAssetUrl(stageId: string): string {
  return `/assets/stages/${stageId}.webp`;
}

export function getLoadedImage(url: string): HTMLImageElement | null {
  if (failedUrls.has(url)) return null;
  let img = imageCache.get(url);
  if (!img) {
    img = new Image();
    img.decoding = 'async';
    img.onerror = () => {
      failedUrls.add(url);
    };
    img.src = url;
    imageCache.set(url, img);
  }
  return img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadBattleAssets(p1Id: string, p2Id: string, stageId: string) {
  getLoadedImage(getHeroAssetUrl(p1Id));
  getLoadedImage(getHeroAssetUrl(p2Id));
  getLoadedImage(getStageAssetUrl(stageId));
}
