import type React from 'react';
import type { NavigateFunction } from 'react-router-dom';

export type AllowedReturnOrigin = '/' | '/projects' | '/android-lab';

export interface DetailOriginState {
  from: AllowedReturnOrigin;
  scrollY: number;
}

const ORIGIN_STORAGE_PREFIX = 'akul_detail_origin:';
const PENDING_RESTORE_KEY = 'akul_pending_scroll_restore';
const ROUTE_SCROLL_PREFIX = 'akul_route_scroll:';

export function isAllowedOrigin(path: string): path is AllowedReturnOrigin {
  return path === '/' || path === '/projects' || path === '/android-lab';
}

export function normalizeOriginForRoute(
  candidate: string | undefined,
  fallback: '/projects' | '/android-lab'
): AllowedReturnOrigin {
  if (candidate && isAllowedOrigin(candidate)) {
    return candidate;
  }
  return fallback;
}

export function recordDetailNavigationOrigin(
  targetDetailPath: string,
  originPath: string
): DetailOriginState {
  const from: AllowedReturnOrigin = isAllowedOrigin(originPath)
    ? originPath
    : targetDetailPath.startsWith('/android-lab')
    ? '/android-lab'
    : '/projects';

  const scrollY = typeof window !== 'undefined' ? Math.max(0, Math.round(window.scrollY)) : 0;
  const payload: DetailOriginState = { from, scrollY };

  try {
    sessionStorage.setItem(`${ORIGIN_STORAGE_PREFIX}${targetDetailPath}`, JSON.stringify(payload));
  } catch {
    // Ignore storage errors
  }

  return payload;
}

export function handleDetailLinkClick(
  e: React.MouseEvent<HTMLAnchorElement>,
  navigate: NavigateFunction,
  targetDetailPath: string,
  originPath: string
): void {
  // Preserve native open-in-new-tab / modifier-click behavior
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
    return;
  }
  e.preventDefault();
  const origin = recordDetailNavigationOrigin(targetDetailPath, originPath);
  navigate(targetDetailPath, { state: { returnOrigin: origin } });
}

export function resolveDetailReturnTarget(
  currentDetailPath: string,
  routerState: unknown,
  fallbackOrigin: '/projects' | '/android-lab'
): DetailOriginState {
  if (
    routerState &&
    typeof routerState === 'object' &&
    'returnOrigin' in routerState &&
    (routerState as { returnOrigin?: unknown }).returnOrigin &&
    typeof (routerState as { returnOrigin: DetailOriginState }).returnOrigin === 'object'
  ) {
    const origin = (routerState as { returnOrigin: Partial<DetailOriginState> }).returnOrigin;
    if (origin.from && isAllowedOrigin(origin.from) && origin.from !== currentDetailPath) {
      return {
        from: origin.from,
        scrollY: typeof origin.scrollY === 'number' && origin.scrollY >= 0 ? origin.scrollY : 0,
      };
    }
  }

  try {
    const raw = sessionStorage.getItem(`${ORIGIN_STORAGE_PREFIX}${currentDetailPath}`);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DetailOriginState>;
      if (parsed.from && isAllowedOrigin(parsed.from) && parsed.from !== currentDetailPath) {
        return {
          from: parsed.from,
          scrollY: typeof parsed.scrollY === 'number' && parsed.scrollY >= 0 ? parsed.scrollY : 0,
        };
      }
    }
  } catch {
    // Ignore storage errors
  }

  return { from: fallbackOrigin, scrollY: 0 };
}

export function savePendingScrollRestore(path: AllowedReturnOrigin, scrollY: number): void {
  try {
    sessionStorage.setItem(
      PENDING_RESTORE_KEY,
      JSON.stringify({ path, scrollY: Math.max(0, Math.round(scrollY)), ts: Date.now() })
    );
  } catch {
    // Ignore
  }
}

export function consumePendingScrollRestore(currentPath: string): number | null {
  try {
    const raw = sessionStorage.getItem(PENDING_RESTORE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { path?: string; scrollY?: number };
    if (parsed.path === currentPath && typeof parsed.scrollY === 'number' && parsed.scrollY >= 0) {
      sessionStorage.removeItem(PENDING_RESTORE_KEY);
      return parsed.scrollY;
    }
  } catch {
    // Ignore
  }
  return null;
}

export function saveRouteScrollSnapshot(path: string, scrollY: number): void {
  if (!isAllowedOrigin(path)) return;
  try {
    sessionStorage.setItem(`${ROUTE_SCROLL_PREFIX}${path}`, String(Math.max(0, Math.round(scrollY))));
  } catch {
    // Ignore
  }
}

export function readRouteScrollSnapshot(path: string): number | null {
  if (!isAllowedOrigin(path)) return null;
  try {
    const raw = sessionStorage.getItem(`${ROUTE_SCROLL_PREFIX}${path}`);
    if (!raw) return null;
    const num = Number(raw);
    return Number.isFinite(num) && num >= 0 ? num : null;
  } catch {
    return null;
  }
}
