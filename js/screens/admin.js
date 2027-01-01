// Admin-Bereich: rendert die Einstellungen aus dem Schema + TheLeek-Reihenfolge + Daten.
import { setBoardStyle, boardStyle, createBoard, setRingStyle, ringStyle } from '../board.js';
import { toggleFullscreen } from '../fullscreen.js';
import { h, iconBtn, segmented, stepper, toggleSwitch, confirmDialog, toast, download, fmtDate, orderEditor, numpadDialog, ICONS, swipeRow } from '../ui.js';
import { sound } from '../sound.js';
import { getAvatar, setAvatar, readAvatar } from '../avatar.js';
import { store } from '../store.js';
import { SETTINGS_SCHEMA, defaultSettings, DEFAULT_SHORTCUTS } from '../settings.js';
import { caller, englishVoices, CLIP_LIST, clipStore, forgetClip } from '../caller.js';
import { gameById, GAME_IDS } from '../games/registry.js';
import { loadQuiz, defaultQuiz } from '../learn/quizdata.js';
import { profiles } from '../profile.js';

// Reiter der Einstellungen (nach Wichtigkeit)
const ADMIN_TABS = [
  ['basic', 'Allgemein'],
  ['caller', 'x01 & Caller'],
  ['prog', 'Programme'],
  ['games', 'Spiele'],
  ['data', 'Daten'],
];
const TAB_OF_SECTION = sec => (sec === 'Allgemein' ? 'basic' : sec === 'x01' ? 'caller' : 'games');
let adminTab = 'basic';

export function renderAdmin({ onBack, embedded = false }) {
  const body = h('div', { class: 'scroll adm-body' });
  const tabs = h('div', { class: 'adm-tabs', role: 'tablist' });
  const update = patch => { store.saveSettings({ ...store.settings, ...patch }); };

  function render() {
    const s = store.settings;
    tabs.replaceChildren(...ADMIN_TABS.map(([k, l]) => h('button', { class: adminTab === k ? 'on' : '', role: 'tab', onClick: () => { adminTab = k; render(); body.scrollTop = 0; } }, l)));
    body.replaceChildren();
    const sections = new Map();
    for (const f of SETTINGS_SCHEMA) {
      if (f.custom || f.hidden || f.key === 'boardStyle' || f.key === 'theme' || TAB_OF_SECTION(f.section) !== adminTab) continue;
      if (!sections.has(f.section)) sections.set(f.section, []);
      sections.get(f.section).push(f);
    }
    const schemaCards = () => [...sections].map(([title, fields]) => h('div', { class: 'card' }, h('h3', {}, title === 'Allgemein' ? 'Bedienung' : title), fields.map(f => fieldRow(f, s[f.key]))));
    if (adminTab === 'basic') body.append(designCard(), ...schemaCards(), installCard(render));
    if (adminTab === 'caller') body.append(callerCard(), x01Card(), shortcutsCard(), recordCard());
    if (adminTab === 'prog') body.append(leekOrderCard(), categoriesCard());
    if (adminTab === 'games') body.append(h('p', { class: 'muted small-text adm-note' }, 'Die meisten Spiel-Optionen wählst du direkt vor dem Spiel. Hier stehen nur die festen Grenzen und Standards.'), ...schemaCards());
    if (adminTab === 'data') body.append(dataCard(), quizCard(),
      h('div', { class: 'card' }, h('h3', {}, 'Zurücksetzen'),
        h('button', { class: 'btn ghost small', style: { width: '100%' }, onClick: async () => {
          if (await confirmDialog({ title: 'Einstellungen zurücksetzen?', text: 'Alle Einstellungen werden auf die Standardwerte gesetzt. Die Statistik bleibt erhalten.', ok: 'Zurücksetzen', danger: true })) {
            store.saveSettings({ ...defaultSettings(GAME_IDS), playerCard: store.settings.playerCard, migr5: true, migr6: true, migr7: true }); sound.setEnabled(store.settings.sound); applyTheme(store.settings.theme); setBoardStyle(store.settings.boardStyle); render(); toast('Standardwerte wiederhergestellt');
          }
        } }, 'Einstellungen auf Standard')),
      h('p', { class: 'muted small-text', style: { textAlign: 'center' } }, 'Alle Daten bleiben lokal auf diesem Gerät.'),
      h('a', { class: 'donate', href: 'https://www.paypal.me/sirchdani', target: '_blank', rel: 'noopener' }, '♥ Spende – danke für deine Unterstützung'));
  }

  // ---- Caller: eine Auswahl für alles (Eigene Stimme ganz oben) ----
  function callerCard() {
    const s = store.settings;
    const sel = h('select', { class: 'text-input small', 'aria-label': 'Stimme' });
    const cur = () => (store.settings.caller === 'leek' ? 'leek' : store.settings.caller === 'own' ? 'own' : store.settings.caller === 'off' ? 'off' : `v:${store.settings.callerVoice || ''}`);
    const fill = () => {
      const vs = englishVoices();
      sel.replaceChildren(
        h('option', { value: 'leek' }, '🔥 Leek-Stimme (rau, wie im TV)'),
        h('option', { value: 'own' }, '🎙 Eigene Stimme'),
        h('option', { value: 'v:' }, vs.length ? 'Gerätestimme · automatisch' : 'Gerätestimme (keine englische gefunden)'),
        ...vs.map(v => h('option', { value: `v:${v.voiceURI}` }, `Gerät · ${v.name} (${v.lang})`)),
        h('option', { value: 'off' }, 'Aus – kein Caller'));
      sel.value = cur();
      if (sel.value !== cur()) sel.value = 'v:';
    };
    fill();
    if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = fill;
    sel.addEventListener('change', () => {
      const v = sel.value;
      if (v === 'leek') update({ caller: 'leek' });
      else if (v === 'own') update({ caller: 'own' });
      else if (v === 'off') update({ caller: 'off' });
      else update({ caller: 'voice', callerVoice: v.slice(2) });
      hint.textContent = hintTxt();
    });
    const hintTxt = () => (store.settings.caller === 'leek' ? 'Fertige Caller-Stimme: alle Scores 0–180, Game on, Game shot, Bust – auch offline.' : store.settings.caller === 'own' ? 'Spricht nur, was du eingesprochen hast – fehlende Zahlen bleiben stumm. Aufnehmen: weiter unten.' : store.settings.caller === 'off' ? 'Keine Ansagen.' : 'Englische Ansage mit der Stimme des Geräts.');
    const hint = h('small', {}, hintTxt());
    return h('div', { class: 'card' }, h('h3', {}, 'Caller-Stimme'),
      h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Stimme', hint),
        h('div', { class: 'cat-row' }, sel, h('button', { class: 'btn ghost small', onClick: () => caller.test() }, '▶ Test'))),
      h('p', { class: 'muted small-text' }, 'Ansagen: „Game on!“ zum Start, Scores, „Game shot!“ beim Leg und „Game shot, and the match!“ am Ende.'));
  }
  function x01Card() {
    const s = store.settings;
    const fields = SETTINGS_SCHEMA.filter(f => f.section === 'x01' && f.key !== 'caller');
    return h('div', { class: 'card' }, h('h3', {}, 'x01'), fields.map(f => fieldRow(f, s[f.key])));
  }
  // ---- Schnelltasten: 6 Felder, Wert per Ziffernblock ----
  function shortcutsCard() {
    const grid = h('div', { class: 'sc-grid' });
    const paint = () => {
      const list = store.settings.x01Shortcuts;
      grid.replaceChildren(...Array.from({ length: 6 }, (_, i) => {
        const v = list[i];
        return h('button', { class: `sc-slot${v == null ? ' empty' : ''}`, onClick: async () => {
          const r = await numpadDialog({ title: `Schnelltaste ${i + 1}`, sub: 'Score 0–180', value: v ?? '', max: 180 });
          if (r === null) return;
          const next = [...store.settings.x01Shortcuts];
          if (r === '') next.splice(i, 1); else if (i < next.length) next[i] = r; else next.push(r);
          update({ x01Shortcuts: next.length ? next : [...DEFAULT_SHORTCUTS] }); paint();
        } }, v == null ? '+' : String(v));
      }));
    };
    paint();
    return h('div', { class: 'card' }, h('h3', {}, 'Schnelltasten'),
      h('p', { class: 'muted small-text' }, 'Bis zu 6 feste Scores im x01-Eingabefeld. Feld antippen und Zahl eintippen.'),
      grid,
      h('button', { class: 'btn ghost small', style: { width: '100%', marginTop: '10px' }, onClick: () => { update({ x01Shortcuts: [...DEFAULT_SHORTCUTS] }); paint(); } }, 'Standard: 41 · 45 · 58 · 59 · 60 · 100'));
  }

  function fieldRow(f, value) {
    let control;
    const onChange = v => {
      update({ [f.key]: v });
      if (f.key === 'sound') { sound.setEnabled(v); if (v) sound.play('hit'); }
      if (f.key === 'theme') applyTheme(v);
      if (f.key === 'boardStyle') setBoardStyle(v);
      // z. B. Range-Grenzen getauscht → neu zeichnen
      if (store.settings[f.key] !== v) render();
    };
    if (f.type === 'choice') control = segmented(f.options, value, onChange);
    else if (f.type === 'number') control = stepper(value, f, onChange);
    else if (f.type === 'toggle') control = toggleSwitch(value, onChange, f.label);
    return h('div', { class: 'field' }, h('div', { class: 'f-label' }, f.label, f.hint ? h('small', {}, f.hint) : null), control);
  }

  function recordCard() {
    const list = h('div', { class: 'rec-list' });
    const have = new Set();
    let rec = null, recKey = null, stream = null, countKey = null, countN = 0, busy = false;
    const paint = () => list.replaceChildren(...CLIP_LIST.map(([k, text]) => h('div', { class: `rec-row${have.has(k) ? ' has' : ''}${recKey === k ? ' rec' : ''}${countKey === k ? ' cnt' : ''}` },
      h('span', { class: 'rec-txt' }, text),
      h('button', { class: 'btn ghost small', disabled: !have.has(k), 'aria-label': 'Abspielen', onClick: async () => { const b = await clipStore.get(k); if (b) new Audio(URL.createObjectURL(b)).play(); } }, '▶'),
      h('button', { class: `btn small rec-btn ${recKey === k ? 'fail' : countKey === k ? 'primary' : 'ghost'}`, 'data-snd': 'none', onClick: () => toggleRec(k) },
        recKey === k ? '■ Stopp' : countKey === k ? h('b', { class: 'rec-cd' }, String(countN)) : '● Aufnehmen'))));
    const wait = ms => new Promise(r => setTimeout(r, ms));
    async function toggleRec(k) {
      if (recKey) { rec?.stop(); return; }
      if (busy) return;
      busy = true;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { busy = false; toast('Mikrofon nicht erlaubt'); return; }
      // kurzer Countdown: 2 · 1 · Bing → dann sofort sprechen
      countKey = k;
      for (const n of [2, 1]) { countN = n; paint(); sound.force('count'); await wait(650); }
      countKey = null; sound.force('bing'); await wait(130);
      const chunks = [];
      rec = new MediaRecorder(stream); recKey = k; busy = false; paint();
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        await clipStore.put(k, blob); forgetClip(k); have.add(k); recKey = null; rec = null; paint(); toast(`„${CLIP_LIST.find(c => c[0] === k)[1]}“ gespeichert`);
      };
      rec.start();
      setTimeout(() => { if (recKey === k) rec?.stop(); }, 4000);
    }
    // Export: alle Aufnahmen in eine Datei (z. B. am Handy einsprechen, am PC importieren)
    const toB64 = blob => new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(blob); });
    async function exportClips() {
      const keys = await clipStore.keys().catch(() => []);
      if (!keys.length) return toast('Noch keine Aufnahmen vorhanden');
      const clips = {};
      for (const k of keys) { const b = await clipStore.get(k); if (b) clips[k] = await toB64(b); }
      const json = JSON.stringify({ app: 'leek-darttraining', kind: 'caller-voice', v: 1, date: Date.now(), clips });
      const name = `darttraining-stimme-${new Date().toISOString().slice(0, 10)}.json`;
      const file = new File([json], name, { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] }) && matchMedia('(hover: none)').matches) {
        try { await navigator.share({ files: [file], title: 'Darttraining – eigene Stimme' }); return; } catch (e) { if (e?.name === 'AbortError') return; }
      }
      download(name, json, 'application/json');
      toast(`${keys.length} Aufnahmen exportiert`);
    }
    async function importClips(file) {
      try {
        const data = JSON.parse(await file.text());
        if (data?.kind !== 'caller-voice' || !data.clips) throw new Error();
        const valid = new Set(CLIP_LIST.map(c => c[0]));
        let n = 0;
        for (const [k, url] of Object.entries(data.clips)) {
          if (!valid.has(k) || typeof url !== 'string' || !url.startsWith('data:audio')) continue;
          const blob = await (await fetch(url)).blob();
          await clipStore.put(k, blob); forgetClip(k); have.add(k); n++;
        }
        paint(); toast(`${n} Aufnahmen importiert ✓`);
      } catch { toast('Datei nicht erkannt – bitte eine exportierte Stimm-Datei wählen'); }
    }
    const fileIn = h('input', { type: 'file', accept: '.json,application/json', hidden: true });
    fileIn.addEventListener('change', () => { if (fileIn.files[0]) importClips(fileIn.files[0]); fileIn.value = ''; });
    clipStore.keys().then(ks => { ks.forEach(k => have.add(k)); paint(); }).catch(paint);
    paint();
    const ok = !!(window.MediaRecorder && navigator.mediaDevices);
    return h('details', { class: 'card fold' },
      h('summary', {}, h('span', {}, 'Eigene Stimme einsprechen'), h('span', { class: 'muted small-text' }, `${CLIP_LIST.length} Bausteine`)),
      h('p', { class: 'muted small-text' }, 'Sprich die Bausteine auf Englisch ein – der Caller setzt die Scores daraus zusammen (z. B. „one hundred“ + „and“ + „forty“). Fehlt ein Baustein, bleibt diese Ansage stumm. Oben bei Stimme „Eigene Stimme“ wählen.'),
      h('p', { class: 'muted small-text' }, 'Nach „Aufnehmen“ zählt die App kurz 2 · 1 – beim Bing direkt sprechen.'),
      h('div', { class: 'rec-io' },
        h('button', { class: 'btn ghost small', onClick: exportClips }, '⤓ Aufnahmen exportieren'),
        h('button', { class: 'btn ghost small', onClick: () => fileIn.click() }, '⤒ Aufnahmen importieren'), fileIn),
      h('p', { class: 'muted small-text' }, 'Export speichert alle Aufnahmen in einer Datei. Die kannst du z. B. am PC hier wieder importieren.'),
      ok ? list : h('p', { class: 'muted' }, 'Aufnehmen wird von diesem Browser nicht unterstützt.'));
  }

  // ---- Designs (aufklappbar) ----
  function designCard() {
    const cur = store.settings.theme;
    const DESIGNS = [
      ['pro', 'Pro (Standard)', 'Kennzahlen, Kacheln, Tab-Leiste unten', 'icons/porro-icon.svg'],
      ['leek', 'TheLeek', 'Klassische Kacheln, Lauch-Maskottchen', 'icons/mascot.webp'],
      ['diagonal', 'TheLeek Diagonal', 'Startseite mit schrägen Feldern', 'icons/thrower.webp'],
      ['clean', 'Clean List', 'Ruhige Liste – minimalistisch', 'icons/porro-icon.svg'],
      ['today', 'Heute-Karte', 'Tagesfokus mit Start-Button', 'icons/porro-icon.svg'],
      ['dash', 'Dashboard', 'Kennzahlen + Tab-Leiste unten', 'icons/porro-icon.svg'],
      ['tsv', 'TSV', 'TSV 1913 Ettringen – Blau/Rot/Grün', 'icons/tsv.webp'],
    ];
    const BOARDS = [['real', 'Turnier-Original', 'Sisal, helle Felder'], ['noir', 'Dunkel (Noir)', 'Schwarz-grau, rote & grüne Ringe'], ['classic', 'Klassisch', 'Flach, ohne Aufdruck']];
    const bs = store.settings.boardStyle || 'real';
    const prevBoard = k => { const old = boardStyle(); setBoardStyle(k); const b = createBoard({ className: 'bs-board' }); setBoardStyle(old); return b.el; };
    const fsOn = !!document.fullscreenElement;
    const RINGS = [['default', 'Standard'], ['bavaria', 'Bayern'], ['graphite', 'Graphit'], ['white', 'Weiß'], ['blue', 'Blau'], ['green', 'Grün'], ['darkgreen', 'Dunkelgrün'], ['rainbow', 'Bunt'], ['darkred', 'Dunkelrot']];
    const prevRing = k => { const old = ringStyle(); setRingStyle(k); const b = createBoard({ className: 'rs-board' }); setRingStyle(old); b.el.setAttribute('viewBox', '-62 -124 124 50'); b.el.setAttribute('preserveAspectRatio', 'xMidYMin slice'); return b.el; };
    return h('div', { class: 'card' }, h('h3', {}, 'Darstellung'),
      h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Dartboard', h('small', {}, 'Gilt für alle Spiele mit Board – sofort beim nächsten Spiel')),
        h('div', { class: 'bs-grid' }, BOARDS.map(([k, name, desc]) => h('button', { class: `bs-opt${k === bs ? ' on' : ''}`, onClick: () => { update({ boardStyle: k }); setBoardStyle(k); render(); toast(`Board: ${name}`); } },
          prevBoard(k), h('b', {}, name), h('span', {}, desc))))),
      h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Zahlenring', h('small', {}, 'Farbe des äußeren Rings mit den Zahlen')),
        h('div', { class: 'rs-grid' }, RINGS.map(([k, name]) => h('button', { class: `rs-opt${k === (store.settings.ringStyle || 'default') ? ' on' : ''}`, onClick: () => { update({ ringStyle: k }); setRingStyle(k); render(); toast(`Zahlenring: ${name}`); } },
          prevRing(k), h('b', {}, name))))),
      h('div', { class: 'field' }, h('div', { class: 'f-label' }, 'Spiele im Vollbild', h('small', {}, 'Beim Spielstart automatisch Vollbild (Browser). Oben rechts gibt es zusätzlich den Vollbild-Knopf.')),
        toggleSwitch(!!store.settings.fullscreenGames, v => update({ fullscreenGames: v }), 'Spiele im Vollbild')),
      document.fullscreenEnabled ? h('button', { class: 'btn ghost small', style: { width: '100%', marginTop: '6px' }, onClick: () => { toggleFullscreen(); setTimeout(render, 300); } }, fsOn ? 'Vollbild beenden' : 'Jetzt Vollbild') : null,
      h('details', { class: 'fold inner' },
        h('summary', {}, h('span', {}, 'Design der Startseite'), h('span', { class: 'muted small-text' }, DESIGNS.find(d => d[0] === cur)?.[1] ?? '')),
        h('div', { class: 'design-grid' }, DESIGNS.map(([k, name, desc, img]) => h('button', { class: `design-opt d-${k}${k === cur ? ' on' : ''}`, onClick: () => { update({ theme: k }); applyTheme(k); render(); toast(`Design: ${name}`); } },
          h('span', { class: 'do-prev' }, h('img', { src: img, alt: '' })),
          h('b', {}, name), h('span', {}, desc))))));
  }

  // ---- Kategorien (aufklappbar) ----
  function categoriesCard() {
    const s = store.settings;
    const box = h('div', { class: 'stack', style: { gap: '8px' } });
    const save = patch => { update(patch); paint(); };
    function paint() {
      const st = store.settings;
      box.replaceChildren(
        h('div', { class: 'label' }, 'Kategorien'),
        ...st.categories.map((c, i) => {
          const inp = h('input', { class: 'text-input small', value: c.name, maxlength: 28 });
          inp.addEventListener('change', () => save({ categories: st.categories.map((x, k) => k === i ? { ...x, name: inp.value.trim() || x.name } : x) }));
          return h('div', { class: 'cat-row' }, inp,
            h('button', { class: 'btn ghost small', disabled: st.categories.length <= 1, onClick: () => {
              const rest = st.categories.filter((_, k) => k !== i);
              const gameCats = { ...st.gameCats }; for (const g in gameCats) if (gameCats[g] === c.id) gameCats[g] = rest[0].id;
              save({ categories: rest, gameCats });
            } }, '🗑'));
        }),
        h('button', { class: 'btn ghost small', onClick: () => save({ categories: [...st.categories, { id: `c${Date.now().toString(36)}`, name: 'Neue Kategorie' }] }) }, '+ Kategorie'),
        h('div', { class: 'label', style: { marginTop: '10px' } }, 'Zuordnung der Spiele'),
        ...GAME_IDS.map(id => {
          const sel = h('select', { class: 'text-input small' }, st.categories.map(c => h('option', { value: c.id, selected: st.gameCats[id] === c.id }, c.name)));
          sel.addEventListener('change', () => save({ gameCats: { ...store.settings.gameCats, [id]: sel.value } }));
          return h('div', { class: 'cat-row' }, h('span', { class: 'cat-game' }, gameById(id).name), sel);
        }),
        h('button', { class: 'btn ghost small', onClick: () => { const d = defaultSettings(GAME_IDS); save({ categories: d.categories, gameCats: d.gameCats }); } }, 'Standard-Kategorien'));
    }
    paint();
    return h('details', { class: 'card fold' }, h('summary', {}, h('span', {}, 'Kategorien'), h('span', { class: 'muted small-text' }, `${s.categories.length} Kategorien`)), box);
  }

  // ---- Leek'sches Programm: Auswahl & Reihenfolge ----
  function leekOrderCard() {
    const one = (key, title, hint) => {
      const list = orderEditor(() => store.settings[key], order => update({ [key]: order }), id => gameById(id).name);
      return h('details', { class: 'card fold' },
        h('summary', {}, h('span', {}, title), h('span', { class: 'muted small-text' }, `${store.settings[key].filter(o => o.on).length} Spiele`)),
        h('p', { class: 'muted small-text' }, hint),
        list,
        h('button', { class: 'btn ghost small', style: { width: '100%', marginTop: '10px' }, onClick: () => { update({ [key]: defaultSettings(GAME_IDS)[key] }); list.repaint(); } }, 'Standard-Reihenfolge'));
    };
    return h('div', { class: 'stack' },
      one('leekOrder', 'TheLeek WarmUp', 'Haken = Spiel ist enthalten. Reihenfolge per Pfeil oder am Griff ziehen. Im Programm starten die Spiele direkt mit den Standardwerten.'),
      null);
  }

  // ---- Statistik: Export & Reset ----
  function dataCard() {
    const n = store.sessions.length, r = store.checkoutRuns.filter(x => x.source !== 'drill').length;
    return h('div', { class: 'card' },
      h('h3', {}, 'Statistik'),
      h('p', { class: 'muted small-text' }, `${n} Session${n === 1 ? '' : 's'} · ${r} Checkout-Runde${r === 1 ? '' : 'n'} gespeichert`),
      h('div', { class: 'btn-col' },
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn ghost small', onClick: exportJson }, 'Export JSON'),
          h('button', { class: 'btn ghost small', onClick: exportCsv }, 'Export CSV')),
        h('button', { class: 'btn fail small', onClick: async () => {
          if (!(await confirmDialog({ title: 'Statistik löschen?', text: 'Alle Sessions und Checkout-Statistiken werden unwiderruflich gelöscht. Tipp: vorher exportieren.', ok: 'Endgültig löschen', danger: true }))) return;
          store.resetStats(); render(); toast('Statistik zurückgesetzt');
        } }, 'Statistik zurücksetzen')));
  }

  render();
  return h('section', { class: 'screen adm' },
    embedded ? null : h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', onBack), h('h2', {}, 'Einstellungen')),
    tabs, body);
}

// ---- Spieler: Name & Benutzer wechseln (unter „Mehr“) ----
export function profileCard(onChange = () => {}) {
  const cur = profiles.current;
  const inp = h('input', { class: 'text-input', value: cur.name, placeholder: 'Dein Name', maxlength: 24, 'aria-label': 'Dein Name' });
  inp.addEventListener('change', () => {
    const name = inp.value.trim();
    if (profiles.isNew) profiles.init(name); else profiles.rename(cur.id, name);
    store.saveSettings({ ...store.settings, vsNames: [name, store.settings.vsNames?.[1] || ''] });
    toast('Name gespeichert');
  });
  const others = profiles.list.filter(p => p.id !== cur.id);
  const sw = id => { profiles.switchTo(id); location.reload(); };
  // Profilbild
  const avBox = h('div', { class: 'av-edit' });
  const file = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
  const paintAv = () => {
    const src = getAvatar();
    avBox.replaceChildren(
      h('button', { class: 'av-prev', onClick: () => file.click(), 'aria-label': 'Profilbild wählen' }, src ? h('img', { src, alt: '' }) : h('span', { html: ICONS.user })),
      h('div', { class: 'av-btns' },
        h('button', { class: 'btn ghost small', onClick: () => file.click() }, src ? 'Bild ändern' : 'Bild hochladen'),
        src ? h('button', { class: 'btn ghost small danger-text', onClick: () => { setAvatar(''); paintAv(); toast('Profilbild entfernt'); } }, 'Entfernen') : null),
      file);
  };
  file.addEventListener('change', async () => {
    const f = file.files?.[0]; if (!f) return;
    try { const url = await readAvatar(f); if (!url) return; setAvatar(url); paintAv(); toast('Profilbild gespeichert'); } catch { toast('Das Bild konnte nicht gelesen werden'); }
    file.value = '';
  });
  paintAv();
  return h('div', { class: 'card' }, h('h3', {}, 'Profil'),
    h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Profilbild', h('small', {}, 'Erscheint auf der Startseite neben deinem Namen')), avBox),
    h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Dein Name', h('small', {}, 'Für Begrüßung, x01, Cricket und Statistiken')), inp),
    others.length ? h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Benutzer wechseln', h('small', {}, 'Jeder Spieler hat eigene Statistiken und Einstellungen')),
      h('div', { class: 'prof-list' }, others.map(p => h('div', { class: 'prof' },
        h('button', { class: 'btn ghost small', onClick: () => sw(p.id) }, p.name || 'Ohne Name'),
        p.id !== 'main' ? h('button', { class: 'icon-btn', 'aria-label': 'Spieler löschen', title: 'Spieler löschen', onClick: async () => { if (await confirmDialog({ title: `${p.name || 'Spieler'} löschen?`, text: 'Alle Daten dieses Spielers werden auf diesem Gerät gelöscht.', ok: 'Löschen', danger: true })) { profiles.remove(p.id); onChange(); } }, html: ICONS.close }) : null)))) : null,
    h('button', { class: 'btn ghost small', style: { width: '100%', marginTop: '8px' }, onClick: () => {
      const name = prompt('Name des neuen Spielers:');
      if (!name || !name.trim()) return;
      if (profiles.isNew) profiles.init(cur.name);
      profiles.add(name.trim());
      location.reload();
    } }, '+ Neuer Spieler auf diesem Gerät'));
}

// ---- Anleitung: App auf den Homescreen ----
export function installCard(onChange = () => {}) {
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ua = navigator.userAgent;
  const plat = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && 'ontouchend' in document) ? 'ios' : /Android/.test(ua) ? 'android' : 'pc';
  let tab = plat;
  const box = h('div', { class: 'inst-steps' });
  const STEPS = {
    ios: ['Öffne die App in <b>Safari</b> (in Chrome auf dem iPhone geht es auch über das Teilen-Symbol).', 'Tippe unten auf das <b>Teilen-Symbol</b> (Quadrat mit Pfeil nach oben).', 'Scrolle runter und wähle <b>„Zum Home-Bildschirm“</b>.', 'Name lassen oder ändern, dann oben rechts <b>„Hinzufügen“</b>.', 'Fertig – die App startet jetzt im Vollbild vom Homescreen und läuft auch offline.'],
    android: ['Öffne die App in <b>Chrome</b>.', 'Tippe oben rechts auf die <b>drei Punkte ⋮</b>.', 'Wähle <b>„App installieren“</b> bzw. <b>„Zum Startbildschirm hinzufügen“</b>.', 'Mit <b>„Installieren“</b> bestätigen.', 'Fertig – das Icon liegt auf dem Startbildschirm, die App läuft im Vollbild und offline.'],
    pc: ['Öffne die App in <b>Chrome</b> oder <b>Edge</b>.', 'Klicke rechts in der Adressleiste auf das <b>Installieren-Symbol</b> (Bildschirm mit Pfeil).', 'Alternativ: Menü <b>⋮</b> → <b>„App installieren“</b> (Edge: <b>„Apps“ → „Diese Website als App installieren“</b>).', 'Bestätigen – die App öffnet sich in einem eigenen Fenster und kann ans Startmenü/Dock geheftet werden.'],
  };
  const paint = () => {
    tabs.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.t === tab));
    box.replaceChildren(h('ol', {}, STEPS[tab].map(t => h('li', { html: t }))));
  };
  const tabs = h('div', { class: 'seg inst-tabs' }, [['ios', 'iPhone / iPad'], ['android', 'Android'], ['pc', 'PC / Mac']].map(([k, l]) => h('button', { 'data-t': k, onClick: () => { tab = k; paint(); } }, l)));
  paint();
  const bip = window.__installPrompt;
  return h('div', { class: 'card inst-card' }, h('h3', {}, 'App auf den Homescreen'),
    standalone ? h('p', { class: 'ok-line' }, '✓ Läuft bereits als App – alles richtig gemacht.') : h('p', { class: 'muted small-text' }, 'So wird aus der Webseite eine echte App: eigenes Icon, Vollbild, offline nutzbar.'),
    bip && !standalone ? h('button', { class: 'btn primary', style: { width: '100%', marginBottom: '10px' }, onClick: async () => { bip.prompt(); await bip.userChoice.catch(() => {}); window.__installPrompt = null; onChange(); } }, 'Jetzt installieren') : null,
    tabs, box);
}



const stamp = () => new Date().toISOString().slice(0, 10);

function exportJson() {
  download(`leek-darttraining-${stamp()}.json`, JSON.stringify(store.exportAll(), null, 2), 'application/json');
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const csv = rows => '﻿' + rows.map(r => r.map(csvCell).join(';')).join('\r\n');

function exportCsv() {
  const rows = [['Typ', 'Datum', 'Session', 'Spiel', 'Dauer (s)', 'Fehlwürfe', 'Grenze', 'Versuche', 'Checks', 'Fails', 'Quote %', 'Zahl']];
  for (const s of store.sessions) {
    rows.push(['Session', fmtDate(s.start), s.id, ({ leek: 'Leek-Programm', custom: 'Individuell', single: 'Einzel' })[s.mode] || 'Angepasst', Math.round(((s.end || s.start) - s.start) / 1000)]);
    for (const r of s.results) {
      const d = r.data || {};
      rows.push(['Spiel', fmtDate(r.at || s.start), s.id, gameById(r.gameId)?.name ?? r.gameId, Math.round(r.durationMs / 1000),
        d.misses ?? '', d.limit ?? '', d.attempts ?? '', d.checks ?? '', d.fails ?? '', d.attempts ? d.quote : '']);
    }
  }
  for (const run of store.checkoutRuns) {
    rows.push(['Checkout-Runde', fmtDate(run.date), run.id, 'Random Checkouts', Math.round((run.durationMs || 0) / 1000), '', '', run.attempts, run.checks, run.fails, run.quote]);
    for (const [n, [a, c]] of Object.entries(run.perNumber || {})) {
      rows.push(['Checkout-Zahl', fmtDate(run.date), run.id, 'Random Checkouts', '', '', '', a, c, a - c, Math.round((c / a) * 100), n]);
    }
  }
  for (const r of store.list('survivalRuns')) rows.push(['Leek Survival', fmtDate(r.date), r.id, r.difficulty, Math.round(r.durationMs / 1000), r.livesLost, `Runde ${r.highestRound}`, r.ok + r.fail, r.ok, r.fail, r.quote]);
  for (const r of store.list('l121Runs')) rows.push(['121', fmtDate(r.date), r.id, r.variant, Math.round(r.durationMs / 1000), '', `Höchste ${r.highest}`, r.attempts, r.checks, r.attempts - r.checks, '']);
  for (const r of store.list('doublesRuns')) rows.push(['Doppel', fmtDate(r.date), r.id, r.seq.join(' '), Math.round(r.durationMs / 1000), '', `${r.perMin}/Min`, '', r.hits, '', '']);
  for (const r of store.list('versusMatches')) rows.push(['Versus', fmtDate(r.date), r.id, r.duel, '', '', r.players.join(' vs '), '', '', '', '', r.winner ?? 'Unentschieden']);
  download(`leek-darttraining-${stamp()}.csv`, csv(rows), 'text/csv;charset=utf-8');
}

// ---- Quiz-Fragen verwalten ----
function quizCard() {
  const card = h('div', { class: 'card' }, h('h3', {}, 'Quiz-Fragen'), h('p', { class: 'muted small-text' }, 'Lade …'));
  const list = h('div', {});
  let data = null, filter = 'all', open = false;
  const save = () => { store.saveQuiz(data); paint(); };
  const paint = () => {
    const qs = data.questions.filter(q => filter === 'all' || q.cat === filter);
    card.replaceChildren(
      h('h3', {}, `Quiz-Fragen · ${data.questions.length}`),
      h('p', { class: 'muted small-text' }, store.quiz ? 'Eigener Fragenpool (angepasst).' : 'Standard-Fragenpool aus der App.'),
      h('div', { class: 'chip-row', style: { marginBottom: '8px' } },
        [['all', 'Alle'], ...Object.entries(data.categories)].map(([k, l]) => h('button', { class: `chip-btn${filter === k ? ' on' : ''}`, onClick: () => { filter = k; paint(); } }, l))),
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn ghost small', onClick: () => edit(null) }, '+ Frage hinzufügen'),
        h('button', { class: 'btn ghost small', onClick: () => { open = !open; paint(); } }, open ? 'Liste zuklappen' : `Liste zeigen (${qs.length})`)),
      open ? list : null,
      store.quiz ? h('button', { class: 'btn ghost small', style: { width: '100%', marginTop: '10px' }, onClick: async () => {
        if (!(await confirmDialog({ title: 'Standard-Fragen wiederherstellen?', text: 'Eigene Änderungen am Fragenpool gehen verloren.', ok: 'Wiederherstellen', danger: true }))) return;
        store.saveQuiz(null); data = JSON.parse(JSON.stringify(await defaultQuiz())); paint();
      } }, 'Standard-Fragen wiederherstellen') : null);
    list.replaceChildren(...qs.map(q => swipeRow(h('div', { class: 'quiz-admin-item' },
      h('div', { class: 'qa-txt' }, h('b', {}, q.q), h('span', { class: 'muted' }, `✓ ${q.a} · ✗ ${q.wrong.join(' · ')}`)),
      h('button', { onClick: () => edit(q) }, 'Bearbeiten'),
      h('button', { onClick: async () => {
        if (!(await confirmDialog({ title: 'Frage löschen?', text: q.q, ok: 'Löschen', danger: true }))) return;
        data.questions = data.questions.filter(x => x.id !== q.id); save();
      } }, '🗑')), [{ label: 'Löschen', icon: 'trash', cls: 'del', onClick: async () => {
        if (!(await confirmDialog({ title: 'Frage löschen?', text: q.q, ok: 'Löschen', danger: true }))) return;
        data.questions = data.questions.filter(x => x.id !== q.id); save(); } }, { label: 'Bearbeiten', icon: 'pencil', cls: 'edit', onClick: () => edit(q) }])));
  };
  function edit(q) {
    const cur = q ? { ...q, wrong: [...q.wrong] } : { id: `u${Date.now().toString(36)}`, cat: filter === 'all' ? 'regeln' : filter, q: '', a: '', wrong: ['', '', ''] };
    const qIn = h('textarea', { class: 'text-input', placeholder: 'Frage' }); qIn.value = cur.q;
    const aIn = h('input', { class: 'text-input', placeholder: 'Richtige Antwort', value: cur.a });
    const wIn = cur.wrong.map((w, i) => h('input', { class: 'text-input', placeholder: `Falsche Antwort ${i + 1}`, value: w }));
    let cat = cur.cat;
    const root = document.getElementById('modal-root');
    const close = () => back.remove();
    const back = h('div', { class: 'modal-back' }, h('div', { class: 'modal stack', role: 'dialog' },
      h('h3', {}, q ? 'Frage bearbeiten' : 'Neue Frage'),
      segmented(Object.entries(data.categories).map(([k, l]) => [k, l.split(' ')[0]]), cat, v => { cat = v; }),
      qIn, aIn, ...wIn,
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn ghost', 'data-key': 'Escape', onClick: close }, 'Abbrechen'),
        h('button', { class: 'btn primary', onClick: () => {
          const item = { id: cur.id, cat, q: qIn.value.trim(), a: aIn.value.trim(), wrong: wIn.map(x => x.value.trim()) };
          if (!item.q || !item.a || item.wrong.some(w => !w)) { toast('Bitte Frage und alle 4 Antworten ausfüllen'); return; }
          const i = data.questions.findIndex(x => x.id === item.id);
          if (i >= 0) data.questions[i] = item; else data.questions.push(item);
          save(); close(); toast('Frage gespeichert ✓');
        } }, 'Speichern'))));
    root.append(back);
    qIn.focus();
  }
  loadQuiz().then(d => { data = JSON.parse(JSON.stringify(d)); paint(); }).catch(() => { card.replaceChildren(h('h3', {}, 'Quiz-Fragen'), h('p', { class: 'muted' }, 'Fragen konnten nicht geladen werden.')); });
  return card;
}

export function applyTheme(t) {
  if (t === 'tsv' || t === 'diagonal') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'tsv' ? '#0F1113' : '#121612');
}
