import type { Mode } from './game/types';

/** UI tekstovi (faza 1: samo hrvatski). */
export const MODE_LABEL: Record<Mode, string> = {
  nameToFlag: 'Država → zastava',
  flagToName: 'Zastava → država',
  typeName: 'Upiši državu',
};

export const MODE_HINT: Record<Mode, string> = {
  nameToFlag: 'Vidiš naziv države, biraš jednu od četiri zastave.',
  flagToName: 'Vidiš zastavu, biraš jedan od četiri naziva.',
  typeName: 'Vidiš zastavu i sam upisuješ naziv — bez ponuđenih odgovora.',
};

export const MODE_PROMPT: Record<Mode, string> = {
  nameToFlag: 'Koja je zastava?',
  flagToName: 'Koja je ovo država?',
  typeName: 'Koja je ovo država?',
};

/** Kazna za netočan odgovor: "−3 s" / "bez kazne". */
export const penaltyLabel = (sec: number): string => (sec === 0 ? 'bez kazne' : `−${sec} s`);

/** Za čitače ekrana: "Minus 1 sekunda." / "Minus 3 sekunde." / "" */
export const penaltySpoken = (sec: number): string =>
  sec === 0 ? '' : ` Minus ${sec} ${sec === 1 ? 'sekunda' : 'sekunde'}.`;

export const ATTRIBUTION = 'Zastave: Flagpedia.net (javna domena)';
