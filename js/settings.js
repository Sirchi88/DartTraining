import { DEFAULT_CATS, DEFAULT_GAME_CATS } from './categories.js';
// Einstellungs-Schema: Neue Einstellungen hier ergänzen – der Admin-Bereich
// rendert sie automatisch. Typen: choice | number | toggle
export const SETTINGS_SCHEMA = [
  { section: 'Allgemein', key: 'boardStyle', label: 'Board-Stil', hint: 'Gilt für alle Spiele mit Board', type: 'choice', options: [['real', 'Turnier-Original'], ['noir', 'Dunkel (Noir)'], ['classic', 'Klassisch']], default: 'real' },
  { section: 'Allgemein', key: 'theme', label: 'Design', hint: 'TheLeek-Design oder TSV-Design (TSV 1913 Ettringen)', type: 'choice', options: [['pro', 'Pro'], ['leek', 'TheLeek'], ['diagonal', 'TheLeek Diagonal'], ['clean', 'Clean List'], ['today', 'Heute-Karte'], ['dash', 'Dashboard'], ['tsv', 'TSV']], default: 'pro', custom: true },
  { section: 'Allgemein', key: 'sound', label: 'Töne', hint: 'Kurze Klick-, Treffer- und Timer-Töne', type: 'toggle', default: true },
  { section: 'Allgemein', key: 'versus', label: 'Versus im Startmenü', hint: 'Duell-Modus auf einem Gerät', type: 'toggle', default: true },
  { section: 'Allgemein', key: 'badgePopups', label: 'Abzeichen-Pop-ups', hint: 'Einblendung beim Freischalten (Abzeichen werden immer gesammelt)', type: 'toggle', default: true },
  { section: 'Allgemein', key: 'keepAwake', label: 'Display immer an', hint: 'Bildschirm geht in der App nicht aus (auch auf iPhone)', type: 'toggle', default: true },
  { section: 'Allgemein', key: 'streakHome', label: 'Trainings-Serie auf der Startseite', type: 'toggle', default: true },

  { section: 'Warm-up & 20-Switch', key: 'warmupMin', label: 'Warm-up-Dauer', hint: 'Im TheLeek WarmUp immer 3 Min', type: 'choice', options: [[1, '1 Min'], [2, '2 Min'], [3, '3 Min'], [4, '4 Min']], default: 3 },
  { section: 'Warm-up & 20-Switch', key: 'switchMin', label: '20-Switch-Dauer', hint: 'Im TheLeek WarmUp immer 2 Min', type: 'choice', options: [[1, '1 Min'], [2, '2 Min'], [3, '3 Min'], [4, '4 Min'], [5, '5 Min']], default: 3 },

  { section: '20 / 19 / 18 / 17 / Bull', key: 'seqMode', label: 'Zählweise', hint: 'Selbst zählen (ohne Statistik) oder Mitzählen (jeden Dart tippen)', type: 'choice', options: [['count', 'Selbst zählen'], ['track', 'Mitzählen']], default: 'count' },
  { section: '20 / 19 / 18 / 17 / Bull', key: 'seqHits', label: 'Treffer 20–17 (Individuell/Einzel)', type: 'number', min: 1, max: 50, step: 1, default: 12 },
  { section: '20 / 19 / 18 / 17 / Bull', key: 'seqBullHits', label: 'Treffer Bull (Individuell/Einzel)', type: 'number', min: 1, max: 50, step: 1, default: 12 },
  { section: '20 / 19 / 18 / 17 / Bull', key: 'seqLeekHits', label: 'Treffer 20–17 (TheLeek)', type: 'number', min: 1, max: 50, step: 1, default: 9 },
  { section: '20 / 19 / 18 / 17 / Bull', key: 'seqLeekBull', label: 'Treffer Bull (TheLeek)', type: 'number', min: 1, max: 50, step: 1, default: 6 },

  { section: 'Around the Clock', key: 'atcMode', label: 'Standard-Modus', hint: 'Aus dem Kopf: selbst zählen · Zum Mitklicken: jeden Dart quittieren', type: 'choice', options: [['simple', 'Aus dem Kopf'], ['detailed', 'Zum Mitklicken']], default: 'detailed' },
  { section: 'Around the Clock', key: 'atcSingleLimit', label: 'Fehlwurf-Grenze Single', type: 'number', min: 0, max: 200, step: 1, default: 5 },
  { section: 'Around the Clock', key: 'atcDoubleLimit', label: 'Fehlwurf-Grenze Doppel', type: 'number', min: 0, max: 500, step: 1, default: 30 },
  { section: 'Around the Clock', key: 'atcBoardLimit', label: 'Fehlwurf-Grenze Uhrzeigersinn', type: 'number', min: 0, max: 500, step: 1, default: 10 },
  { section: 'Around the Clock', key: 'atcTripleLimit', label: 'Fehlwurf-Grenze Triple', type: 'number', min: 0, max: 500, step: 1, default: 30 },
  { section: 'Around the Clock', key: 'atcLimitOn', label: 'Fehlwurf-Grenze aktiv', hint: 'Aus = ohne Grenze spielen', type: 'toggle', default: true },
  { section: 'Around the Clock', key: 'atcRetryOffer', label: '„Nochmal“ anbieten', hint: 'Sobald die Grenze überschritten ist, fragt die App, ob du von vorne beginnen willst', type: 'toggle', default: true },

  { section: 'Random Checkouts', key: 'coMin', label: 'Range von', hint: 'Empfohlen: 20', type: 'number', min: 2, max: 170, step: 1, default: 20 },
  { section: 'Random Checkouts', key: 'coMax', label: 'Range bis', hint: 'Empfohlen: 90', type: 'number', min: 2, max: 170, step: 1, default: 90 },
  { section: 'Random Checkouts', key: 'coMode', label: 'Standardmodus', type: 'choice', options: [['count', 'Checks'], ['time', 'Zeit']], default: 'count' },
  { section: 'Random Checkouts', key: 'coCount', label: 'Checks benötigt', hint: 'Nur geschaffte Checkouts zählen · TheLeek: 10', type: 'choice', options: [[5, '5'], [10, '10'], [15, '15'], [20, '20']], default: 15 },
  { section: 'Random Checkouts', key: 'coMinutes', label: 'Standard-Zeit', hint: 'Minuten', type: 'number', min: 1, max: 120, step: 1, default: 5 },
  { section: 'Random Checkouts', key: 'coMissLimit', label: 'Verloren nach Fehlern', hint: '0 = aus · TheLeek: immer 10', type: 'number', min: 0, max: 50, step: 1, default: 0 },
  { section: 'Random Checkouts', key: 'coShowPath', label: 'Checkout-Weg anzeigen', type: 'toggle', default: true },

  { section: 'Lieblingsdoppel', key: 'dblMode', label: 'Standardmodus', type: 'choice', options: [['time', 'Zeit'], ['hits', 'Treffer'], ['rounds', 'Runden']], default: 'time' },
  { section: 'Lieblingsdoppel', key: 'dblRounds', label: 'Runden (Modus Runden)', hint: 'je 3 Darts · eigene Pläne', type: 'number', min: 1, max: 50, step: 1, default: 10 },
  { section: 'Lieblingsdoppel', key: 'dblMinutes', label: 'Dauer', type: 'choice', options: [[2, '2'], [3, '3'], [5, '5'], [7, '7 Min']], default: 5 },
  { section: 'Lieblingsdoppel', key: 'dblHits', label: 'Treffer-Ziel', type: 'number', min: 1, max: 200, step: 1, default: 20 },

  { section: '121', key: 'l121GrobDarts', label: 'GROB Boys: Darts pro Zahl', hint: '12 Darts: 3 → +3, 6 → +2, 9 → +1 Leben', type: 'choice', options: [[9, '9 Darts'], [12, '12 Darts']], default: 9 },
  { section: '121', key: 'l121Variant', label: 'Standard-Variante', type: 'choice', options: [['classic', 'Klassisch'], ['leek', 'Leek'], ['grob', 'GROB Boys']], default: 'classic' },

  { section: 'Dran bleiben Junge', key: 'drillMin', label: 'Dauer', type: 'choice', options: [[3, '3'], [5, '5'], [7, '7 Min']], default: 5 },

  { section: 'Leek Survival', key: 'svDifficulty', label: 'Standard-Stufe', type: 'choice', options: [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard'], ['insane', 'Insane']], default: 'normal' },
  { section: 'Leek Survival', key: 'svLivesEasy', label: 'Leben Easy', type: 'number', min: 1, max: 30, step: 1, default: 10 },
  { section: 'Leek Survival', key: 'svLivesNormal', label: 'Leben Normal', type: 'number', min: 1, max: 30, step: 1, default: 7 },
  { section: 'Leek Survival', key: 'svLivesHard', label: 'Leben Hard', type: 'number', min: 1, max: 30, step: 1, default: 5 },
  { section: 'Leek Survival', key: 'svLivesInsane', label: 'Leben Insane', type: 'number', min: 1, max: 30, step: 1, default: 3 },

  { section: 'Höher 41 – Tiefer 26', key: 'hlUpper', label: 'Start-Obergrenze', type: 'number', min: 1, max: 179, step: 1, default: 41 },
  { section: 'Höher 41 – Tiefer 26', key: 'hlLower', label: 'Start-Untergrenze', type: 'number', min: 1, max: 179, step: 1, default: 26 },
  { section: 'Höher 41 – Tiefer 26', key: 'hlPlayers', label: 'Standard-Spieleranzahl', type: 'number', min: 2, max: 8, step: 1, default: 2 },
  { section: 'Höher 41 – Tiefer 26', key: 'hlInput', label: 'Standard-Eingabe', type: 'choice', options: [['darts', '3 Darts'], ['sum', 'Summe']], default: 'sum' },

  { section: 'Darts Theorie', key: 'learnDiff', label: 'Standard-Schwierigkeit', hint: 'Zeit pro Aufgabe', type: 'choice', options: [['relaxed', 'Entspannt 10s'], ['easy', 'Leicht 7s'], ['medium', 'Mittel 5s'], ['hard', 'Hart 3s'], ['leek', 'TheLeek 2s']], default: 'medium' },
  { section: 'Darts Theorie', key: 'learnRounds', label: 'Standard-Runden', type: 'number', min: 1, max: 50, step: 1, default: 10 },
  { section: 'Darts Theorie', key: 'finishMin', label: 'Finish-Wege: Range von', type: 'number', min: 2, max: 170, step: 1, default: 2 },
  { section: 'Darts Theorie', key: 'finishMax', label: 'Finish-Wege: Range bis', type: 'number', min: 2, max: 170, step: 1, default: 170 },
  { section: 'Darts Theorie', key: 'transMin', label: 'Übergänge: Rest von', type: 'number', min: 182, max: 350, step: 1, default: 265 },
  { section: 'Darts Theorie', key: 'transMax', label: 'Übergänge: Rest bis', type: 'number', min: 182, max: 350, step: 1, default: 320 },
  { section: 'Darts Theorie', key: 'transMode', label: 'Übergänge: Modus', type: 'choice', options: [['learn', 'Lernen'], ['train', 'Üben']], default: 'learn' },
  { section: 'Darts Theorie', key: 'callerView', label: 'Caller: Ansicht', type: 'choice', options: [['front', 'Spieler'], ['tv', 'TV-Kamera'], ['caller', 'Caller seitlich']], default: 'tv' },
  { section: 'Darts Theorie', key: 'callerMs', label: 'Caller: Abstand der Darts', type: 'choice', options: [[300, '0,3s'], [600, '0,6s'], [1000, '1s'], [1500, '1,5s'], [2000, '2s'], [3000, '3s']], default: 1000 },
  { section: 'Darts Theorie', key: 'callerThrower', label: 'Caller: Werfer', type: 'choice', options: [['amateur', 'Amateur'], ['gut', 'Gut'], ['leek', 'The Leek']], default: 'gut' },
  { section: 'Darts Theorie', key: 'quizCount', label: 'Quiz: Fragen pro Runde', type: 'number', min: 1, max: 50, step: 1, default: 10 },

  { section: 'Scoring-Runden', key: 'scRounds', label: 'Aufnahmen', type: 'choice', options: [[10, '10'], [15, '15'], [20, '20'], [30, '30']], default: 15 },
  { section: 'Scoring-Runden', key: 'scTarget', label: 'Ziel', type: 'choice', options: [['T20', 'T20'], ['T19', 'T19'], ['free', 'Frei']], default: 'T20' },
  { section: 'Doppel 27', key: 'd27Mode', label: 'Bei 0 Punkten', type: 'choice', options: [['stop', 'Schluss'], ['play', 'Durchspielen']], default: 'stop' },
  { section: 'Doppel 27', key: 'd27Bull', label: 'Bull am Ende', type: 'toggle', default: true },
  { section: 'Stellen & Checken', key: 'suRange', label: 'Start-Rest', type: 'choice', options: [['low', '101–170'], ['mid', '171–230'], ['high', '231–301']], default: 'mid' },
  { section: 'Stellen & Checken', key: 'suRounds', label: 'Runden', type: 'number', min: 3, max: 30, step: 1, default: 10 },
  { section: 'Stell-Wissen', key: 'lvCount', label: 'Fragen pro Runde', type: 'number', min: 3, max: 40, step: 1, default: 10 },

  { section: 'Versus', key: 'vsChecks', label: 'Random Checkouts: Checks zum Sieg', type: 'number', min: 1, max: 30, step: 1, default: 5 },

  { section: 'x01', key: 'x01AskDoubles', label: 'Darts aufs Doppel abfragen', hint: 'Für die Doppelquote – nach Aufnahmen im Finish-Bereich', type: 'toggle', default: true },
  { section: 'x01', key: 'playerCardIntro', label: 'Spielerkarte nach dem Ausbullen', hint: 'Deine Karte im TV-Stil (bearbeiten unter Mehr → Spielerkarte)', type: 'toggle', default: true },
  { section: 'x01', key: 'caller', label: 'Caller', hint: 'Englische Ansage der Scores', type: 'choice', options: [['off', 'Aus'], ['leek', 'Leek-Stimme'], ['voice', 'Gerätestimme'], ['own', 'Eigene Stimme']], default: 'leek' },

  { section: 'Bereit fürs Match?', key: 'readyQuote', label: 'Mindest-Checkout-Quote', hint: 'in %', type: 'number', min: 0, max: 100, step: 5, default: 40 },
];

// Diese Werte wählt man direkt vor dem Spiel bzw. beim Plan-Erstellen → nicht doppelt im Admin zeigen
const AT_START = ['warmupMin', 'switchMin', 'seqMode', 'seqHits', 'seqBullHits', 'atcMode', 'coMin', 'coMax', 'coMode', 'coCount', 'coMinutes', 'coShowPath',
  'dblMode', 'dblRounds', 'dblMinutes', 'dblHits', 'l121GrobDarts', 'l121Variant', 'drillMin', 'svDifficulty', 'hlUpper', 'hlLower', 'hlPlayers', 'hlInput',
  'learnDiff', 'learnRounds', 'finishMin', 'finishMax', 'transMin', 'transMax', 'transHit', 'transMode', 'callerView', 'callerMs', 'callerThrower', 'quizCount', 'scRounds', 'scTarget', 'd27Mode', 'd27Bull', 'suRange', 'suRounds', 'lvCount'];
for (const f of SETTINGS_SCHEMA) if (AT_START.includes(f.key)) f.hidden = true;
export const DEFAULT_SHORTCUTS = [41, 45, 58, 59, 60, 100];

// Standard im Leek-Programm (weitere Spiele sind wählbar, aber anfangs aus)
export const DEFAULT_LEEK_ORDER = ['warmup', 'sequence', 'atcSingle', 'switch', 'doubles', 'checkouts'];
export const DEFAULT_LEEKX_ORDER = ['warmup', 'sequence', 'atcSingle', 'atcDouble', 'doubles', 'switch', 'checkouts', 'l121'];

export function defaultSettings(gameIds = DEFAULT_LEEK_ORDER) {
  const s = {};
  for (const f of SETTINGS_SCHEMA) s[f.key] = f.default;
  s.leekOrder = [...DEFAULT_LEEK_ORDER.map(id => ({ id, on: true })), ...gameIds.filter(id => !DEFAULT_LEEK_ORDER.includes(id)).map(id => ({ id, on: false }))];
  s.leekXOrder = [...DEFAULT_LEEKX_ORDER.map(id => ({ id, on: true })), ...gameIds.filter(id => !DEFAULT_LEEKX_ORDER.includes(id)).map(id => ({ id, on: false }))];
  s.customOrder = gameIds.map(id => ({ id, on: false }));
  s.dblCustom = ['D20', 'D10', 'D5'];
  s.vsNames = ['', ''];
  s.vsCharacters = true;
  s.plans = [];
  s.dblHistory = [];
  s.categories = DEFAULT_CATS.map(c => ({ ...c }));
  s.gameCats = { ...DEFAULT_GAME_CATS };
  return s;
}

function normOrder(list, knownIds, defOn) {
  const seen = new Set();
  const order = Array.isArray(list) ? list.filter(o => o && knownIds.includes(o.id) && !seen.has(o.id) && seen.add(o.id)) : [];
  for (const id of knownIds) if (!seen.has(id)) order.push({ id, on: defOn(id) });
  return order.map(o => ({ id: o.id, on: !!o.on }));
}

export function normalizeSettings(raw, knownGameIds) {
  const s = { ...defaultSettings(knownGameIds), ...(raw || {}) };
  for (const f of SETTINGS_SCHEMA) {
    if (f.type === 'number') {
      let v = Number(s[f.key]);
      if (!Number.isFinite(v)) v = f.default;
      s[f.key] = Math.min(f.max, Math.max(f.min, Math.round(v)));
    } else if (f.type === 'choice') {
      if (!f.options.some(([v]) => v === s[f.key])) s[f.key] = f.default;
    } else if (f.type === 'toggle') {
      s[f.key] = !!s[f.key];
    }
  }
  if (s.coMin > s.coMax) [s.coMin, s.coMax] = [s.coMax, s.coMin];
  if (s.finishMin > s.finishMax) [s.finishMin, s.finishMax] = [s.finishMax, s.finishMin];
  if (s.transMin > s.transMax) [s.transMin, s.transMax] = [s.transMax, s.transMin];
  // Einmalige Umstellung: ATC Doppel nicht mehr im TheLeek-Standardprogramm
  if (raw && !raw.migr5 && Array.isArray(s.leekOrder)) s.leekOrder = s.leekOrder.map(o => o.id === 'atcDouble' ? { ...o, on: false } : o);
  s.migr5 = true;
  // Umstellung: „Lieblingsdoppel“ (2 Min D20·D10·D5) nach 20 Switch, vor Random Checkouts
  if (raw && !raw.migr6 && Array.isArray(s.leekOrder)) {
    const rest = s.leekOrder.filter(o => o && o.id !== 'doubles');
    const at = rest.findIndex(o => o.id === 'switch');
    rest.splice(at >= 0 ? at + 1 : rest.length, 0, { id: 'doubles', on: true });
    s.leekOrder = rest;
  }
  s.migr6 = true;
  // Umstellung 7: neue Startseite + neu sortierte Kategorien
  if (raw && !raw.migr7) { s.theme = s.theme === 'tsv' ? 'tsv' : 'pro'; s.categories = DEFAULT_CATS.map(c => ({ ...c })); s.gameCats = { ...DEFAULT_GAME_CATS }; }
  s.migr7 = true;
  if (raw && !raw.migr8 && (raw.caller === 'voice' || raw.caller == null)) s.caller = 'leek';
  s.migr8 = true;
  // Schnellstart: bis zu 3 Plätze (Spiel, TheLeek-Programm oder eigener Plan)
  if (!Array.isArray(s.quickStarts)) s.quickStarts = raw && raw.quickStart ? [raw.quickStart] : [];
  s.quickStarts = s.quickStarts.filter(q => q && q.t).slice(0, 3);
  if (typeof s.fullscreenGames !== 'boolean') s.fullscreenGames = false;
  if (!['classic', 'noir'].includes(s.boardSkin)) s.boardSkin = 'classic';
  if (typeof s.ringStyle !== 'string') s.ringStyle = 'default';
  if (typeof s.atcLimitOn !== 'boolean') s.atcLimitOn = true;
  if (typeof s.atcRetryOffer !== 'boolean') s.atcRetryOffer = true;
  if (!Array.isArray(s.homeKpis) || s.homeKpis.length !== 3) s.homeKpis = [{ m: 'x01avg' }, { m: 'dblq' }, { m: 'streak', goal: 7 }];
  if (!s.playerCard || typeof s.playerCard !== 'object') s.playerCard = {};
  if (!Array.isArray(s.hlNames)) s.hlNames = [];
  if (!Array.isArray(s.quizCats)) s.quizCats = [];
  s.leekOrder = normOrder(s.leekOrder, knownGameIds, () => false);
  s.leekXOrder = normOrder(s.leekXOrder, knownGameIds, () => false);
  s.customOrder = normOrder(s.customOrder, knownGameIds, () => false);
  if (!Array.isArray(s.dblCustom) || !s.dblCustom.length) s.dblCustom = ['D20', 'D10', 'D5'];
  if (!Array.isArray(s.vsNames)) s.vsNames = ['', ''];
  if (!Array.isArray(s.plans)) s.plans = [];
  if (!Array.isArray(s.weekPlans)) s.weekPlans = [];
  s.weekPlans = s.weekPlans.filter(w => w && Array.isArray(w.days) && w.days.length === 7).map(w => ({ ...w, days: w.days.map(d => (d && Array.isArray(d.games) ? { ...d, games: d.games.filter(id => knownGameIds.includes(id)) } : null)) }));
  if (!s.weekPlans.some(w => w.id === s.weekActive)) s.weekActive = s.weekPlans[0]?.id ?? null;
  s.plans = s.plans.filter(p => p && Array.isArray(p.games)).map(p => ({ ...p, games: p.games.filter(id => knownGameIds.includes(id)) }));
  if (!Array.isArray(s.dblHistory)) s.dblHistory = [];
  if (!Array.isArray(s.categories) || !s.categories.length) s.categories = DEFAULT_CATS.map(c => ({ ...c }));
  s.categories = s.categories.filter(c => c && c.id).map(c => ({ id: String(c.id), name: String(c.name || 'Kategorie') }));
  if (!s.gameCats || typeof s.gameCats !== 'object') s.gameCats = { ...DEFAULT_GAME_CATS };
  for (const id of knownGameIds) if (!s.categories.some(c => c.id === s.gameCats[id])) s.gameCats[id] = s.categories.some(c => c.id === DEFAULT_GAME_CATS[id]) ? DEFAULT_GAME_CATS[id] : s.categories[0].id;
  s.vsCharacters = s.vsCharacters !== false;
  if (!Array.isArray(s.x01Shortcuts) || !s.x01Shortcuts.length) s.x01Shortcuts = [...DEFAULT_SHORTCUTS];
  s.x01Shortcuts = s.x01Shortcuts.map(Number).filter(v => Number.isInteger(v) && v >= 0 && v <= 180).slice(0, 6);
  if (!s.x01Shortcuts.length) s.x01Shortcuts = [...DEFAULT_SHORTCUTS];
  return s;
}

export const svLives = (s, diff) => s[`svLives${diff[0].toUpperCase()}${diff.slice(1)}`];
