import { IStore } from "./storeInterface";

interface WindowEntry {
  count: number;
  resetTime: number;
}

export class MemoryStore implements IStore {
  private windows = new Map<string, WindowEntry>();

  async incrementAndGetFixedWindow(
    key: string,
    windowMs: number,
    now: number,
  ): Promise<{ count: number; resetTime: number }> {
    let entry = this.windows.get(key);
    if (!entry || now >= entry.resetTime) {
      entry = { count: 0, resetTime: now + windowMs };
    }
    entry.count += 1;
    this.windows.set(key, entry);
    return { count: entry.count, resetTime: entry.resetTime };
  }
}
