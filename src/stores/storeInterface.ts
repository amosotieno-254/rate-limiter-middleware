export interface IStore {
  incrementAndGetFixedWindow(
    key: string,
    windowMs: number,
    now: number,
  ): Promise<{ count: number; resetTime: number }>;

  consumeToken(
    key: string,
    capacity: number,
    refillRate: number,
    now: number,
  ): Promise<{ allowed: boolean; tokensLeft: number; nextRefillTime: number }>;
}

import { MemoryStore } from "./memoryStore";

let defaultStore: IStore;

export function createStore(): IStore {
  if (!defaultStore) {
    defaultStore = new MemoryStore();
  }
  return defaultStore;
}
