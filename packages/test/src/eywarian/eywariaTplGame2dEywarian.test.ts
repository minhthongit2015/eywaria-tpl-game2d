import { describe, expect, it } from 'vitest';
import { eywarianId } from '@eywaria/eywarian-core';
import {
  eywariaTplGame2dEywarianDef,
  eywariaTplGame2dEywarianAPI,
} from '@eywaria-tpl-game2d/eywarian';
import { gameCoreAPI } from '@eywaria-tpl-game2d/core';

describe('eywariaTplGame2dEywarian', () => {
  it('declares a stable id and a described identity', () => {
    expect(eywariaTplGame2dEywarianDef.id).toBe(eywarianId('eywaria-tpl-game2d'));
    expect(eywariaTplGame2dEywarianDef.info.name).toBeTruthy();
    expect(eywariaTplGame2dEywarianDef.info.description).toBeTruthy();
  });

  it('exposes the core capabilities under the short core branch', () => {
    // The Eywarian is a door onto the same API the app calls, not a second
    // implementation of it.
    expect(typeof eywariaTplGame2dEywarianAPI.core.listLevels).toBe('function');
    expect(eywariaTplGame2dEywarianAPI.core.listLevels()).toEqual(gameCoreAPI.listLevels());
  });

  it('answers a task with the current run status', async () => {
    gameCoreAPI.startRun();
    const result = await eywariaTplGame2dEywarianDef.taskHandler!.handle(
      { id: 'task-1' } as never,
      {} as never,
    );

    expect(result).toMatchObject({ type: 'text' });
    expect(String((result as { data: string }).data)).toContain('eywaria-tpl-game2d');
  });
});
