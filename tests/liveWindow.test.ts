// Where a game in progress stands against the live record: the stretch it covers, and the looks
// the scheduled job takes before and after it.
import { describe, expect, it } from 'vitest';
import { liveStage, playedShare, stageOf } from '../src/model/liveWindow';
import { liveLook } from '../src/track/job';
import { splitByStage, stageAhead, type FitState } from '../src/ui/bestBets';
import type { GameMarket, Parlay } from '../src/model/parlays';
import { STAGE_MIN_PICKS } from '../src/model/propFit';
import type { PropEntry, PropSnap } from '../src/track/types';

describe('the live window', () => {
  it('covers the NBA 2nd and 3rd quarters', () => {
    expect(liveStage('nba', 1, 300)).toBe('early');
    expect(liveStage('nba', 2, 720)).toBe('tested');
    expect(liveStage('nba', 3, 1)).toBe('tested');
    expect(liveStage('nba', 4, 720)).toBe('late');
    expect(liveStage('nba', 5, 200)).toBe('late');
  });

  it('covers college from 10:00 into the game to 10:00 from the end', () => {
    expect(playedShare('ncaam', 1, 600)).toBe(0.25);
    expect(liveStage('ncaam', 1, 601)).toBe('early');
    expect(liveStage('ncaam', 1, 600)).toBe('tested');
    expect(liveStage('ncaam', 2, 601)).toBe('tested');
    expect(liveStage('ncaam', 2, 600)).toBe('late');
  });

  it('treats a live market without a game clock as tested, as before', () => {
    expect(stageOf({ league: 'nba' })).toBe('tested');
    expect(stageOf({ league: 'nba', clock: { period: 4, clockSec: 100 } })).toBe('late');
  });

  it('takes each look once, in its stretch', () => {
    const snap = (period: number, clockSec: number): PropSnap => ({ model: '1', takenAt: '', n: 1, rows: [], at: { period, clockSec, home: 0, away: 0 } });
    const none = undefined as PropEntry | undefined;
    const with_ = (o: Partial<PropEntry>) => o as PropEntry;
    expect(liveLook('nba', none, 1, 660)).toBeUndefined();
    expect(liveLook('nba', none, 1, 300)).toBe('early');
    expect(liveLook('nba', with_({ early: snap(1, 300) }), 1, 100)).toBeUndefined();
    expect(liveLook('nba', with_({ early: snap(1, 300) }), 2, 600)).toBe('live');
    expect(liveLook('nba', with_({ live: snap(2, 600) }), 2, 100)).toBeUndefined();
    expect(liveLook('nba', with_({ live: snap(2, 600) }), 3, 600)).toBe('live2');
    // A first look taken after halftime gets no second.
    expect(liveLook('nba', with_({ live: snap(3, 600) }), 3, 100)).toBeUndefined();
    expect(liveLook('nba', with_({ live: snap(2, 600), live2: snap(3, 600) }), 4, 600)).toBe('late');
    expect(liveLook('nba', with_({ late: snap(4, 600) }), 4, 400)).toBeUndefined();
    expect(liveLook('nba', none, 4, 120)).toBeUndefined();
    expect(liveLook('nba', none, undefined, undefined)).toBeUndefined();
  });

  type Flat = { win: number; loss: number; roi: number };
  const Z: Flat = { win: 0, loss: 0, roi: 0 };
  /** A fit whose 4th-quarter record went `all` overall and `fresh` on fresh lines. */
  const lateFit = (all?: Flat, fresh?: Flat) =>
    ({
      fits: { live: [0, 1, 0], minEdge: 0.03 },
      file: { live: { ...(all ? { late: { picks: { ...all, lo: 0, hi: 0 }, byAge: { fresh: fresh ?? Z, stale: Z, unknown: 0 } } } : {}) } },
    }) as unknown as FitState;

  it("lists a stretch's picks with the rest only once its fresh-line record is ahead over enough picks", () => {
    expect(STAGE_MIN_PICKS).toBe(100);
    expect(stageAhead(lateFit(), 'tested')).toBe(true);
    expect(stageAhead(lateFit(), 'late')).toBe(false);
    // The first week's 4th quarter: 147-70 overall, almost all of it on older lines. Not enough.
    expect(stageAhead(lateFit({ win: 147, loss: 70, roi: 0.38 }, { win: 25, loss: 20, roi: 0.08 }), 'late')).toBe(false);
    // A good first night is a coin flip, not a record.
    expect(stageAhead(lateFit({ win: 3, loss: 1, roi: 0.4 }, { win: 3, loss: 1, roi: 0.4 }), 'late')).toBe(false);
    expect(stageAhead(lateFit({ win: 120, loss: 90, roi: 0.1 }, { win: 57, loss: 42, roi: 0.1 }), 'late')).toBe(false);
    expect(stageAhead(lateFit({ win: 120, loss: 90, roi: 0.1 }, { win: 58, loss: 42, roi: 0.1 }), 'late')).toBe(true);
    expect(stageAhead(lateFit({ win: 120, loss: 90, roi: 0.1 }, { win: 50, loss: 55, roi: -0.05 }), 'late')).toBe(false);
    // Each stretch on its own record.
    expect(stageAhead(lateFit({ win: 120, loss: 90, roi: 0.1 }, { win: 58, loss: 42, roi: 0.1 }), 'early')).toBe(false);
  });

  it('keeps picks on older lines from the opening and closing stretches folded, even once a stretch is listed', () => {
    const now = Date.parse('2026-11-28T03:00:00Z');
    const pick = (gameId: string, minAgo?: number) =>
      ({ legs: [{ gameId, prop: { updated: minAgo == null ? undefined : new Date(now - minAgo * 60_000).toISOString() } }] }) as unknown as Parlay;
    const markets = [
      { gameId: 'q4', league: 'nba', clock: { period: 4, clockSec: 400 } },
      { gameId: 'q3', league: 'nba', clock: { period: 3, clockSec: 400 } },
    ] as GameMarket[];
    const picks = [pick('q4', 1), pick('q4', 12), pick('q4'), pick('q3', 1), pick('q3', 12)];
    const keys = (ps: Parlay[]) => ps.map((p) => `${p.legs[0].gameId}:${p.legs[0].prop!.updated ? 'dated' : 'undated'}`);
    // Not listed yet: every 4th-quarter pick folds; the 3rd quarter's, fresh or not, list as before.
    const before = splitByStage(picks, markets, lateFit(), now);
    expect(before.tested).toEqual([picks[3], picks[4]]);
    expect(before.untested).toEqual([picks[0], picks[1], picks[2]]);
    // Listed on its fresh lines: only the fresh 4th-quarter pick joins.
    const after = splitByStage(picks, markets, lateFit({ win: 120, loss: 90, roi: 0.1 }, { win: 58, loss: 42, roi: 0.1 }), now);
    expect(after.tested).toEqual([picks[0], picks[3], picks[4]]);
    expect(keys(after.untested)).toEqual(['q4:dated', 'q4:undated']);
  });
});
