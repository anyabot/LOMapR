export const SHARE_KEYS = ['version', 'speed', 'aspect'] as const;

export type ViewerShare = { skin: string; version?: string; speed?: number; aspect?: string };

export function parseViewerShare(search: string): ViewerShare | null {
  const query = new URLSearchParams(search);
  const skin = query.get('skin');
  if (!skin) return null;
  const share: ViewerShare = { skin };
  const version = query.get('version');
  if (version) share.version = version;
  const speed = Number(query.get('speed'));
  if (Number.isFinite(speed) && speed > 0 && speed <= 4) share.speed = speed;
  const aspect = query.get('aspect');
  if (aspect) share.aspect = aspect;
  return share;
}

export function buildViewerShareUrl(currentUrl: string, state: { version?: string; speed?: number; aspect?: string }): string {
  const url = new URL(currentUrl);
  for (const key of SHARE_KEYS) url.searchParams.delete(key);
  if (state.version && state.version !== 'base') url.searchParams.set('version', state.version);
  if (state.speed != null && state.speed !== 1) url.searchParams.set('speed', String(state.speed));
  if (state.aspect && state.aspect !== 'fill') url.searchParams.set('aspect', state.aspect);
  return url.toString();
}

const applied = new Set<string>();

export function takeViewerShare(skinKey: string | undefined): ViewerShare | null {
  if (!skinKey || typeof window === 'undefined') return null;
  const search = window.location.search;
  const share = parseViewerShare(search);
  if (!share || share.skin !== skinKey || applied.has(search)) return null;
  applied.add(search);
  return share;
}
