export type WriteFavorite = (id: string, value: boolean) => Promise<boolean>;
type Change = (id: string, value: boolean) => void;
type Entry = { saved: boolean; desired: boolean; busy: boolean; revision: number };

// One queue per business, shared by all mounted views of this dashboard session.
export function createFavoriteStore(write: WriteFavorite, report: (message: string) => void) {
  const entries = new Map<string, Entry>();
  const listeners = new Set<() => void>();
  const settled = new Set<Change>();
  function notify() { listeners.forEach(fn => fn()); }

  async function flush(id: string, entry: Entry) {
    entry.busy = true;
    for (;;) {
      const { revision, desired } = entry;
      try {
        const actual = await write(id, desired);
        if (typeof actual !== "boolean") throw new Error("Invalid response");
        entry.saved = actual;
        if (actual !== desired) throw new Error("Unexpected favorite state");
        if (actual === entry.desired) break;
      } catch (error) {
        // The server may have committed a request whose response was lost.
        // A newer tap must explicitly write its target even if it matches our cache.
        if (revision !== entry.revision) continue;
        entry.desired = entry.saved;
        report(error instanceof Error && error.message === "rate-limit"
          ? "Too many changes. Try again in a minute."
          : "Couldn’t save this favorite. Please try again.");
        break;
      }
    }
    entry.busy = false;
    notify();
    settled.forEach(fn => fn(id, entry.saved));
  }

  return {
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
    onSettled(fn: Change) {
      settled.add(fn);
      return () => { settled.delete(fn); };
    },
    read(id: string, initial: boolean) { return entries.get(id)?.desired ?? initial; },
    saved(id: string, initial: boolean) { return entries.get(id)?.saved ?? initial; },
    pending(id: string) { return entries.get(id)?.busy ?? false; },
    set(id: string, initial: boolean, value: boolean) {
      const entry = entries.get(id) ?? { saved: initial, desired: initial, busy: false, revision: 0 };
      entries.set(id, entry);
      if (value === entry.desired) return;
      entry.desired = value;
      entry.revision++;
      if (!entry.busy) void flush(id, entry);
      notify();
    }
  };
}

