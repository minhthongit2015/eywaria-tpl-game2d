import type { LevelDefinition, RunInput } from './game/types';
import type { RunSnapshot, RunListener } from './RunService';
import type { GameSettings } from './SettingsService';

export interface RunSummary {
  levelId: string;
  status: RunSnapshot['state']['status'];
  score: number;
  collected: number;
  remaining: number;
  timeRemainingMs: number;
}

/**
 * Everything this game can do, as one contract.
 *
 * The app calls it, the Eywarian exposes it, and the tests drive it. There is
 * no second path into the run: a UI that reaches past this to a service is how
 * a capability ends up implemented twice and behaving differently.
 */
export interface GameCoreAPI {
  /** @eywariaEffect read */
  listLevels(): readonly LevelDefinition[];

  startRun(levelId?: string, seed?: number): RunSnapshot;
  markReady(): RunSnapshot;
  pauseRun(): RunSnapshot;
  resumeRun(): RunSnapshot;
  abandonRun(): RunSnapshot;

  setInput(input: RunInput): void;
  /** Advances the run by a wall-clock delta. The caller owns the clock. */
  tick(elapsedMs: number): RunSnapshot;

  /** @eywariaEffect read */
  getSnapshot(): RunSnapshot;
  /** @eywariaEffect read */
  getSummary(): RunSummary;
  subscribeToRun(listener: RunListener): () => void;

  /** @eywariaEffect read */
  getSettings(): GameSettings;
  updateSettings(patch: Partial<GameSettings>): GameSettings;
}
