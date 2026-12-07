/**
 * Shared integral pauseable clock & timer controller (§1 — Pausa integral).
 * Ensures every timed event in the café (typewriter pacing, Bode/cat acting, pour/sip
 * animations, manifestations, ripples, cooling, transitions, autonomous actions) freezes
 * cleanly on pause and resumes from the EXACT remaining duration without resetting.
 */

export type ClockListener = (paused: boolean) => void;

interface ScheduledTimeoutEntry {
  id: number;
  callback: () => void;
  remainingMs: number;
  startedAtRealMs: number;
  nativeHandle: ReturnType<typeof setTimeout> | null;
  cancelled: boolean;
}

interface ScheduledIntervalEntry {
  id: number;
  callback: () => void;
  periodMs: number;
  remainingMs: number;
  startedAtRealMs: number;
  nativeHandle: ReturnType<typeof setTimeout> | null;
  cancelled: boolean;
}

export class ExperienceClock {
  private paused = false;
  private accumulatedActiveMs = 0;
  private activeSegmentStartRealMs: number;
  private nextTimerId = 1;
  private timeouts = new Map<number, ScheduledTimeoutEntry>();
  private intervals = new Map<number, ScheduledIntervalEntry>();
  private listeners = new Set<ClockListener>();
  private readonly useNativeTimers: boolean;
  private readonly nowProvider: () => number;

  constructor(options?: { useNativeTimers?: boolean; nowProvider?: () => number }) {
    this.useNativeTimers = options?.useNativeTimers ?? typeof window !== 'undefined';
    this.nowProvider =
      options?.nowProvider ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
    this.activeSegmentStartRealMs = this.nowProvider();
  }

  public isPaused(): boolean {
    return this.paused;
  }

  /** Monotonic experience time in ms that freezes completely while paused. */
  public nowMs(): number {
    if (this.paused) {
      return this.accumulatedActiveMs;
    }
    return this.accumulatedActiveMs + Math.max(0, this.nowProvider() - this.activeSegmentStartRealMs);
  }

  public subscribe(listener: ClockListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public setPaused(nextPaused: boolean): void {
    if (nextPaused === this.paused) return;
    const realNow = this.nowProvider();

    if (nextPaused) {
      this.accumulatedActiveMs += Math.max(0, realNow - this.activeSegmentStartRealMs);
      this.paused = true;

      for (const entry of this.timeouts.values()) {
        if (entry.cancelled) continue;
        const elapsed = Math.max(0, realNow - entry.startedAtRealMs);
        entry.remainingMs = Math.max(0, entry.remainingMs - elapsed);
        if (entry.nativeHandle !== null) {
          clearTimeout(entry.nativeHandle);
          entry.nativeHandle = null;
        }
      }

      for (const entry of this.intervals.values()) {
        if (entry.cancelled) continue;
        const elapsed = Math.max(0, realNow - entry.startedAtRealMs);
        entry.remainingMs = Math.max(0, entry.remainingMs - elapsed);
        if (entry.nativeHandle !== null) {
          clearTimeout(entry.nativeHandle);
          entry.nativeHandle = null;
        }
      }
    } else {
      this.paused = false;
      this.activeSegmentStartRealMs = realNow;

      for (const entry of this.timeouts.values()) {
        if (entry.cancelled) continue;
        this.armTimeout(entry, realNow);
      }

      for (const entry of this.intervals.values()) {
        if (entry.cancelled) continue;
        this.armInterval(entry, realNow);
      }
    }

    for (const listener of this.listeners) {
      try {
        listener(this.paused);
      } catch {
        // Ignore subscriber errors
      }
    }
  }

  private armTimeout(entry: ScheduledTimeoutEntry, realNow: number): void {
    entry.startedAtRealMs = realNow;
    if (!this.useNativeTimers) return;
    if (entry.nativeHandle !== null) {
      clearTimeout(entry.nativeHandle);
    }
    entry.nativeHandle = setTimeout(() => {
      if (entry.cancelled || this.paused) return;
      this.timeouts.delete(entry.id);
      entry.callback();
    }, Math.max(0, Math.round(entry.remainingMs)));
  }

  private armInterval(entry: ScheduledIntervalEntry, realNow: number): void {
    entry.startedAtRealMs = realNow;
    if (!this.useNativeTimers) return;
    if (entry.nativeHandle !== null) {
      clearTimeout(entry.nativeHandle);
    }
    entry.nativeHandle = setTimeout(() => {
      if (entry.cancelled || this.paused) return;
      entry.remainingMs = entry.periodMs;
      entry.nativeHandle = null;
      entry.callback();
      if (!entry.cancelled && !this.paused && this.intervals.has(entry.id)) {
        this.armInterval(entry, this.nowProvider());
      }
    }, Math.max(1, Math.round(entry.remainingMs)));
  }

  /**
   * Schedules a one-shot callback governed by the integral pause clock.
   * Returns a cancel function.
   */
  public setTimeout(callback: () => void, delayMs: number): () => void {
    const id = this.nextTimerId++;
    const safeDelay = Math.max(0, Number.isFinite(delayMs) ? delayMs : 0);
    const realNow = this.nowProvider();
    const entry: ScheduledTimeoutEntry = {
      id,
      callback,
      remainingMs: safeDelay,
      startedAtRealMs: realNow,
      nativeHandle: null,
      cancelled: false,
    };
    this.timeouts.set(id, entry);
    if (!this.paused) {
      this.armTimeout(entry, realNow);
    }
    return () => {
      entry.cancelled = true;
      if (entry.nativeHandle !== null) {
        clearTimeout(entry.nativeHandle);
        entry.nativeHandle = null;
      }
      this.timeouts.delete(id);
    };
  }

  /**
   * Schedules a repeating callback governed by the integral pause clock.
   * Preserves exact remaining period across pause/resume.
   */
  public setInterval(callback: () => void, periodMs: number): () => void {
    const id = this.nextTimerId++;
    const safePeriod = Math.max(16, Number.isFinite(periodMs) ? periodMs : 1000);
    const realNow = this.nowProvider();
    const entry: ScheduledIntervalEntry = {
      id,
      callback,
      periodMs: safePeriod,
      remainingMs: safePeriod,
      startedAtRealMs: realNow,
      nativeHandle: null,
      cancelled: false,
    };
    this.intervals.set(id, entry);
    if (!this.paused) {
      this.armInterval(entry, realNow);
    }
    return () => {
      entry.cancelled = true;
      if (entry.nativeHandle !== null) {
        clearTimeout(entry.nativeHandle);
        entry.nativeHandle = null;
      }
      this.intervals.delete(id);
    };
  }

  /**
   * Deterministic virtual time advancement for headless unit tests (`useNativeTimers: false`).
   * Does nothing while paused, verifying integral pause behavior strictly.
   */
  public advanceVirtualMs(dtMs: number): void {
    if (this.paused || dtMs <= 0) return;
    const realNow = this.nowProvider();
    this.activeSegmentStartRealMs = realNow;
    this.accumulatedActiveMs += dtMs;

    const readyTimeouts: ScheduledTimeoutEntry[] = [];
    for (const entry of this.timeouts.values()) {
      if (entry.cancelled) continue;
      entry.startedAtRealMs = realNow;
      entry.remainingMs -= dtMs;
      if (entry.remainingMs <= 0) {
        readyTimeouts.push(entry);
      }
    }
    for (const entry of readyTimeouts) {
      if (entry.cancelled) continue;
      this.timeouts.delete(entry.id);
      entry.callback();
    }

    for (const entry of [...this.intervals.values()]) {
      if (entry.cancelled) continue;
      entry.startedAtRealMs = realNow;
      entry.remainingMs -= dtMs;
      while (!entry.cancelled && entry.remainingMs <= 0 && !this.paused) {
        entry.remainingMs += entry.periodMs;
        entry.callback();
      }
    }
  }

  public getActiveTimerCount(): number {
    return this.timeouts.size + this.intervals.size;
  }

  public clearAll(): void {
    for (const entry of this.timeouts.values()) {
      entry.cancelled = true;
      if (entry.nativeHandle !== null) clearTimeout(entry.nativeHandle);
    }
    for (const entry of this.intervals.values()) {
      entry.cancelled = true;
      if (entry.nativeHandle !== null) clearTimeout(entry.nativeHandle);
    }
    this.timeouts.clear();
    this.intervals.clear();
  }
}

export const experienceClock = new ExperienceClock();

export function createExperienceClock(options?: {
  useNativeTimers?: boolean;
  nowProvider?: () => number;
}): ExperienceClock {
  return new ExperienceClock(options);
}
