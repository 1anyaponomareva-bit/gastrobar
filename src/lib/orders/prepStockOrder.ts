/** Saved Prep Stock order first; items that were never placed (newly flagged in ERP) go to the end. */
export function applyPrepStockOrder<T extends { id: string; sortOrder: number; name: { en: string } }>(
  items: T[],
  savedSort: ReadonlyMap<string, number>,
): T[] {
  const byName = (a: T, b: T) => a.name.en.localeCompare(b.name.en) || a.id.localeCompare(b.id);
  const placed = items
    .filter((item) => savedSort.has(item.id))
    .map((item) => ({ ...item, sortOrder: savedSort.get(item.id) as number }))
    .sort((a, b) => a.sortOrder - b.sortOrder || byName(a, b));
  const last = placed.length ? placed[placed.length - 1].sortOrder : 0;
  const added = items
    .filter((item) => !savedSort.has(item.id))
    .sort(byName)
    .map((item, index) => ({ ...item, sortOrder: last + (index + 1) * 10 }));
  return [...placed, ...added];
}

/** Requested order for the ids that still exist; anything the client did not know about stays at the end. */
export function mergePrepStockOrder(currentIds: string[], requestedIds: string[]): string[] {
  const current = new Set(currentIds);
  const requested = [...new Set(requestedIds)].filter((id) => current.has(id));
  const moved = new Set(requested);
  return [...requested, ...currentIds.filter((id) => !moved.has(id))];
}

export function movePrepStockEntry<T>(list: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return list;
  const next = [...list];
  const [entry] = next.splice(from, 1);
  next.splice(to, 0, entry);
  return next;
}
