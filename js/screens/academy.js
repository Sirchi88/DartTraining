// Leek Academy: drei Stufen (Anfänger, Fortgeschritten, Profi) mit Lektionen, Mental-Tipps, Level-Challenges und Trainingsplan.
import { h, iconBtn, ICONS, confetti, toast, confirmDialog } from '../ui.js';
import { store, uid } from '../store.js';
import { sound } from '../sound.js';
import { gameById } from '../games/registry.js';
import { ring } from '../dash.js';
import { theoryQuestions } from '../learn/theory.js';

// Nur Ergebnisse ab dem Academy-Start zählen (alte Trainings haken nichts ab)
const since = () => store.settings.academySince || Date.now();
const L = kind => store.list(kind).filter(r => (r.date || 0) >= since());
const any = (kind, fn = () => true) => L(kind).some(fn);
const theoryBest = st => Math.max(0, ...L('academy').filter(r => r.id === `theory-${st}`).map(r => r.score || 0));

export const STAGES = [
  {
    id: 'rookie', name: 'Anfänger', tag: 'Fundament', color: '#7CC242',
    claim: 'Nicht die 180 ist wichtig – sondern dass die 20, die 1 und die 5 immer wieder kommen.',
    lessons: [
      { t: 'Stand', ic: 'user', x: 'Stell dich seitlich, der Wurfarm-Fuß vorne (Rechtshänder: rechts). Gewicht auf dem vorderen Fuß, Oberkörper ruhig. Such dir EINEN Stand und markiere ihn – Konstanz beginnt am Boden.' },
      { t: 'Griff', ic: 'dart', x: 'So locker wie möglich, so fest wie nötig. 3–4 Finger am Barrel, der Dart zeigt leicht nach oben. Wenn die Fingerspitzen weiß werden, hältst du zu fest.' },
      { t: 'Wurf', ic: 'targetLine', x: 'Nur der Unterarm bewegt sich – Ellbogen bleibt (fast) stehen. Ausholen, beschleunigen, durchziehen: Die Hand zeigt am Ende aufs Ziel. Kein Schnippen aus dem Handgelenk.' },
      { t: 'Zielen', ic: 'bullseye', x: 'Schau auf einen kleinen Punkt, nicht aufs Feld. Augen, Dart und Ziel bilden eine Linie. Weniger denken, mehr schauen.' },
      { t: 'Gruppieren vor Treffen', ic: 'clover', x: 'Am Anfang zählt, dass deine Darts eng zusammen landen – egal wo. Wer gruppiert, kann später einfach „verschieben“. Übung: 100 Darts auf die Single 20.' },
      { t: 'Kurz & oft', ic: 'calendar', x: '20 Minuten an 4 Tagen bringen mehr als 2 Stunden am Sonntag. Immer mit Warm-up starten, immer mit einem Erfolgserlebnis aufhören.' },
    ],
    mental: [
      'Jeder Dart ist ein neuer Dart – der letzte ist vorbei.',
      'Atme vor der Aufnahme einmal tief durch die Nase ein und langsam aus.',
      'Zähl nicht die Fehlwürfe, zähl die guten Darts.',
      'Vergleiche dich mit dir von letzter Woche – nicht mit den Profis im TV.',
    ],
    challenges: [
      { id: 'rT', name: 'Theorie-Prüfung', goal: 'Theorie-Quiz Anfänger: 8 von 10 richtig.', theory: 'rookie', check: () => theoryBest('rookie') >= 8 },
      { id: 'r1', name: 'Die 20 sitzt', goal: '9 Darts auf die 20 – mindestens 5 landen im 20er-Segment.', manual: true },
      { id: 'r2', name: '60 mit 3 Darts', goal: 'Wirf eine Aufnahme mit mindestens 60 Punkten.', manual: true },
      { id: 'r3', name: 'Nachbarn', goal: 'Je 3 Darts auf 20, 1 und 5 – jede Zahl mindestens einmal getroffen.', manual: true },
      { id: 'r4', name: 'Einmal rum', goal: 'Around the Clock (Single) komplett durchspielen.', game: 'atcSingle', check: () => any('atcRuns', r => r.game === 'atcSingle' && !r.repeated) },
      { id: 'r5', name: 'Konstanz', goal: '100 Darts (mind. 30) auf Single 20 mit mindestens 50 % Treffern.', game: 'hundred', check: () => any('hundredRuns', r => r.target === 'S20' && r.darts >= 30 && r.quote >= 50) },
      { id: 'r6', name: 'Bull-Gefühl', goal: 'Bullseye Hunter (30 Darts) mit mindestens 100 Punkten.', game: 'bullhunter', check: () => any('bullRuns', r => r.mode === 'd30' && r.points >= 100) },
      { id: 'r7', name: 'Erste Doppel', goal: 'Bob’s 27 einmal spielen – egal wie es ausgeht.', game: 'd27', check: () => L('d27Runs').length > 0 },
      { id: 'r8', name: 'Standortbestimmung', goal: 'Mach deinen ersten Leistungstest.', game: 'ratingtest', check: () => L('ratingRuns').length > 0 },
    ],
    plan: { name: 'Academy · Anfänger', games: ['warmup', 'atcSingle', 'hundred', 'bullhunter'], params: { warmupMin: 3, hdTarget: 'S20', hdDarts: 30, bhMode: 'd30', atcMode: 'simple' } },
  },
  {
    id: 'pro2', name: 'Fortgeschritten', tag: 'Scoring & Finish', color: '#F2C230',
    claim: 'Jetzt wird gerechnet: Punkte machen, sauber stellen, Doppel treffen.',
    lessons: [
      { t: 'T20 und Ausweichen', ic: 'swap', x: 'Ist die T20 zu, geh auf die T19 – nicht auf die 1 oder 5 hoffen. Die 19 hat die gutmütigeren Nachbarn (7 und 3). Trainiere 20 Switch, bis der Wechsel automatisch kommt.' },
      { t: 'Stellen statt Hoffen', ic: 'stepDown', x: 'Über 170 nicht blind scoren: Lass dir ein Finish stehen, am liebsten 32, 40, 36 oder 100. Meide Bogeys (159, 162, 163, 165, 166, 168, 169).' },
      { t: 'Lieblingsdoppel', ic: 'heart', x: 'D16 und D20 sind Standard, weil man sie oft halbieren kann (32 → 16 → 8 → 4). Such dir ein Lieblingsdoppel und trainiere es täglich. Bob’s 27 zeigt dir, welche Doppel wackeln.' },
      { t: 'Wege kennen', ic: 'bulb', x: 'Lerne die Standardwege bis 100 auswendig (z. B. 81 = T19 D12, 67 = T17 D8). Wer am Board rechnet, verliert Rhythmus. Nutze „Finish-Wege“ unter Darts Theorie.' },
      { t: 'Rhythmus', ic: 'pulse', x: 'Wirf alle drei Darts im gleichen Tempo. Nicht nach dem ersten Treffer langsamer werden, nicht nach einem Fehlwurf hetzen.' },
      { t: 'Gezielt trainieren', ic: 'chart', x: 'Schau ins Dashboard: Wo ist dein Radar eingedellt? Plane 70 % der Zeit für Schwächen, 30 % für Stärken – und miss alles.' },
    ],
    mental: [
      'Baue eine feste Routine: Stand, Atmen, Zielpunkt fixieren, werfen. Jedes Mal gleich.',
      'Nach einem schlechten Dart: kurz abwenden, ausatmen, Reset. Die Routine ist dein Anker.',
      'Positives Selbstgespräch: „Ruhiger Arm“ statt „Bloß nicht daneben“.',
      'Druck im Training simulieren: Strafen, Punkte, Gegner – sonst ist das Match der erste Stresstest.',
    ],
    challenges: [
      { id: 'fT', name: 'Theorie-Prüfung', goal: 'Theorie-Quiz Fortgeschritten: 8 von 10 richtig.', theory: 'pro2', check: () => theoryBest('pro2') >= 8 },
      { id: 'f1', name: 'Die Tonne', goal: 'Wirf eine Aufnahme mit 100 oder mehr.', manual: true },
      { id: 'f2', name: 'Scoring Ø 45', goal: 'Scoring-Runden mit einem Average von 45 oder mehr.', game: 'scoring', check: () => any('scoringRuns', r => r.avg >= 45) },
      { id: 'f3', name: 'Bob’s 27 überleben', goal: 'Bob’s 27 komplett durchspielen und im Plus bleiben.', game: 'd27', check: () => any('d27Runs', r => r.completed && r.score > 0) },
      { id: 'f4', name: 'Catch 40: 40 Punkte', goal: 'Catch 40 (alle 40 Zahlen) mit 40+ Punkten.', game: 'catch40', check: () => any('catch40Runs', r => r.count === 40 && r.points >= 40) },
      { id: 'f5', name: '81 in 6 Darts', goal: 'Checke 81 mit maximal 6 Darts (z. B. T19 D12).', manual: true },
      { id: 'f6', name: 'Cricket MPR 2', goal: 'Cricket mit einer MPR von 2,0 oder mehr.', game: 'cricket', check: () => any('cricketRuns', r => r.mpr >= 2) },
      { id: 'f7', name: 'Druck aushalten', goal: 'Drucktraining „Mittel“ überleben.', game: 'pressure', check: () => any('pressureRuns', r => r.level === 'mid' && r.survived) },
      { id: 'f8', name: 'Rating 50', goal: 'Leek-Rating von 50 oder mehr im Leistungstest.', game: 'ratingtest', check: () => any('ratingRuns', r => r.rating >= 50) },
    ],
    plan: { name: 'Academy · Fortgeschritten', games: ['warmup', 'switch', 'd27', 'catch40', 'pressure'], params: { warmupMin: 3, switchMin: 2, d27Mode: 'play', c40Count: 20, c40Order: 'rand', prLevel: 'mid', prCount: 8 } },
  },
  {
    id: 'pro3', name: 'Profi', tag: 'Matchhärte', color: '#D7262B',
    claim: 'Auf diesem Level entscheidet der Kopf – und die Daten.',
    lessons: [
      { t: 'Setup-Darts', ic: 'stepDown', x: 'Profis denken eine Aufnahme voraus: Mit 3 Darts übrig auf 121? T20 → 61 bleibt (T15 D8). Lerne die Rest-Logik, bis sie automatisch abläuft – Spielwissen und Stellen-Training helfen.' },
      { t: 'Doppel unter Druck', ic: 'pressure', x: 'Trainiere Matchdarts mit EINEM Dart pro Versuch. In echten Spielen hast du selten drei Darts aufs Doppel. Ziel: über 40 % auf deine Top-Doppel.' },
      { t: 'Tempo & Rhythmus', ic: 'clockRun', x: 'Finde dein Tempo und halte es auch, wenn der Gegner trödelt oder rennt. Eigene Routine schlägt fremdes Spiel.' },
      { t: 'Datenbasiert', ic: 'chart', x: 'Leistungstest alle 2–4 Wochen. Bob’s 27 und Catch 40 als feste Benchmarks. Notiere, was sich ändert – Equipment, Stand, Schlaf.' },
      { t: 'Matchplan', ic: 'list', x: 'Vor dem Match: kurz einwerfen (Warm-up), 10 Darts aufs Lieblingsdoppel, eine Runde Checkouts. Dann aufhören – nicht leer trainieren.' },
      { t: 'Erholung', ic: 'leaf', x: 'Mehr ist nicht immer besser. Pausen-Tage und ein freier Tag vor großen Spielen schützen die mentale Frische.' },
    ],
    mental: [
      'Visualisiere vor dem Wurf den Weg des Darts – und das Gefühl, wenn er sitzt.',
      'Prozess statt Ergebnis: Konzentrier dich auf die Ausführung, nicht auf den Spielstand.',
      'Nimm Nervosität an – sie zeigt, dass es dir wichtig ist. Ausatmen ist länger als Einatmen.',
      'Kleiner Reset-Anker: z. B. kurz die Flights richten. Ein Ritual, das dich ins Hier zurückholt.',
    ],
    challenges: [
      { id: 'pT', name: 'Theorie-Prüfung', goal: 'Theorie-Quiz Profi (Setup-Darts!): 8 von 10 richtig.', theory: 'pro3', check: () => theoryBest('pro3') >= 8 },
      { id: 'p1', name: 'Ton-40', goal: 'Wirf eine Aufnahme mit 140 oder mehr.', manual: true },
      { id: 'p2', name: 'Triple-Maschine', goal: '100 Darts auf T20 mit mindestens 30 % Triple.', game: 'hundred', check: () => any('hundredRuns', r => r.target === 'T20' && r.darts >= 100 && r.quote >= 30) },
      { id: 'p3', name: 'Catch 40: 70 Punkte', goal: 'Catch 40 (alle 40) mit 70+ Punkten.', game: 'catch40', check: () => any('catch40Runs', r => r.count === 40 && r.points >= 70) },
      { id: 'p4', name: 'Bob’s 27: 300+', goal: 'Bob’s 27 mit 300 oder mehr Punkten.', game: 'd27', check: () => any('d27Runs', r => r.score >= 300) },
      { id: 'p5', name: '121 über 150', goal: '121 (klassisch) – komm über 150 hinaus.', game: 'l121', check: () => any('l121Runs', r => r.variant === 'classic' && r.highest > 150) },
      { id: 'p6', name: 'Eiskalt', goal: 'Drucktraining „Schwer“ überleben, Clutch-Quote 75 %+.', game: 'pressure', check: () => any('pressureRuns', r => r.level === 'hard' && r.survived && r.quote >= 75) },
      { id: 'p7', name: 'Cricket-Ass', goal: 'Cricket gegen den Computer (Oberliga-Ass, Ø 80+) gewinnen.', game: 'cricket', check: () => any('cricketRuns', r => r.won && r.cpu >= 80) },
      { id: 'p8', name: '501 gegen Semi-Pro', goal: '501 gegen den Computer (Ø 88+) gewinnen.', game: 'x01', check: () => any('x01Runs', r => r.won && r.cpuAvg >= 88) },
      { id: 'p9', name: '15-Darter', goal: 'Ein 501-Leg mit 15 Darts oder weniger.', manual: true },
      { id: 'p10', name: 'Rating 80', goal: 'Leek-Rating von 80 oder mehr.', game: 'ratingtest', check: () => any('ratingRuns', r => r.rating >= 80) },
    ],
    plan: { name: 'Academy · Profi', games: ['warmup', 'hundred', 'catch40', 'pressure', 'cricket'], params: { warmupMin: 3, hdTarget: 'T20', hdDarts: 60, c40Count: 40, c40Order: 'up', prLevel: 'hard', prCount: 12, crVariant: 'standard', crOpp: 'cpu', crCpu: 80 } },
  },
];

const manualPassed = id => L('academy').some(x => x.id === id && x.ok);
export const isPassed = c => (c.manual ? manualPassed(c.id) : !!c.check?.());
export const stageProgress = st => { const n = st.challenges.filter(isPassed).length; return { n, total: st.challenges.length, pct: Math.round((n / st.challenges.length) * 100) }; };

export function academyFlow(app) {
  let lastStage = 'rookie';
  function hub() {
    if (!store.settings.academySince) store.saveSettings({ ...store.settings, academySince: Date.now() });
    const lvl = store.settings.academyLevel;
    const lvlStage = STAGES.find(x => x.id === lvl);
    const place = h('div', { class: `ac-place${lvlStage ? ' set' : ''}` },
      h('span', { class: 'ac-pl-ic', html: ICONS.gauge }),
      h('div', { class: 'ac-pl-txt' },
        h('small', {}, lvlStage ? 'Deine Einstufung' : 'Schritt 1 · Einstufung'),
        h('b', {}, lvlStage ? lvlStage.name : 'Wo stehst du?'),
        h('span', {}, lvlStage ? 'Du kannst jederzeit neu einstufen oder andere Stufen ansehen.' : 'Leistungstest (ca. 10 Min) oder 3 schnelle Fragen – danach weißt du, wo du startest.')),
      h('div', { class: 'ac-pl-btns' },
        h('button', { class: 'btn primary small', onClick: () => app.playGame('ratingtest', placementFromTest) }, 'Leistungstest'),
        h('button', { class: 'btn ghost small', onClick: quickPlacement }, '3 Fragen')));
    const theoryCard = h('div', { class: 'ac-theory' },
      h('div', { class: 'ac-th-head' }, h('span', { class: 'ac-l-ic', html: ICONS.bulb }), h('div', {}, h('b', {}, 'Theorie'), h('small', {}, 'Checkout-Wege, Setup-Darts, Bogeys, Rechnen – jedes Mal neue Fragen'))),
      h('div', { class: 'ac-th-btns' }, STAGES.map(x => h('button', { class: 'ac-th-btn', style: { '--c': x.color }, onClick: () => theory(x.id, hub) }, h('b', {}, x.name), h('small', {}, theoryBest(x.id) ? `Best ${theoryBest(x.id)}/10` : '10 Fragen')))));
    app.show(h('section', { class: 'screen' },
      h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', app.home), h('h2', {}, 'Leek Academy', h('span', { class: 'sub' }, 'Vom ersten Dart bis zur Matchhärte'))),
      h('div', { class: 'scroll ac-hub' },
        h('div', { class: 'ac-hero' },
          h('span', { class: 'ac-hero-ic', html: ICONS.academy }),
          h('div', {}, h('b', {}, 'Lernen. Üben. Aufsteigen.'), h('p', {}, 'Jede Stufe hat Lektionen, Mental-Tipps, Level-Challenges und einen fertigen Trainingsplan. Challenges mit Spiel werden automatisch abgehakt – gezählt wird erst ab deinem Academy-Start.'))),
        place,
        STAGES.map((st, i) => {
          const p = stageProgress(st);
          return h('button', { class: `ac-stage${st.id === lvl ? ' mine' : ''}`, style: { '--c': st.color, '--i': i }, onClick: () => stage(st.id) },
            h('div', { class: 'ac-st-num' }, `0${i + 1}`),
            h('div', { class: 'ac-st-txt' }, h('small', {}, st.tag), h('b', {}, st.name), h('span', {}, st.claim)),
            ring(p.pct, { size: 'sm', center: h('b', {}, `${p.n}/${p.total}`), color: st.color }),
            st.id === lvl ? h('span', { class: 'ac-mine' }, 'Deine Stufe') : null);
        }),
        theoryCard,
        h('button', { class: 'ac-learn', onClick: () => app.learn() }, h('span', { class: 'ac-l-ic', html: ICONS.learn }), h('span', {}, h('b', {}, 'Darts Theorie'), h('small', {}, 'Rechnen, Finish-Wege, Caller, Quiz – auch im Duell')), h('span', { class: 'sg-chev', html: ICONS.back })))),
    { back: app.home });
  }

  function stage(id) {
    lastStage = id;
    const st = STAGES.find(s => s.id === id);
    const p = stageProgress(st);
    let firstOpen = st.challenges.findIndex(c => !isPassed(c));
    const chal = (c, i) => {
      const done = isPassed(c);
      const locked = !done && i > (firstOpen < 0 ? 99 : firstOpen);
      const g = c.game ? gameById(c.game) : null;
      return h('div', { class: `ac-ch${done ? ' done' : ''}${locked ? ' locked' : ''}${i === firstOpen ? ' next' : ''}` },
        h('div', { class: 'ac-lvl' }, done ? h('span', { html: ICONS.check }) : locked ? h('span', { html: ICONS.lock }) : `L${i + 1}`),
        h('div', { class: 'ac-ch-txt' }, h('b', {}, c.name), h('span', {}, c.goal), g ? h('small', {}, `Wird automatisch aus „${g.name}“ erkannt`) : c.theory ? h('small', {}, `Bestes Ergebnis: ${theoryBest(c.theory)}/10`) : null),
        locked || done ? null : h('button', { class: 'btn primary small', onClick: () => (c.theory ? theory(c.theory, () => stage(id)) : c.manual ? runner(st, c) : app.playGame(c.game, () => stage(id))) }, c.theory ? 'Quiz' : c.manual ? 'Versuchen' : 'Spielen'));
    };
    app.show(h('section', { class: 'screen' },
      h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', hub), h('h2', {}, st.name, h('span', { class: 'sub' }, `Leek Academy · ${st.tag}`))),
      h('div', { class: 'scroll ac-stage-scr', style: { '--c': st.color } },
        h('div', { class: 'ac-head' }, ring(p.pct, { size: 'md', color: st.color, label: 'geschafft' }),
          h('div', {}, h('p', { class: 'ac-claim' }, st.claim),
            h('button', { class: 'btn primary', onClick: () => app.startProgram('custom', st.plan.games, st.plan.params, st.plan.name) }, h('span', { html: ICONS.play, class: 'btn-ic' }), 'Trainingsplan starten'),
            h('small', { class: 'muted ac-plan' }, st.plan.games.map(g => gameById(g)?.name).join(' → ')))),
        h('div', { class: 'label ac-sec' }, 'Level-Challenges'),
        h('div', { class: 'ac-chs' }, st.challenges.map(chal)),
        h('div', { class: 'label ac-sec' }, 'Lektionen'),
        h('div', { class: 'ac-lessons' }, st.lessons.map(l => h('details', { class: 'ac-lesson' },
          h('summary', {}, h('span', { class: 'ac-l-ic', html: ICONS[l.ic] || ICONS.bulb }), h('b', {}, l.t)),
          h('p', {}, l.x)))),
        h('div', { class: 'label ac-sec' }, 'Kopfsache'),
        h('div', { class: 'ac-mental' }, st.mental.map((m, i) => h('div', { class: 'ac-m', style: { '--i': i } }, h('span', {}, '“'), m))))),
    { back: hub });
  }

  // ---------- Einstufung ----------
  const stageFor = rating => (rating >= 65 ? 'pro3' : rating >= 35 ? 'pro2' : 'rookie');
  function setLevel(id, why) {
    store.saveSettings({ ...store.settings, academyLevel: id });
    const st = STAGES.find(x => x.id === id);
    const close = () => { back.remove(); stage(id); };
    const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) close(); } },
      h('div', { class: 'modal ac-placed', role: 'dialog', style: { '--c': st.color } },
        h('div', { class: 'ac-placed-kick' }, 'Eingestuft'),
        h('h3', {}, st.name),
        h('p', {}, why),
        h('button', { class: 'btn primary', 'data-key': 'Enter', onClick: close }, `Los geht’s mit „${st.name}“`)));
    document.getElementById('modal-root').append(back);
    sound.play('record');
  }
  function placementFromTest() {
    const r = store.list('ratingRuns').slice(-1)[0];
    if (!r || Date.now() - r.date > 3600000) return hub();
    setLevel(stageFor(r.rating), `Leek-Rating ${r.rating}. ${r.rating >= 65 ? 'Starke Basis – jetzt geht es um Matchhärte.' : r.rating >= 35 ? 'Die Grundlagen sitzen – jetzt Scoring & Finish schärfen.' : 'Wir bauen ein sauberes Fundament.'}`);
  }
  function quickPlacement() {
    const Q = [
      ['Dein Average (3 Darts) ungefähr?', [['unter 35', 0], ['35–50', 1], ['50–65', 2], ['über 65', 3]]],
      ['Wie sicher kennst du Checkout-Wege bis 100?', [['Kaum', 0], ['Ein paar', 1], ['Die meisten', 2], ['Alle, auswendig', 3]]],
      ['Wo spielst du?', [['Nur zu Hause', 0], ['Kneipe / Hobby', 1], ['Liga', 2], ['Höhere Liga / Turniere', 3]]],
    ];
    let i = 0, sum = 0;
    const step = () => {
      if (i >= Q.length) { const id = sum >= 6 ? 'pro3' : sum >= 3 ? 'pro2' : 'rookie'; return setLevel(id, 'Aus deiner Selbsteinschätzung. Genauer wird es mit dem Leistungstest.'); }
      const [q, opts] = Q[i];
      app.show(h('section', { class: 'screen' },
        h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', hub), h('h2', {}, 'Einstufung', h('span', { class: 'sub' }, `Frage ${i + 1} von ${Q.length}`))),
        h('div', { class: 'scroll ac-quiz' },
          h('div', { class: 'ac-q' }, q),
          h('div', { class: 'ac-opts' }, opts.map(([l, v], k) => h('button', { class: 'ac-opt', 'data-key': String(k + 1), onClick: () => { sum += v; i++; step(); } }, h('span', { class: 'ac-opt-n' }, k + 1), l))))),
      { back: hub });
    };
    step();
  }

  // ---------- Theorie-Quiz ----------
  function theory(stageId, after = hub) {
    const st = STAGES.find(x => x.id === stageId);
    const qs = theoryQuestions(stageId, 10);
    let i = 0, score = 0;
    const ask = () => {
      if (i >= qs.length) return result();
      const q = qs[i];
      let answered = false;
      const fb = h('div', { class: 'ac-fb' });
      const next = h('button', { class: 'btn huge primary', 'data-key': 'Enter', hidden: true, onClick: () => { i++; ask(); } }, i + 1 < qs.length ? 'Nächste Frage' : 'Auswertung');
      const opts = q.options.map((o, k) => h('button', { class: 'ac-opt', 'data-key': String(k + 1), onClick: () => {
        if (answered) return; answered = true;
        const ok = o === q.a; if (ok) score++;
        sound.play(ok ? 'hit' : 'miss');
        opts.forEach(b => { b.disabled = true; if (b.dataset.v === q.a) b.classList.add('right'); });
        if (!ok) opts[k].classList.add('wrong');
        fb.className = `ac-fb ${ok ? 'ok' : 'bad'}`;
        fb.replaceChildren(h('b', {}, ok ? 'Richtig!' : `Richtig wäre: ${q.a}`), h('span', {}, q.why || ''));
        next.hidden = false;
      }, 'data-v': o }, h('span', { class: 'ac-opt-n' }, k + 1), o));
      app.show(h('section', { class: 'screen' },
        h('div', { class: 'topbar' }, h('h2', {}, `Theorie · ${st.name}`, h('span', { class: 'sub' }, `Frage ${i + 1} von ${qs.length} · ${score} richtig`)), iconBtn('close', 'Abbrechen', after)),
        h('div', { class: 'scroll ac-quiz' },
          h('div', { class: 'ac-qbar' }, qs.map((_, k) => h('span', { class: k < i ? 'done' : k === i ? 'cur' : '' }))),
          h('div', { class: 'ac-q' }, q.q),
          h('div', { class: 'ac-opts' }, opts), fb),
        h('div', { class: 'controls' }, next)),
      { back: after });
    };
    const result = () => {
      const prev = theoryBest(stageId);
      store.log('academy', { id: `theory-${stageId}`, ok: score >= 8, score, total: qs.length, date: Date.now() });
      if (score >= 8) { confetti(); sound.play('record'); }
      app.show(h('section', { class: 'screen' },
        h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', after), h('h2', {}, `Theorie · ${st.name}`)),
        h('div', { class: 'scroll ac-quiz center' },
          ring(score * 10, { size: 'lg', center: h('b', {}, `${score}/10`), color: st.color }),
          h('div', { class: 'ac-q' }, score >= 8 ? 'Prüfung bestanden!' : score >= 5 ? 'Solide – noch ein Durchgang?' : 'Weiter üben – jedes Mal neue Fragen.'),
          prev ? h('p', { class: 'muted' }, `Bisher bestes Ergebnis: ${prev}/10`) : null),
        h('div', { class: 'controls' }, h('div', { class: 'btn-row' },
          h('button', { class: 'btn ghost', onClick: after }, 'Fertig'),
          h('button', { class: 'btn primary', 'data-key': 'Enter', onClick: () => theory(stageId, after) }, 'Neue Fragen')))),
      { back: after });
    };
    ask();
  }

  // Manuelle Challenge: so oft versuchen, bis es klappt
  function runner(st, c) {
    let tries = 0;
    const count = h('div', { class: 'label' }, 'Versuch 1');
    const pass = () => {
      store.log('academy', { id: c.id, ok: true, tries: tries + 1, date: Date.now() });
      sound.play('record'); confetti();
      toast(`Challenge „${c.name}“ geschafft! 🎯`);
      setTimeout(() => stage(st.id), 900);
    };
    const fail = () => { tries++; sound.play('miss'); count.textContent = `Versuch ${tries + 1}`; };
    app.show(h('section', { class: 'screen' },
      h('div', { class: 'topbar' }, h('h2', {}, c.name, h('span', { class: 'sub' }, `${st.name} · Challenge`)), iconBtn('close', 'Abbrechen', () => stage(st.id))),
      h('div', { class: 'game' },
        h('div', { class: 'stage' }, count, h('div', { class: 'ac-goal' }, c.goal), h('p', { class: 'muted small-text' }, 'Ehrlich bleiben – die Academy glaubt dir. 😉')),
        h('div', { class: 'controls' }, h('div', { class: 'btn-row' },
          h('button', { class: 'btn huge fail', 'data-key': 'Space', onClick: fail }, 'Nicht geschafft'),
          h('button', { class: 'btn huge check', 'data-key': 'Enter', onClick: pass }, 'Geschafft!'))))),
    { back: () => stage(st.id) });
  }

  return { start: hub, stage: id => stage(id || lastStage) };
}
