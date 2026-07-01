export interface IStore {
  incrementAndGetFixedWindow(
    key: string,
    windowMs: number,
    now: number,
  ): Promise<{ count: number; resetTime: number }>;
}
