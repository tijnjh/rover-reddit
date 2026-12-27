/**
 * Voyager identifies everything by number. Reddit ids are base36 and can be too
 * long to convert to a number and back, so this remembers what is needed to get
 * from a number to whatever Reddit's endpoints want.
 */
const STORAGE_KEY = "rover-reddit-ids";
const LIMIT = 5_000;

type Kind = "post" | "comment" | "community" | "person" | "message";

let store: Map<string, string> | undefined;
let saveScheduled = false;

function getStore() {
  store ??= new Map(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]"));
  return store;
}

function scheduleSave() {
  if (saveScheduled) return;
  saveScheduled = true;

  setTimeout(() => {
    saveScheduled = false;
    const entries = [...getStore()].slice(-LIMIT);
    store = new Map(entries);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // Quota exceeded: keep working from memory
    }
  }, 1_000);
}

export function toNumericId(id36: string): number {
  return parseInt(id36.replace(/^t\d_/, ""), 36);
}

/** Only exact for short ids. Prefer the remembered id. */
export const toId36 = (id: number) => id.toString(36);

export function remember(kind: Kind, id: number, value: string) {
  const key = `${kind}:${id}`;
  const map = getStore();
  const known = map.get(key) === value;

  // move to the end, so that what was seen last is dropped last
  map.delete(key);
  map.set(key, value);
  if (known) return;

  scheduleSave();
}

export function recall(kind: Kind, id: number): string | undefined {
  return getStore().get(`${kind}:${id}`);
}
