// Einstellbare Parameter pro Spiel für eigene Trainingspläne.
// Schlüssel entsprechen den globalen Einstellungen (settings.js) – ein Plan überschreibt sie nur für seinen Lauf.
export const PLAN_PARAMS = {
  sequence: [
    { key: 'seqMode', label: 'Zählweise', type: 'choice', options: [['count', 'Selbst zählen'], ['track', 'Mitzählen']] },
    { key: 'seqHits', label: 'Treffer 20–17', type: 'number', min: 1, max: 50 },
    { key: 'seqBullHits', label: 'Treffer Bull', type: 'number', min: 1, max: 50 },
  ],
  hilo: [
    { key: 'hlUpper', label: 'Obergrenze', type: 'number', min: 1, max: 179 },
    { key: 'hlLower', label: 'Untergrenze', type: 'number', min: 1, max: 179 },
    { key: 'hlPlayers', label: 'Spieler', type: 'number', min: 2, max: 8 },
  ],
  warmup: [{ key: 'warmupMin', label: 'Dauer', type: 'choice', options: [[1, '1 Min'], [2, '2 Min'], [3, '3 Min'], [4, '4 Min']] }],
  switch: [{ key: 'switchMin', label: 'Dauer', type: 'choice', options: [[1, '1 Min'], [2, '2 Min'], [3, '3 Min'], [4, '4 Min'], [5, '5 Min']] }],
  atcBoard: [{ key: 'atcMode', label: 'Modus', type: 'choice', options: [['simple', 'Aus dem Kopf'], ['detailed', 'Zum Mitklicken']] }, { key: 'atcBoardRev', def: false, label: 'Richtung', type: 'choice', options: [[false, 'Normal'], [true, 'Reverse']] }],
  score65: [{ key: 's65Mode', def: 'count', label: 'Spielende', type: 'choice', options: [['time', 'Zeit'], ['count', 'Aufnahmen'], ['hits', 'Treffer-Ziel']] }, { key: 's65Min', def: 5, label: 'Minuten', type: 'choice', options: [[3, '3'], [5, '5'], [7, '7'], [10, '10']], when: p => (p.s65Mode ?? 'count') === 'time' }, { key: 's65Count', def: 20, label: 'Aufnahmen', type: 'choice', options: [[10, '10'], [20, '20'], [30, '30'], [50, '50']], when: p => (p.s65Mode ?? 'count') === 'count' }, { key: 's65Hits', def: 10, label: 'Geschafft', type: 'choice', options: [[5, '5'], [10, '10'], [15, '15'], [20, '20']], when: p => (p.s65Mode ?? 'count') === 'hits' }],
  t4d: [{ key: 't4dMode', def: 'time', label: 'Spielende', type: 'choice', options: [['time', 'Zeit'], ['count', 'Versuche'], ['hits', 'Treffer-Ziel']] }, { key: 't4dMin', def: 10, label: 'Minuten', type: 'choice', options: [[3, '3'], [5, '5'], [7, '7'], [10, '10']], when: p => (p.t4dMode ?? 'time') === 'time' }, { key: 't4dCount', def: 20, label: 'Versuche', type: 'choice', options: [[10, '10'], [20, '20'], [30, '30'], [50, '50']], when: p => (p.t4dMode ?? 'time') === 'count' }, { key: 't4dHits', def: 10, label: 'Gecheckt', type: 'choice', options: [[5, '5'], [10, '10'], [15, '15'], [20, '20']], when: p => (p.t4dMode ?? 'time') === 'hits' }],
  atcx: [{ key: 'atcxExtreme', def: false, label: 'Modus', type: 'choice', options: [[false, 'Normal'], [true, 'Extreme']] }, { key: 'atcxVar', def: 'S', label: 'Ring', type: 'choice', options: [['S', 'Single'], ['D', 'Doppel'], ['T', 'Triple']] }, { key: 'atcxOrder', def: 'nums', label: 'Reihenfolge', type: 'choice', options: [['nums', '1–20'], ['board', 'Uhrzeigersinn']] }, { key: 'atcxRev', def: false, label: 'Richtung', type: 'choice', options: [[false, 'Normal'], [true, 'Reverse']] }],
  fussball: [{ key: 'fbGoals', def: 10, label: 'Tore', type: 'choice', options: [[5, '5'], [10, '10'], [15, '15'], [20, '20']] }],
  pm41: [{ key: 'pmMode', def: 'time', label: 'Spielart', type: 'choice', options: [['time', 'Auf Zeit'], ['score', 'Bis Zielwert']] }, { key: 'pmMin', def: 5, label: 'Minuten', type: 'choice', options: [[3, '3'], [5, '5'], [7, '7'], [10, '10']], when: p => p.pmMode !== 'score' }, { key: 'pmTarget', def: 100, label: 'Zielwert', type: 'number', min: 80, max: 170, step: 10, when: p => p.pmMode === 'score' }],
  atcSingle: [{ key: 'atcMode', label: 'Modus', type: 'choice', options: [['simple', 'Aus dem Kopf'], ['detailed', 'Zum Mitklicken']] }, { key: 'atcSingleRev', def: false, label: 'Richtung', type: 'choice', options: [[false, 'Normal'], [true, 'Reverse']] }],
  atcDouble: [{ key: 'atcMode', label: 'Modus', type: 'choice', options: [['simple', 'Aus dem Kopf'], ['detailed', 'Zum Mitklicken']] }, { key: 'atcDoubleRev', def: false, label: 'Richtung', type: 'choice', options: [[false, 'Normal'], [true, 'Reverse']] }],
  atcTriple: [{ key: 'atcMode', label: 'Modus', type: 'choice', options: [['simple', 'Aus dem Kopf'], ['detailed', 'Zum Mitklicken']] }, { key: 'atcTripleRev', def: false, label: 'Richtung', type: 'choice', options: [[false, 'Normal'], [true, 'Reverse']] }],
  checkouts: [
    { key: 'coMode', label: 'Spielen nach', type: 'choice', options: [['count', 'Checks'], ['time', 'Zeit']] },
    { key: 'coCount', label: 'Checks benötigt', type: 'choice', options: [[5, '5'], [10, '10'], [15, '15'], [20, '20']], when: p => p.coMode === 'count' },
    { key: 'coMinutes', label: 'Minuten', type: 'number', min: 1, max: 120, when: p => p.coMode === 'time' },
    { key: 'coRange', label: 'Zahlenbereich', type: 'range' },
    { key: 'coShowPath', label: 'Checkout-Weg', type: 'toggle' },
  ],
  doubles: [
    { key: 'dblCustom', label: 'Reihenfolge', type: 'dblseq' },
    { key: 'dblMode', label: 'Spielen nach', type: 'choice', options: [['time', 'Zeit'], ['hits', 'Treffer'], ['rounds', 'Runden']] },
    { key: 'dblRounds', label: 'Runden', type: 'number', min: 1, max: 50, when: p => p.dblMode === 'rounds' },
    { key: 'dblMinutes', label: 'Dauer', type: 'choice', options: [[3, '3 Min'], [5, '5 Min'], [7, '7 Min']], when: p => p.dblMode === 'time' },
    { key: 'dblHits', label: 'Treffer-Ziel', type: 'number', min: 1, max: 200, when: p => p.dblMode === 'hits' },
  ],
  l121: [
    { key: 'l121Variant', label: 'Variante', type: 'choice', options: [['classic', 'Klassisch'], ['leek', 'Leek'], ['grob', 'GROB Boys']] },
    { key: 'l121GrobDarts', label: 'GROB Boys: Darts', type: 'choice', options: [[9, '9 Darts'], [12, '12 Darts']], when: p => p.l121Variant === 'grob' },
  ],
  drill: [{ key: 'drillMin', label: 'Dauer', type: 'choice', options: [[3, '3 Min'], [5, '5 Min'], [7, '7 Min']] }],
  scoring: [
    { key: 'scTarget', label: 'Ziel', type: 'choice', options: [['T20', 'T20'], ['T19', 'T19'], ['free', 'Frei']] },
    { key: 'scRounds', label: 'Aufnahmen', type: 'choice', options: [[10, '10'], [15, '15'], [20, '20'], [30, '30']] },
  ],
  d27: [
    { key: 'd27Mode', label: 'Bei 0 Punkten', type: 'choice', options: [['stop', 'Schluss'], ['play', 'Durchspielen']] },
    { key: 'd27Bull', label: 'Bull am Ende', type: 'toggle' },
  ],
  setup: [
    { key: 'suRange', label: 'Start-Rest', type: 'choice', options: [['low', '101–170'], ['mid', '171–230'], ['high', '231–301']] },
    { key: 'suRounds', label: 'Runden', type: 'number', min: 3, max: 30 },
  ],
  leave: [{ key: 'lvCount', label: 'Fragen', type: 'number', min: 3, max: 40 }],
  cricket: [
    { key: 'crVariant', label: 'Variante', type: 'choice', def: 'standard', options: [['standard', 'Standard'], ['cut', 'Cut-Throat'], ['noscore', 'No Score'], ['tactics', 'Tactics'], ['random', 'Random'], ['mpr', 'MPR']] },
    { key: 'crOpp', label: 'Gegner', type: 'choice', def: 'cpu', options: [['solo', 'Allein'], ['cpu', 'Computer']] },
    { key: 'crCpu', label: 'Computer (Ø)', type: 'number', def: 55, min: 20, max: 115 },
  ],
  pressure: [
    { key: 'prLevel', label: 'Druck', type: 'choice', def: 'mid', options: [['easy', 'Leicht'], ['mid', 'Mittel'], ['hard', 'Schwer']] },
    { key: 'prCount', label: 'Situationen', type: 'choice', def: 12, options: [[8, '8'], [12, '12'], [20, '20']] },
  ],
  catch40: [
    { key: 'c40Count', label: 'Zahlen', type: 'choice', def: 40, options: [[10, '10'], [20, '20'], [40, '40']] },
    { key: 'c40Order', label: 'Reihenfolge', type: 'choice', def: 'up', options: [['up', '61 → 100'], ['rand', 'Zufall']] },
  ],
  hundred: [
    { key: 'hdTarget', label: 'Ziel', type: 'choice', def: 'T20', options: [['T20', 'T20'], ['T19', 'T19'], ['S20', 'S20'], ['D16', 'D16'], ['D20', 'D20'], ['Bull', 'Bull']] },
    { key: 'hdDarts', label: 'Darts', type: 'choice', def: 100, options: [[30, '30'], [60, '60'], [100, '100']] },
  ],
  lucky: [
    { key: 'lkLevel', label: 'Stufe', type: 'choice', def: 'mid', options: [['easy', 'Leicht'], ['mid', 'Mittel'], ['hard', 'Schwer'], ['pro', 'Profi']] },
    { key: 'lkRounds', label: 'Aufnahmen', type: 'choice', def: 10, options: [[10, '10'], [15, '15'], [20, '20']] },
  ],
  bullhunter: [{ key: 'bhMode', label: 'Modus', type: 'choice', def: 'd30', options: [['d30', '30 Darts'], ['d60', '60 Darts'], ['sd', 'Sudden Death']] }],
  survival: [{ key: 'svDifficulty', label: 'Stufe', type: 'choice', options: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard'], ['insane', 'Insane']] }],
};

// Startwerte für einen neuen Plan aus den aktuellen Einstellungen
export function defaultParams(settings, gameIds) {
  const p = {};
  for (const id of gameIds) for (const f of PLAN_PARAMS[id] || []) {
    if (f.key === 'coRange') { p.coMin = settings.coMin; p.coMax = settings.coMax; }
    else p[f.key] = Array.isArray(settings[f.key]) ? [...settings[f.key]] : (settings[f.key] ?? f.def);
  }
  return p;
}
