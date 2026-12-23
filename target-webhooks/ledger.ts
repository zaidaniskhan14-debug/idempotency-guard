import { HandlerResponse } from './types.js';

interface LockEntry {
  promise: Promise<void>;
  release: () => void;
}

export class SideEffectLedger {
  private sideEffectCounts = new Map<string, number>();
  private receipts = new Map<string, HandlerResponse>();
  private inFlightLocks = new Map<string, LockEntry>();

  private getKey(handlerName: string, eventId: string): string {
    return `${handlerName}:${eventId}`;
  }

  public recordSideEffect(handlerName: string, eventId: string): number {
    const key = this.getKey(handlerName, eventId);
    const current = this.sideEffectCounts.get(key) || 0;
    const next = current + 1;
    this.sideEffectCounts.set(key, next);
    return next;
  }

  public getSideEffectCount(handlerName: string, eventId: string): number {
    const key = this.getKey(handlerName, eventId);
    return this.sideEffectCounts.get(key) || 0;
  }

  public getCachedReceipt(handlerName: string, eventId: string): HandlerResponse | undefined {
    const key = this.getKey(handlerName, eventId);
    return this.receipts.get(key);
  }

  public saveCachedReceipt(handlerName: string, eventId: string, response: HandlerResponse): void {
    const key = this.getKey(handlerName, eventId);
    this.receipts.set(key, response);
  }

  public async acquireInFlight(handlerName: string, eventId: string): Promise<() => void> {
    const key = this.getKey(handlerName, eventId);
    while (this.inFlightLocks.has(key)) {
      await this.inFlightLocks.get(key)!.promise;
    }

    let releaseFn!: () => void;
    const promise = new Promise<void>((resolve) => {
      releaseFn = resolve;
    });

    const entry: LockEntry = {
      promise,
      release: () => {
        this.inFlightLocks.delete(key);
        releaseFn();
      }
    };

    this.inFlightLocks.set(key, entry);
    return entry.release;
  }

  public reset(): void {
    this.sideEffectCounts.clear();
    this.receipts.clear();
    this.inFlightLocks.clear();
  }
}

export const globalLedger = new SideEffectLedger();
