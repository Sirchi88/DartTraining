// Versus auf einem Gerät: Namen, zufällige Charaktere, Duelle (ATC, 121, Random Checkouts).
import { h, icon, iconBtn, pick, shuffle, confirmDialog, choiceDialog, toggleSwitch, gameTile, segmented, confetti, toast, heartText, fastTap } from '../ui.js';
import { sound } from '../sound.js';
import { store, uid, resume } from '../store.js';
import { createBoard, pathKeys } from '../board.js';
import { atcTargets, ATC_VARIANTS } from '../games/atc.js';
import { create121, VARIANTS_121, buttons121, lifeHearts, sound121, path121 } from '../games/l121.js';
import { checkoutPath, checkablePool, BOGEYS } from '../checkouts.js';
import { showInfo } from '../info.js';
import { mountX01, x01OptionsForm, defaultX01Opts, saveX01Opts, optsLabel } from '../x01.js';
import { recordFromLog, quickStats } from '../x01stats.js';
import { checkBadges } from '../badges.js';
import { gameList, catChips, favBar, lpHint } from '../categories.js';
import { FB_INFO } from '../games/fussball.js';

// Gemüse-Alter-Egos frei nach bekannten Dartprofis
export const CHARACTERS = [
  { name: 'Cool Hand Lauch', emoji: '😎', line: 'Bleibt cool – auch bei 170 Rest.' },
  { name: 'The Lauch-Nuke', emoji: '☢️', line: 'Jung, frech, explosiv.' },
  { name: 'Mighty Mike van Grünwerden', emoji: '🟢', line: 'Grüner wird’s nicht.' },
  { name: 'The Iceberg-Salat', emoji: '🥶', line: 'Kalt wie das Gemüsefach.' },
  { name: 'Snakebite Schnittlauch', emoji: '🐍', line: 'Bunte Frisur, scharfe Doppel.' },
  { name: 'Bully Boy Bärlauch', emoji: '🐻', line: 'Riecht man schon von Weitem.' },
  { name: 'The Bullet-Zwiebel', emoji: '🧅', line: 'Bringt jeden Gegner zum Weinen.' },
  { name: 'Voltage Frühlingszwiebel', emoji: '⚡', line: 'Unter Strom seit dem ersten Dart.' },
  { name: 'The Aspargus', emoji: '🌿', line: 'Lang, dünn, brandgefährlich.' },
  { name: 'The Heat Peperoni', emoji: '🌶️', line: 'Heiß auf die Triple 20.' },
  { name: 'The Ferret Fenchel', emoji: '🦦', line: 'Wendig und unberechenbar.' },
  { name: 'Dream-Maker Dill', emoji: '💭', line: 'Träumt nachts von Neun-Dartern.' },
  { name: 'Queen of the Beet', emoji: '👑', line: 'Regiert das ganze Gemüsebeet.' },
  { name: 'The Power Porree', emoji: '💪', line: '16-facher Lauch-Weltmeister (inoffiziell).' },
  { name: 'The Flying Schalotte', emoji: '🦅', line: 'Fliegt elegant aufs Doppel.' },
  { name: 'Chizzy Chicorée', emoji: '🥬', line: 'Bitter für jeden Gegner.' },
  { name: 'Rocky Rucola', emoji: '🪨', line: 'Hart im Nehmen, scharf im Abgang.' },
  { name: 'The Freeze-Erbse', emoji: '🧊', line: 'Tiefgekühlt am Oche.' },
  { name: 'Jackpot Kohlrabi', emoji: '💰', line: 'Räumt jeden Pott ab.' },
  { name: 'Barney Broccoli', emoji: '🥦', line: 'Die Legende aus dem Gemüsegarten.' },
];

export const archWhen = ts => new Date(ts).toLocaleString('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
export const DUELS = [
  { id: 'x01', glyph: '501', name: 'x01', desc: '301/501/701 – Legs, Sets, Double-In/Out, Ausbullen.', kind: 'x01' },
  ...Object.entries(ATC_VARIANTS).map(([v, V]) => ({ id: `atc${v}`, glyph: v === 'S' ? '@clockRun' : v, name: `ATC ${V.label}`, desc: `Wer ist zuerst durch? ${V.show(1)}–${V.show(20)} + Bull.`, kind: 'atc', v })),
  { id: 'l121classic', glyph: '121', name: '121 Klassisch', desc: 'Höchste Zahl gewinnt.', kind: 'l121', v: 'classic' },
  { id: 'l121leek', glyph: '@lock', name: '121 Leek', desc: 'Mit Einloggen nach 3 Darts.', kind: 'l121', v: 'leek' },
  { id: 'l121grob', glyph: '@pulse', name: '121 GROB Boys', desc: 'Mit Leben sammeln.', kind: 'l121', v: 'grob' },
  { id: 'co', glyph: '@checkTarget', name: 'Random Checkouts', desc: 'Gleiche Zahl – wer zuerst X Checks hat.', kind: 'co' },
  { id: 'fb', glyph: '@ball', name: 'Fußball', desc: 'Bull erobert den Ball, jedes Doppel ist ein Tor.', kind: 'fb' },
];

const DUEL_INFO = {
  x01: { lines: ['Beide starten bei 301, 501 oder 701, abwechselnd je 3 Darts. Legs oder Sets (3 Legs = 1 Set) zum Sieg, Single/Double In und Out frei wählbar.', 'Eingabe per Ziffern (Gesamtsumme), per Feldern (Single/Double/Triple + Zahl) oder direkt auf der Dartscheibe – umschaltbar im Spiel. Mit 🎤 kannst du den Score einsprechen.', 'Ausgemacht? Bei Ziffern-Eingabe einfach „Check“ drücken. Optional wird vor dem ersten Leg ausgebullt.', 'Überworfen oder Rest 1 = Bust (zählt 0). Wer zuerst die eingestellten Legs gewinnt, holt das Match. Bei 180 regnet’s Konfetti!'], steps: [{ hl: ['T20'], cap: '180!', darts: [['T20', true], ['T20', true], ['T20', true]] }, { hl: pathKeys('T20 T19 D12'), cap: '141 = T20 · T19 · D12', darts: [['T20', true], ['T19', true], ['D12', true]] }] },
  atc: { lines: ['Beide spielen Around the Clock – wer zuerst durch ist (inkl. Bull), gewinnt.', 'Pro Aufnahme 3 Darts, jeden Dart mit Treffer/Fehlwurf quittieren. Danach wechselt die App automatisch.'], steps: [{ hl: ['S1'], cap: 'Spieler 1: Feld 1', darts: [['S1', true]] }, { hl: ['S3'], cap: 'Spieler 2: schon bei 3!', darts: [['S3', true]] }] },
  l121: { lines: ['Jeder hat seine eigene 121-Leiter.', 'Abwechselnd versucht jeder seine aktuelle Zahl (max. 9 Darts = 3 Aufnahmen).', 'Nach jedem Versuch: mit 3, 6 oder 9 Darts geschafft – oder nicht. „Fertig“ beendet das Duell, die höchste gecheckte Zahl gewinnt.'], steps: [{ hl: pathKeys('T20 T11 D14'), cap: '121 = T20 · T11 · D14', darts: [['T20', true], ['T11', true], ['D14', true]] }] },
  fb: { lines: ['Wer am Wurf ist, muss mit dem ersten Dart Bull oder Bullseye treffen, um den Ball zu erobern (Anstoß).', 'Mit Ball: auf ein Doppel deiner Wahl werfen – jeder Treffer ist ein Tor.', 'Dann ist der Gegner dran und muss erst sein Bull treffen. Schafft er das nicht, behältst du den Ball und wirfst in deiner nächsten Aufnahme direkt alle 3 Darts aufs Doppel.', 'Wer zuerst die eingestellte Anzahl Tore hat, gewinnt.'], steps: FB_INFO.steps.slice(0, 1).concat([{ hl: ['D20'], cap: 'Ballbesitz: D20 = Tor', darts: [['25', true], ['D20', true], ['D20', true]] }]) },
  co: { lines: ['Pro Runde bekommen beide dieselbe Restzahl.', 'Jeder hat 3 Darts: Check oder Fail.', 'Wer zuerst die eingestellte Anzahl Checks hat, gewinnt (bei Gleichstand geht es weiter).'], steps: [{ hl: pathKeys('T19 D12'), cap: '81 – beide sind dran', darts: [['T19', true], ['D12', true]] }] },
};

export function versusFlow(app) {
  let players = null;
  // Spielstand sichern, damit ein Duell nach dem Schließen der App weitergeht
  const save = (duel, state) => resume.save({ type: 'versus', label: `${duel.name}: ${players[0].name} vs. ${players[1].name}`, duelId: duel.id, players, starter, state });
  let starter = 0;

  // Archiv: ein gespeichertes Duell
  function savedBanner() {
    const r = resume.get('versus');
    if (!r) return null;
    return h('div', { class: 'arch-banner' },
      h('div', { class: 'ab-txt' }, h('small', {}, `Gespeichert · ${archWhen(r.savedAt)}`), h('b', {}, r.label)),
      h('div', { class: 'ab-btns' },
        h('button', { class: 'btn ghost small', onClick: async () => { if (await confirmDialog({ title: 'Spielstand verwerfen?', text: r.label, ok: 'Verwerfen', danger: true })) { resume.clear('versus'); names(); } } }, 'Verwerfen'),
        h('button', { class: 'btn primary small', 'data-snd': 'start', onClick: () => resumeDuel(r) }, 'Fortsetzen')));
  }

  // ---------- Namen ----------
  function names(pre = null) {
  if (pre && typeof pre !== 'object') pre = null;
    const [n1, n2] = store.settings.vsNames;
    const i1 = h('input', { class: 'text-input', placeholder: 'Spieler 1', value: n1, maxlength: 20, autocomplete: 'off' });
    const i2 = h('input', { class: 'text-input', placeholder: 'Spieler 2', value: n2, maxlength: 20, autocomplete: 'off' });
    let withChars = false; // lustige Charaktere nur, wenn man sie bewusst einschaltet
    // Gespeicherte Spieler zum Antippen
    let focus = i1;
    i1.addEventListener('focus', () => { focus = i1; }); i2.addEventListener('focus', () => { focus = i2; });
    const known = store.settings.vsPlayers || [];
    const chips = known.length ? h('div', { class: 'chip-row known-players' }, known.map(n => h('button', { class: 'chip-btn', onClick: () => {
      const target = focus.value.trim() ? (focus === i1 ? i2 : i1) : focus;
      target.value = n; focus = target === i1 ? i2 : i1; paintHero();
    } }, n))) : null;
    const go = () => {
      const a = i1.value.trim() || 'Spieler 1', b = i2.value.trim() || 'Spieler 2';
      const vsPlayers = [a, b, ...(store.settings.vsPlayers || [])].filter((n, k, arr) => n && !/^Spieler \d$/.test(n) && arr.indexOf(n) === k).slice(0, 12);
      store.saveSettings({ ...store.settings, vsNames: [i1.value.trim(), i2.value.trim()], vsCharacters: withChars, vsPlayers });
      const [c1, c2] = shuffle(CHARACTERS);
      players = [{ name: a, ch: withChars ? c1 : null }, { name: b, ch: withChars ? c2 : null }];
      withChars ? reveal() : pre ? startDuel(pre) : choose();
    };
    const ini = n => String(n || '').trim().split(/\s+/).map(w => w[0] || '').join('').slice(0, 2).toUpperCase();
    const av = [h('span', { class: 'vs-av' }), h('span', { class: 'vs-av' })], nm = [h('span', { class: 'vs-nm' }), h('span', { class: 'vs-nm' })];
    const paintHero = () => [i1, i2].forEach((inp, k) => { const v = inp.value.trim(); av[k].textContent = ini(v) || `S${k + 1}`; nm[k].textContent = v || `Spieler ${k + 1}`; });
    const hero = h('div', { class: 'vs-hero' }, h('div', { class: 'vs-side p0' }, av[0], nm[0]), h('div', { class: 'vs-mid' }, 'VS'), h('div', { class: 'vs-side p1' }, av[1], nm[1]));
    [i1, i2].forEach(inp => inp.addEventListener('input', paintHero));
    paintHero();
    const goBtn = h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: go }, withChars ? 'Charaktere auslosen' : pre ? `${pre.name} starten` : 'Weiter zur Spielwahl');
    app.show(h('section', { class: 'screen' },
      h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', app.home), h('h2', {}, 'Versus', h('span', { class: 'sub' }, 'Duell auf einem Gerät'))),
      h('div', { class: 'scroll stack' },
        savedBanner(),
        hero,
        h('div', { class: 'card stack' },
          h('label', { class: 'label' }, 'Spieler 1'), i1,
          h('label', { class: 'label' }, 'Spieler 2'), i2,
          chips ? h('div', { class: 'label', style: { marginTop: '6px' } }, 'Gespeicherte Spieler – antippen') : null, chips),
        h('div', { class: 'card' }, h('div', { class: 'field' },
          h('div', { class: 'f-label' }, 'Lustige Charaktere', h('small', {}, 'Optional: zufälliges Alter Ego für jeden')),
          toggleSwitch(withChars, v => { withChars = v; goBtn.textContent = v ? 'Charaktere auslosen' : 'Weiter zur Spielwahl'; }, 'Mit Charakteren')))),
      h('div', { class: 'controls' }, goBtn)),
    { back: app.home });
  }

  // ---------- Charakter-Reveal ----------
  function reveal() {
    const card = (p, i) => h('div', { class: `char-card p${i}`, style: { animationDelay: `${i * 0.35}s` } },
      h('div', { class: 'char-emoji' }, p.ch.emoji),
      h('div', { class: 'char-player' }, p.name),
      h('div', { class: 'char-name' }, `„${p.ch.name}“`),
      h('div', { class: 'char-line' }, p.ch.line));
    app.show(h('section', { class: 'screen' },
      h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', names), h('h2', {}, 'Die Kontrahenten')),
      h('div', { class: 'stage' },
        card(players[0], 0),
        h('div', { class: 'vs-badge' }, 'VS'),
        card(players[1], 1)),
      h('div', { class: 'controls' },
        h('button', { class: 'btn ghost small', onClick: () => { const [c1, c2] = shuffle(CHARACTERS); players[0].ch = c1; players[1].ch = c2; reveal(); } }, 'Neu auslosen'),
        h('button', { 'data-key': 'Enter', class: 'btn huge primary', onClick: choose }, 'Spiel wählen'))),
    { back: names });
    sound.play('lifeGain');
  }

  // ---------- Spielwahl ----------
  let vsCat = 'all';
  function choose() {
    const items = DUELS.map(d => ({ ...d, desc: d.kind === 'co' ? d.desc.replace('X', store.settings.vsChecks) : d.desc }));
    const cats = [{ id: 'classic', name: 'Klassiker' }, { id: 'atc', name: 'Around the Clock' }, { id: 'l121', name: '121' }];
    const catOf = d => (d.kind === 'x01' || d.kind === 'co' || d.kind === 'fb' ? 'classic' : d.kind);
    const pickDuel = d => startDuel(DUELS.find(x => x.id === d.id) || d);
    const favs = Array.isArray(store.settings.vsFavs) ? store.settings.vsFavs : [];
    const listBox = h('div', {}), chipsBox = h('div', {});
    const paint = () => {
      chipsBox.replaceChildren(catChips(cats, vsCat, c => { vsCat = c; paint(); }));
      listBox.replaceChildren(gameList({ items, cats, catOf, onPick: pickDuel, onInfo: d => showInfo({ name: d.name, info: DUEL_INFO[d.kind] }), filter: vsCat }));
    };
    paint();
    app.show(h('section', { class: 'screen' },
      h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', players[0].ch ? reveal : names), h('h2', {}, 'Duell wählen', h('span', { class: 'sub' }, `${players[0].name} vs. ${players[1].name}`))),
      h('div', { class: 'scroll sg-screen' }, lpHint(), chipsBox,
        favBar({ favs, items, cats, catOf, onPick: pickDuel, onChange: f => { store.saveSettings({ ...store.settings, vsFavs: f }); choose(); } }),
        listBox)),
    { back: players[0].ch ? reveal : names });
  }

  // ---------- Gemeinsamer Rahmen ----------
  function frame(duel, body, { scores, active, under = null, bar = true, banner = true, extra = null }) {
    const exit = async () => {
      const v = await choiceDialog({ title: 'Duell verlassen?', text: 'Unterbrechen: Spielstand bleibt im Archiv. Abbrechen: Duell wird gelöscht.', options: [[null, 'Weiterspielen', 'primary'], ['pause', 'Unterbrechen'], ['quit', 'Abbrechen & löschen', 'fail']] });
      if (!v) return;
      if (v === 'quit') resume.clear('versus');
      choose();
    };
    return {
      el: h('section', { class: 'screen' },
        h('div', { class: 'topbar' },
          h('button', { class: 'icon-btn info-btn', 'aria-label': 'Spielerklärung', html: icon('info').innerHTML, onClick: () => showInfo({ name: duel.name, info: DUEL_INFO[duel.kind] }) }),
          h('h2', {}, duel.name, h('span', { class: 'sub' }, 'Versus')),
          iconBtn('close', 'Duell verlassen', exit)),
        !bar ? null : h('div', { class: 'vs-bar' }, players.map((p, i) =>
          h('div', { class: `vs-chip${i === active ? ' active' : ''}` },
            p.ch ? h('span', { class: 'e' }, p.ch.emoji) : null,
            h('span', { class: 'n' }, h('b', {}, p.name), extra ? extra[i] : p.ch ? h('small', {}, p.ch.name) : null),
            h('span', { class: 's' }, scores[i])))),
        !banner ? null : h('div', { class: 'turn-banner' },
          h('div', { class: 'tb-label' }, 'Am Wurf'),
          h('div', { class: 'tb-name' }, players[active].ch ? `${players[active].ch.emoji} ` : '', players[active].name),
          under),
        body),
      exit,
    };
  }

  function startDuel(duel) {
    if (duel.kind === 'x01') x01Setup(duel);
    else if (duel.kind === 'atc') atcDuel(duel);
    else if (duel.kind === 'l121' && duel.v === 'grob') grobSetup(duel);
    else if (duel.kind === 'l121') duel121(duel);
    else if (duel.kind === 'fb') fbSetup(duel);
    else coDuel(duel);
  }

  function winnerScreen(duel, winner, detail, x01st = null) {
    resume.clear('versus');
    const draw = winner == null;
    store.log('versusMatches', { id: uid(), date: Date.now(), duel: duel.id, players: players.map(p => p.name), winner: draw ? null : players[winner].name, detail });
    sound.play('record');
    setTimeout(checkBadges, 1200);
    starter = 1 - starter;
    app.show(h('section', { class: 'screen' },
      h('div', { class: `stage${x01st ? ' vs-x01-end' : ''}` },
        h('div', { class: `char-emoji big-emoji${draw ? '' : ' win'}` }, draw ? '🤝' : players[winner].ch?.emoji ?? '🏆'),
        h('div', { class: 'label' }, duel.name),
        h('div', { class: 'win-title' }, draw ? 'Unentschieden!' : `${players[winner].name} gewinnt!`),
        draw || !players[winner].ch ? null : h('div', { class: 'char-name' }, `„${players[winner].ch.name}“`),
        h('p', { class: 'hint' }, detail),
        x01st ? x01DuelStats(x01st) : null),
      h('div', { class: 'controls' },
        h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: () => startDuel(duel) }, 'Revanche'),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn ghost', onClick: choose }, 'Anderes Spiel'),
          h('button', { class: 'btn ghost', onClick: app.home }, 'Menü')))),
    { back: choose });
  }

  // x01: Statistik je Spieler (dieses Spiel)
  function x01DuelStats(st) {
    const recs = players.map((_, i) => recordFromLog(st.log?.[i] || [], { durationMs: st.durationMs }));
    const qs = recs.map(quickStats);
    const rows = [['Average', 'avg'], ['First 9', 'f9'], ['Doppelquote', 'dbl'], ['Höchste Aufnahme', 'hi'], ['Höchster Checkout', 'hiCo'], ['100+', 'tons'], ['Darts', 'darts']];
    return h('div', { class: 'xs-table vs', style: { '--cols': players.length } },
      h('div', { class: 'xs-tr xs-th' }, h('span', {}, ''), players.map(p => h('span', {}, p.name))),
      rows.map(([l, k]) => h('div', { class: 'xs-tr' }, h('span', { class: 'xs-l' }, l), qs.map(q => h('span', {}, q[k])))));
  }

  // ---------- ATC-Rennen ----------
  function atcDuel(duel, restore = null) {
    const targets = atcTargets(duel.v);
    let st = restore?.st || { idx: [0, 0], misses: [0, 0], cur: starter, dart: 0 };
    const hist = [];
    const board = createBoard();
    const render = () => {
      const p = st.cur;
      const t = targets[st.idx[p]];
      board.highlight([t.key], 'blink');
      const f = frame(duel, h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, `Dart ${st.dart + 1} von 3`),
          h('div', { class: 'big medium' }, t.label),
          h('div', { class: 'board-wrap small' }, board.el)),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: () => dart(false) }, 'Fehlwurf'),
            h('button', { 'data-key': 'Enter', class: 'btn huge check', 'data-snd': 'none', onClick: () => dart(true) }, 'Treffer')),
          h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !hist.length, onClick: undo }, icon('undo'), 'Undo'))),
      { scores: st.idx.map(i => `${i}/${targets.length}`), active: p });
      save(duel, { st });
      app.show(f.el, { back: f.exit });
      app.setKey(e => { if (e.key === 'Enter') { e.preventDefault(); dart(true); } else if (e.key === ' ') { e.preventDefault(); dart(false); } else if (e.key === 'Backspace') { e.preventDefault(); undo(); } });
    };
    const dart = ok => {
      hist.push(JSON.stringify(st));
      const p = st.cur;
      if (ok) { st.idx[p]++; sound.play('hit'); } else { st.misses[p]++; sound.play('miss'); }
      if (st.idx[p] >= targets.length) return winnerScreen(duel, p, `${st.misses[p]} Fehlwürfe – ${players[1 - p].name} war bei Feld ${st.idx[1 - p] + 1}.`);
      st.dart++;
      if (st.dart >= 3) { st.dart = 0; st.cur = 1 - p; }
      render();
    };
    const undo = () => { const s = hist.pop(); if (s) { st = JSON.parse(s); render(); } };
    render();
  }

  // ---------- Fußball: Bull erobert den Ball, Doppel = Tor ----------
  function fbSetup(duel) {
    let goal = store.settings.fbVsGoals ?? 5;
    app.show(h('section', { class: 'screen' },
      h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', choose), h('h2', {}, duel.name, h('span', { class: 'sub' }, `${players[0].name} vs. ${players[1].name}`))),
      h('div', { class: 'scroll stack', style: { paddingTop: '8px' } },
        h('div', { class: 'card' }, h('div', { class: 'field col' },
          h('div', { class: 'f-label' }, 'Spiel bis', h('small', {}, 'Tore')),
          segmented([3, 5, 10, 15].map(n => [n, String(n)]), goal, v => { goal = v; store.saveSettings({ ...store.settings, fbVsGoals: v }); }))),
        h('div', { class: 'card' }, DUEL_INFO.fb.lines.map(l => h('p', { class: 'muted small-text', style: { margin: '0 0 6px' } }, l)))),
      h('div', { class: 'controls' }, h('button', { class: 'btn huge primary', 'data-key': 'Enter', 'data-snd': 'start', onClick: () => fbDuel(duel, null, goal) }, 'Anpfiff'))),
    { back: choose });
  }
  function fbDuel(duel, restore = null, goalArg = null) {
    let st = restore?.st || { goals: [0, 0], poss: null, cur: starter, dart: 0, goal: goalArg || 5, kicks: [0, 0], kickHits: [0, 0], dbl: [0, 0], dblHits: [0, 0], msg: '' };
    const hist = [];
    const board = createBoard();
    const render = () => {
      const p = st.cur;
      const kick = st.poss !== p && st.dart === 0;
      board.highlight(kick ? ['BULL'] : Array.from({ length: 20 }, (_, k) => `D${k + 1}`).concat('BULL'), kick ? 'blink' : 'steady');
      const f = frame(duel, h('div', { class: 'game fb-game' },
        h('div', { class: 'stage' },
          h('div', { class: 'fb-target' }, h('small', {}, `Dart ${st.dart + 1} von 3 · ${st.poss == null ? 'Ball frei' : `Ball bei ${players[st.poss].name}`}`),
            h('b', {}, kick ? 'Anstoß: Bull' : 'Doppel deiner Wahl'), h('span', {}, kick ? 'Triffst du nicht, ist die Aufnahme vorbei.' : 'Jeder Doppel-Treffer = 1 Tor')),
          h('div', { class: 'board-wrap small' }, board.el),
          h('div', { class: 'fb-last' }, st.msg || '\u00a0')),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: () => dart(false) }, 'Daneben'),
            h('button', { 'data-key': 'Enter', class: 'btn huge check stacked', 'data-snd': 'none', onClick: () => dart(true) }, kick ? 'Bull getroffen' : 'Tor!', h('small', { class: 'btn-sub' }, kick ? 'Ball erobert' : 'Doppel getroffen'))),
          h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !hist.length, onClick: undo }, icon('undo'), 'Undo'))),
      { scores: st.goals.map((g, i) => `${g}${st.poss === i ? ' ⚽' : ''}`), active: p });
      save(duel, { st });
      app.show(f.el, { back: f.exit });
      app.setKey(e => { if (e.key === 'Enter') { e.preventDefault(); dart(true); } else if (e.key === ' ') { e.preventDefault(); dart(false); } else if (e.key === 'Backspace') { e.preventDefault(); undo(); } });
    };
    const endTurn = () => { st.dart = 0; st.cur = 1 - st.cur; };
    const dart = ok => {
      hist.push(JSON.stringify(st));
      const p = st.cur;
      const kick = st.poss !== p && st.dart === 0;
      if (kick) {
        st.kicks[p]++;
        if (ok) { st.kickHits[p]++; st.poss = p; st.dart = 1; st.msg = `${players[p].name} erobert den Ball!`; sound.play('hit'); }
        else { st.msg = st.poss == null ? `${players[p].name} verfehlt den Anstoß.` : `Anstoß verfehlt – ${players[st.poss].name} behält den Ball.`; sound.play('miss'); endTurn(); }
      } else {
        st.dbl[p]++;
        if (ok) {
          st.dblHits[p]++; st.goals[p]++; st.msg = `Tor für ${players[p].name}!`; sound.play('lifeGain');
          if (st.goals[p] >= st.goal) return winnerScreen(duel, p, `${st.goals[p]}:${st.goals[1 - p]} · Anstoß ${st.kickHits[p]}/${st.kicks[p]} · Doppel ${st.dblHits[p]}/${st.dbl[p]}`);
        } else { st.msg = 'Daneben.'; sound.play('miss'); }
        st.dart++;
        if (st.dart >= 3) endTurn();
      }
      render();
    };
    const undo = () => { const s = hist.pop(); if (s) { st = JSON.parse(s); render(); } };
    render();
  }

  // ---------- GROB Boys: 9 oder 12 Darts ----------
  function grobSetup(duel) {
    let max = store.settings.l121GrobDarts ?? 9;
    const hint = h('small', {});
    const paintHint = () => { hint.textContent = max === 12 ? '3 Darts +3 · 6 Darts +2 · 9 Darts +1 Leben · 12 Darts nur weiter' : '3 Darts +2 · 6 Darts +1 Leben · 9 Darts nur weiter'; };
    paintHint();
    app.show(h('section', { class: 'screen' },
      h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', choose), h('h2', {}, duel.name, h('span', { class: 'sub' }, `${players[0].name} vs. ${players[1].name}`))),
      h('div', { class: 'scroll stack', style: { paddingTop: '8px' } },
        h('div', { class: 'card' }, h('div', { class: 'field col' },
          h('div', { class: 'f-label' }, 'Darts pro Zahl', hint),
          segmented([[9, '9 Darts'], [12, '12 Darts']], max, v => { max = v; paintHint(); store.saveSettings({ ...store.settings, l121GrobDarts: v }); })))),
      h('div', { class: 'controls' }, h('button', { class: 'btn huge primary', 'data-key': 'Enter', 'data-snd': 'start', onClick: () => duel121(duel) }, 'Duell starten'))),
    { back: choose });
  }

  // ---------- 121-Duell ----------
  function duel121(duel, restore = null) {
    const grobMax = restore?.grobMax ?? store.settings.l121GrobDarts ?? 9;
    const games = [create121(duel.v, { maxDarts: grobMax }), create121(duel.v, { maxDarts: grobMax })];
    let cur = restore ? restore.cur : starter, msg = '';
    if (restore) restore.games.forEach((g, i) => Object.assign(games[i].st, g, { history: [] }));
    const hist = [];
    const render = () => {
      const g = games[cur].st;
      const extra = games.map(x => duel.v === 'grob' ? h('small', { class: 'chip-lives' }, lifeHearts(x.st.lives), ` ${x.st.lives}`)
        : duel.v === 'leek' ? h('small', {}, `🔒 ${x.st.base}`) : h('small', {}, `bei ${x.st.n}`));
      const f = frame(duel, h('div', { class: 'game fit-screen' },
        h('div', { class: 'stage s121 vs121' },
          h('div', { class: 'big n121' }, g.n),
          h('div', { class: 'path' }, path121(g.n)),
          h('div', { class: `flash ${msg ? '' : 'empty'}` }, msg ? heartText(msg) : '\u00a0')),
        h('div', { class: 'controls' },
          buttons121(duel.v, attempt, grobMax),
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !hist.length, onClick: undo }, icon('undo'), 'Undo'),
            h('button', { class: 'btn ghost small', onClick: end }, 'Fertig')))),
      { scores: games.map(x => x.st.highest || '–'), active: cur, banner: false, extra });
      save(duel, { grobMax, games: games.map(g => ({ ...g.st, history: [] })), cur });
      app.show(f.el, { back: f.exit });
      app.setKey(e => { const map = { 1: 3, 2: 6, 3: 9, 0: 0, ' ': 0 }; if (e.key in map) { e.preventDefault(); attempt(map[e.key]); } else if (e.key === 'Backspace') { e.preventDefault(); undo(); } });
    };
    const attempt = darts => {
      hist.push(cur);
      const ev = games[cur].attempt(darts);
      sound121(ev);
      const n = players[cur].name;
      msg = ev.locked ? `🔒 ${n} loggt ${ev.locked} ein` : ev.lives ? `+${ev.lives} ♥ für ${n}` : ev.lifeLost ? `${n}: −1 ♥` : ev.fallback ? `${n} fällt zurück auf ${ev.fallback}` : `${n} checkt!`;
      cur = 1 - cur;
      render();
    };
    const undo = () => { const c = hist.pop(); if (c == null) return; games[c].undo(); cur = c; msg = ''; render(); };
    const end = () => {
      const [a, b] = games.map(g => g.st.highest);
      winnerScreen(duel, a === b ? null : a > b ? 0 : 1, `Höchste Zahl: ${players[0].name} ${a || '–'} · ${players[1].name} ${b || '–'}`);
    };
    render();
  }

  // ---------- Checkout-Duell ----------
  function coDuel(duel, restore = null) {
    const goal = store.settings.vsChecks;
    const pool = checkablePool(store.settings.coMin, store.settings.coMax);
    let showPath = restore ? restore.showPath : store.settings.coShowPath;
    let st = restore?.st || { n: pick(pool), cur: starter, turn: 0, checks: [0, 0], att: [0, 0] };
    const hist = [];
    const render = () => {
      const pathToggle = toggleSwitch(showPath, v => { showPath = v; render(); }, 'Checkout-Weg');
      const f = frame(duel, h('div', { class: 'game' },
        h('div', { class: 'stage' },
          h('div', { class: 'label' }, 'Rest · 3 Darts'),
          h('div', { class: 'big' }, st.n),
          h('div', { class: `path${showPath ? '' : ' off'}` }, checkoutPath(st.n)),
          h('div', { class: 'attempt-counter' }, `Erster zu ${goal} Checks · Versuche ${st.att[0]} : ${st.att[1]}`)),
        h('div', { class: 'controls' },
          h('div', { class: 'btn-row' },
            h('button', { 'data-key': 'Space', class: 'btn huge fail', 'data-snd': 'none', onClick: () => enter(false) }, 'Fail'),
            h('button', { 'data-key': 'Enter', class: 'btn huge check', 'data-snd': 'none', onClick: () => enter(true) }, 'Check')),
          h('div', { class: 'btn-row', style: { gridTemplateColumns: 'auto 1fr' } },
            h('label', { class: 'btn ghost small', style: { gap: '10px', fontSize: '1rem' } }, 'Weg', pathToggle),
            h('button', { 'data-key': 'Backspace', class: 'btn ghost undo-btn small', disabled: !hist.length, onClick: undo }, icon('undo'), 'Undo')))),
      { scores: st.checks, active: st.cur });
      save(duel, { st, showPath });
      app.show(f.el, { back: f.exit });
      app.setKey(e => { if (e.key === 'Enter') { e.preventDefault(); enter(true); } else if (e.key === ' ') { e.preventDefault(); enter(false); } else if (e.key === 'Backspace') { e.preventDefault(); undo(); } });
    };
    const enter = ok => {
      hist.push(JSON.stringify(st));
      const p = st.cur;
      st.att[p]++; if (ok) st.checks[p]++;
      sound.play(ok ? 'hit' : 'miss');
      st.turn++;
      if (st.turn >= 2) {
        // Runde komplett → Sieg prüfen
        const [a, b] = st.checks;
        if ((a >= goal || b >= goal) && a !== b) return winnerScreen(duel, a > b ? 0 : 1, `${players[0].name} ${a} : ${b} ${players[1].name} Checks`);
        st.turn = 0; let n; do { n = pick(pool); } while (n === st.n && pool.length > 1); st.n = n;
      }
      st.cur = 1 - p;
      render();
    };
    const undo = () => { const s = hist.pop(); if (s) { st = JSON.parse(s); render(); } };
    render();
  }


  // ---------- 501 ----------
  // ---------- x01 ----------
  let x01Opts = null;
  function x01Setup(duel) {
    x01Opts = defaultX01Opts();
    app.show(h('section', { class: 'screen' },
      h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', choose), h('h2', {}, duel.name, h('span', { class: 'sub' }, `${players[0].name} vs. ${players[1].name}`))),
      h('div', { class: 'scroll stack', style: { paddingTop: '8px' } }, x01OptionsForm(x01Opts, { funPlayers: players })),
      h('div', { class: 'controls' }, h('button', { 'data-key': 'Enter', class: 'btn huge primary', 'data-snd': 'start', onClick: () => { saveX01Opts(x01Opts); x01Duel(duel); } }, 'Game on!'))),
    { back: choose });
  }

  function x01Duel(duel, restore = null) {
    const opts = restore?.opts || x01Opts || defaultX01Opts();
    const root = h('div', { class: 'game' });
    let stopVoice = () => {};
    const exit = async () => {
      const v = await choiceDialog({ title: 'Duell verlassen?', text: 'Unterbrechen: Spielstand bleibt im Archiv. Abbrechen: Duell wird gelöscht.', options: [[null, 'Weiterspielen', 'primary'], ['pause', 'Unterbrechen'], ['quit', 'Abbrechen & löschen', 'fail']] });
      if (!v) return;
      if (v === 'quit') resume.clear('versus');
      stopVoice(); choose();
    };
    app.show(h('section', { class: 'screen' },
      h('div', { class: 'topbar slim' },
        h('button', { class: 'icon-btn info-btn', 'aria-label': 'Spielerklärung', html: icon('info').innerHTML, onClick: () => showInfo({ name: duel.name, info: DUEL_INFO[duel.kind] }) }),
        h('h2', {}, 'x01', h('span', { class: 'sub' }, optsLabel(opts))),
        iconBtn('close', 'Duell verlassen', exit)),
      root), { back: exit });
    const pl = players.map(p => ({ ...p }));
    mountX01(root, {
      players: pl, opts, restore: restore?.st || null,
      setKey: app.setKey,
      onExitVoice: fn => { stopVoice = fn; },
      onSave: stt => (stt ? save(duel, { st: stt, opts }) : null),
      onDone: (w, detail, st) => winnerScreen(duel, w, detail, st),
    });
  }

  // Gespeichertes Duell fortsetzen
  function resumeDuel(r) {
    players = r.players; starter = r.starter;
    const duel = DUELS.find(d => d.id === r.duelId);
    if (!duel) { resume.clear('versus'); return app.home(); }
    if (duel.kind === 'x01') x01Duel(duel, r.state);
    else if (duel.kind === 'atc') atcDuel(duel, r.state);
    else if (duel.kind === 'l121') duel121(duel, r.state);
    else if (duel.kind === 'fb') fbDuel(duel, r.state);
    else coDuel(duel, r.state);
  }

  // Schnellstart: direkt ein bestimmtes Duell – nur noch Namen bestätigen
  const quick = id => { const d = DUELS.find(x => x.id === id); names(d || null); };
  return { start: names, resume: resumeDuel, quick };
}
