/**
 * Subreddit filters, and "Hide all NSFW". Reddit's API has no equivalent that
 * third party apps can use, so like Apollo these are kept on the device.
 */
export interface FilteredItem {
  id: number;
  name: string;
}

export interface Filters {
  communities: FilteredItem[];
  /** People whom Reddit refused to block. Usually they're blocked on Reddit. */
  people: FilteredItem[];
  hideNsfw: boolean;
}

const STORAGE_KEY = "rover-reddit-filters";

const EMPTY: Filters = { communities: [], people: [], hideNsfw: false };

function readAll(): Record<string, Partial<Filters>> {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
}

export function getFilters(username: string): Filters {
  return { ...EMPTY, ...readAll()[username] };
}

export function updateFilters(username: string, changes: Partial<Filters>) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      ...readAll(),
      [username]: { ...getFilters(username), ...changes },
    }),
  );
}

export function toggleFiltered(
  items: FilteredItem[],
  item: FilteredItem,
  filtered: boolean,
) {
  const rest = items.filter(({ id }) => id !== item.id);
  return filtered ? [...rest, item] : rest;
}
