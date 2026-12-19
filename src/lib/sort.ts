import { ImageItem, SortMode } from "../types";

// Standard natural collation with numeric comparison enabled (1, 2, 10 instead of 1, 10, 2)
const naturalCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

const standardCollator = new Intl.Collator(undefined, {
  numeric: false,
  sensitivity: "base",
});

/**
 * Sorts an array of image items based on the requested sort mode.
 * Returns a new array without mutating the input.
 */
export function sortImageItems(
  items: ImageItem[],
  mode: SortMode,
  manualOrder: string[] = []
): ImageItem[] {
  const cloned = [...items];

  switch (mode) {
    case "natural-asc":
      return cloned.sort((a, b) => naturalCollator.compare(a.name, b.name) || naturalCollator.compare(a.id, b.id));

    case "natural-desc":
      return cloned.sort((a, b) => naturalCollator.compare(b.name, a.name) || naturalCollator.compare(b.id, a.id));

    case "name-asc":
      return cloned.sort((a, b) => standardCollator.compare(a.name, b.name) || a.id.localeCompare(b.id));

    case "name-desc":
      return cloned.sort((a, b) => standardCollator.compare(b.name, a.name) || b.id.localeCompare(a.id));

    case "date-oldest":
      return cloned.sort((a, b) => a.modified - b.modified || naturalCollator.compare(a.name, b.name));

    case "date-newest":
      return cloned.sort((a, b) => b.modified - a.modified || naturalCollator.compare(a.name, b.name));

    case "manual": {
      if (!manualOrder.length) return cloned;
      const orderMap = new Map<string, number>();
      manualOrder.forEach((id, index) => orderMap.set(id, index));
      return cloned.sort((a, b) => {
        const indexA = orderMap.has(a.id) ? orderMap.get(a.id)! : 999999;
        const indexB = orderMap.has(b.id) ? orderMap.get(b.id)! : 999999;
        return indexA - indexB;
      });
    }

    default:
      return cloned;
  }
}

export function canMoveSelection(
  sortedIds: string[],
  selectedIds: Set<string>,
  direction: -1 | 1
): boolean {
  if (selectedIds.size === 0 || sortedIds.length <= 1) return false;
  if (direction === -1) {
    for (let i = 1; i < sortedIds.length; i++) {
      if (selectedIds.has(sortedIds[i]) && !selectedIds.has(sortedIds[i - 1])) {
        return true;
      }
    }
    return false;
  }
  for (let i = sortedIds.length - 2; i >= 0; i--) {
    if (selectedIds.has(sortedIds[i]) && !selectedIds.has(sortedIds[i + 1])) {
      return true;
    }
  }
  return false;
}

export function moveSelection(
  sortedIds: string[],
  selectedIds: Set<string>,
  direction: -1 | 1
): string[] {
  const next = [...sortedIds];
  if (direction === -1) {
    for (let i = 1; i < next.length; i++) {
      if (selectedIds.has(next[i]) && !selectedIds.has(next[i - 1])) {
        [next[i - 1], next[i]] = [next[i], next[i - 1]];
      }
    }
  } else {
    for (let i = next.length - 2; i >= 0; i--) {
      if (selectedIds.has(next[i]) && !selectedIds.has(next[i + 1])) {
        [next[i + 1], next[i]] = [next[i], next[i + 1]];
      }
    }
  }
  return next;
}

export function moveSelectionToTop(
  sortedIds: string[],
  selectedIds: Set<string>
): string[] {
  const picked = sortedIds.filter((id) => selectedIds.has(id));
  const rest = sortedIds.filter((id) => !selectedIds.has(id));
  return [...picked, ...rest];
}

export function moveSelectionToBottom(
  sortedIds: string[],
  selectedIds: Set<string>
): string[] {
  const picked = sortedIds.filter((id) => selectedIds.has(id));
  const rest = sortedIds.filter((id) => !selectedIds.has(id));
  return [...rest, ...picked];
}

/**
 * Move selectedIds (preserving their relative order) so the group begins at
 * targetIndex (0-based within the resulting array).
 */
export function moveSelectionToIndex(
  sortedIds: string[],
  selectedIds: Set<string>,
  targetIndex: number
): string[] {
  const picked = sortedIds.filter((id) => selectedIds.has(id));
  if (!picked.length) return [...sortedIds];
  const rest = sortedIds.filter((id) => !selectedIds.has(id));
  const clamped = Math.max(0, Math.min(rest.length, targetIndex));
  return [...rest.slice(0, clamped), ...picked, ...rest.slice(clamped)];
}

/**
 * Swap two items' exact positions in the order array.
 */
export function swapById(
  sortedIds: string[],
  idA: string,
  idB: string
): string[] {
  const a = sortedIds.indexOf(idA);
  const b = sortedIds.indexOf(idB);
  if (a < 0 || b < 0 || a === b) return [...sortedIds];
  const next = [...sortedIds];
  [next[a], next[b]] = [next[b], next[a]];
  return next;
}

/**
 * Insert activeIds (preserving relative order) at slotIndex (0..currentOrder.length)
 * in the original array coordinate space.
 */
export function reorderByInsertSlot(
  currentOrder: string[],
  activeIds: Set<string>,
  slotIndex: number
): string[] {
  if (!activeIds.size) return currentOrder;
  const clampedSlot = Math.max(0, Math.min(currentOrder.length, slotIndex));
  const before = currentOrder.slice(0, clampedSlot).filter((id) => !activeIds.has(id));
  const picked = currentOrder.filter((id) => activeIds.has(id));
  const after = currentOrder.slice(clampedSlot).filter((id) => !activeIds.has(id));
  return [...before, ...picked, ...after];
}

export function ordersEqual(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}
