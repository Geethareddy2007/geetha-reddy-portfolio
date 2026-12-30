export type DrawerId = 0 | 1 | 2 | 3;

export type DrawerMixes = [number, number, number, number];

export interface DrawerMeta {
  id: DrawerId;
  number: 1 | 2 | 3 | 4;
  interactiveId: 'drawer-1' | 'drawer-2' | 'drawer-3' | 'drawer-4';
  title: string;
}

export const DRAWER_IDS: readonly DrawerId[] = [0, 1, 2, 3];

export const DRAWER_META: Record<DrawerId, DrawerMeta> = {
  0: { id: 0, number: 1, interactiveId: 'drawer-1', title: 'My Reading Corner' },
  1: { id: 1, number: 2, interactiveId: 'drawer-2', title: 'IoT Workshop' },
  2: { id: 2, number: 3, interactiveId: 'drawer-3', title: 'Crochet Corner' },
  3: { id: 3, number: 4, interactiveId: 'drawer-4', title: 'Beads & Little Creations' },
};

export const DRAWER_PULL_DISTANCE = 0.58;

export function parseDrawerInteractiveId(id: string): DrawerId | null {
  if (id === 'drawer-1') return 0;
  if (id === 'drawer-2') return 1;
  if (id === 'drawer-3') return 2;
  if (id === 'drawer-4') return 3;
  return null;
}

/**
 * Keeps at most one drawer open at a time so drawers never visually collide;
 * clicking the currently open drawer closes it, clicking another opens it smoothly.
 */
export function toggleDrawerSelection(
  activeDrawer: DrawerId | null,
  clicked: DrawerId
): DrawerId | null {
  return activeDrawer === clicked ? null : clicked;
}

export function stepDrawerOpenMixes(
  current: DrawerMixes,
  activeDrawer: DrawerId | null,
  dtSeconds: number,
  speed = 9.5
): { mixes: DrawerMixes; settled: boolean } {
  const clampedDt = Math.max(0, Math.min(0.2, dtSeconds));
  const alpha = 1 - Math.exp(-speed * clampedDt);
  const next: DrawerMixes = [...current];
  let settled = true;

  for (let i = 0; i < 4; i++) {
    const target = activeDrawer === i ? 1 : 0;
    const prevVal = current[i];
    if (prevVal === target) continue;
    const candidate = prevVal + (target - prevVal) * alpha;
    if (Math.abs(target - candidate) < 0.004) {
      next[i] = target;
    } else {
      next[i] = candidate;
      settled = false;
    }
  }

  return { mixes: next, settled };
}
