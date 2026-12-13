import { DEFAULT_PENALTY_SEC, PENALTIES, type PenaltySec } from '../game/scoring';
import { DURATIONS, MODES, type DurationSec, type Mode } from '../game/types';

/** Sinkrone lokalne postavke (nisu dio ResultsStore — ne idu na server). */
const KEY = 'flagg:v1:prefs';

export type ThemePref = 'light' | 'dark';

export interface Prefs {
  theme: ThemePref | null;
  mode: Mode;
  durationSec: DurationSec;
  penaltySec: PenaltySec;
}

const DEFAULTS: Prefs = {
  theme: null,
  mode: 'nameToFlag',
  durationSec: 60,
  penaltySec: DEFAULT_PENALTY_SEC,
};

export function loadPrefs(): Prefs {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Prefs>;
    return {
      theme: p.theme === 'light' || p.theme === 'dark' ? p.theme : null,
      mode: MODES.includes(p.mode as Mode) ? (p.mode as Mode) : DEFAULTS.mode,
      durationSec: DURATIONS.includes(p.durationSec as DurationSec)
        ? (p.durationSec as DurationSec)
        : DEFAULTS.durationSec,
      penaltySec: PENALTIES.includes(p.penaltySec as PenaltySec)
        ? (p.penaltySec as PenaltySec)
        : DEFAULTS.penaltySec,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function savePrefs(patch: Partial<Prefs>): Prefs {
  const next = { ...loadPrefs(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}
