import type { Mode } from './game/types';

/** UI tekstovi (faza 1: samo hrvatski). */
export const MODE_LABEL: Record<Mode, string> = {
  nameToFlag: 'Država → zastava',
  flagToName: 'Zastava → država',
};

export const MODE_HINT: Record<Mode, string> = {
  nameToFlag: 'Vidiš naziv države, biraš jednu od četiri zastave.',
  flagToName: 'Vidiš zastavu, biraš jedan od četiri naziva.',
};

export const MODE_PROMPT: Record<Mode, string> = {
  nameToFlag: 'Koja je zastava?',
  flagToName: 'Koja je ovo država?',
};

export const ATTRIBUTION = 'Zastave: Flagpedia.net (javna domena)';
