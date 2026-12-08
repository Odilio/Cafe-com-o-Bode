import {
  beginBodeCoffeeReturn,
  BODE_COFFEE_SERVICE_TIMING,
  BodeCupOfferingResult,
  cancelBodeCoffeeService,
  completeBodeCoffeeService,
  consumeBodeCoffeeSip,
  startBodeCoffeeService,
} from './coffeeWorkshop';
import type { ExperienceClock } from './experienceClock';
import type { WorldState } from './types';

export interface BodeServiceCoordinatorHooks {
  getWorld: () => WorldState;
  setWorld: (updater: WorldState | ((prev: WorldState) => WorldState)) => void;
  onStartAudio?: (world: WorldState) => void;
  onSipAudio?: (world: WorldState) => void;
  onReturnAudio?: (world: WorldState) => void;
}

export interface BodeCoffeeServiceCoordinator {
  /** Starts the timed 4-phase Bode coffee service lifecycle */
  start: (baseWorld?: WorldState) => BodeCupOfferingResult;
  /**
   * Cancels all pending service timers, bumps session/sequence tokens so stale callbacks
   * are ignored, and returns a normalized WorldState with cup restored and service cleared.
   */
  cancelAndNormalizeWorld: (world: WorldState, bumpSession?: boolean) => WorldState;
  /**
   * Cancels pending timers and normalizes the live world via `setWorld(cancelBodeCoffeeService)`.
   */
  cancelActiveAndNormalizeLive: (bumpSession?: boolean) => void;
  /**
   * Produces a normalized copy suitable for saving WITHOUT cancelling active timers yet,
   * so if saving fails and the player stays in-game, the live service continues cleanly.
   */
  prepareCleanSnapshotForSave: (world: WorldState) => WorldState;
  /** Cancels timers only (for unmount cleanup) */
  dispose: () => void;
  /** True when timers are currently scheduled for an active service */
  hasPendingTimers: () => boolean;
}

/**
 * §6: Real reusable coordinator for the timed Bode coffee service lifecycle.
 * Shared directly by `App.tsx` and integration tests so interruption paths (session switch,
 * sandbox enter/exit, voluntary departure + stay, and failed save on exit) are verified
 * against the exact production orchestrator.
 */
export function createBodeCoffeeServiceCoordinator(
  clock: Pick<ExperienceClock, 'setTimeout'>,
  hooks: BodeServiceCoordinatorHooks
): BodeCoffeeServiceCoordinator {
  let timers: Array<() => void> = [];
  let serviceSeq = 0;
  let sessionToken = 0;

  const clearTimers = (bumpSession: boolean) => {
    timers.forEach((cancel) => cancel());
    timers = [];
    serviceSeq += 1;
    if (bumpSession) {
      sessionToken += 1;
    }
  };

  return {
    start(baseWorld?: WorldState): BodeCupOfferingResult {
      const targetWorld = baseWorld ?? hooks.getWorld();
      const started = startBodeCoffeeService(targetWorld);
      if (!started.accepted) {
        return started;
      }

      clearTimers(false);
      const mySeq = serviceSeq;
      const mySession = sessionToken;

      hooks.setWorld(started.world);
      hooks.onStartAudio?.(started.world);

      const cancelDrink = clock.setTimeout(() => {
        if (serviceSeq !== mySeq || sessionToken !== mySession) return;
        hooks.setWorld((prev) => consumeBodeCoffeeSip(prev).world);
        hooks.onSipAudio?.(hooks.getWorld());
      }, BODE_COFFEE_SERVICE_TIMING.drinkAtMs);

      const cancelReturnStart = clock.setTimeout(() => {
        if (serviceSeq !== mySeq || sessionToken !== mySession) return;
        hooks.setWorld((prev) => beginBodeCoffeeReturn(prev).world);
        hooks.onReturnAudio?.(hooks.getWorld());
      }, BODE_COFFEE_SERVICE_TIMING.returnStartAtMs);

      const cancelComplete = clock.setTimeout(() => {
        if (serviceSeq !== mySeq || sessionToken !== mySession) return;
        timers = [];
        hooks.setWorld((prev) => completeBodeCoffeeService(prev).world);
      }, BODE_COFFEE_SERVICE_TIMING.completeAtMs);

      timers = [cancelDrink, cancelReturnStart, cancelComplete];
      return started;
    },

    cancelAndNormalizeWorld(world: WorldState, bumpSession = true): WorldState {
      clearTimers(bumpSession);
      return cancelBodeCoffeeService(world);
    },

    cancelActiveAndNormalizeLive(bumpSession = true): void {
      clearTimers(bumpSession);
      hooks.setWorld((prev) => cancelBodeCoffeeService(prev));
    },

    prepareCleanSnapshotForSave(world: WorldState): WorldState {
      return cancelBodeCoffeeService(world);
    },

    dispose(): void {
      clearTimers(true);
    },

    hasPendingTimers(): boolean {
      return timers.length > 0;
    },
  };
}
