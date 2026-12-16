// Admin-Bereich: rendert die Einstellungen aus dem Schema + TheLeek-Reihenfolge + Daten.
import { h, iconBtn, segmented, stepper, toggleSwitch, confirmDialog, toast, download, fmtDate, orderEditor } from '../ui.js';
import { sound } from '../sound.js';
import { store } from '../store.js';
import { SETTINGS_SCHEMA, defaultSettings, DEFAULT_SHORTCUTS } from '../settings.js';
import { caller, englishVoices, CLIP_LIST, clipStore, forgetClip } from '../caller.js';
import { gameById, GAME_IDS } from '../games/registry.js';
import { loadQuiz, defaultQuiz } from '../learn/quizdata.js';
import { profiles } from '../profile.js';

export function renderAdmin({ onBack }) {
  const body = h('div', { class: 'scroll' });
  const update = patch => { store.saveSettings({ ...store.settings, ...patch }); };

  function render() {
    const s = store.settings;
    body.replaceChildren();

    // Schema-basierte Felder, nach Sektion gruppiert
    const sections = new Map();
    body.append(profileCard(), installCard(), designCard(), categoriesCard());
    for (const f of SETTINGS_SCHEMA) {
      if (f.custom || f.hidden) continue;
      if (!sections.has(f.section)) sections.set(f.section, []);
      sections.get(f.section).push(f);
    }
    for (const [title, fields] of sections) {
      body.append(h('div', { class: 'card' }, h('h3', {}, title), fields.map(f => fieldRow(f, s[f.key])), title === 'x01' ? x01Extras() : null));
    }

    body.append(leekOrderCard(), quizCard(), dataCard(),
      h('div', { class: 'card' }, h('h3', {}, 'Zurücksetzen'),
        h('button', { class: 'btn ghost small', style: { width: '100%' }, onClick: async () => {
          if (await confirmDialog({ title: 'Einstellungen zurücksetzen?', text: 'Alle Einstellungen werden auf die Standardwerte gesetzt. Die Statistik bleibt erhalten.', ok: 'Zurücksetzen', danger: true })) {
            store.saveSettings(defaultSettings(GAME_IDS)); sound.setEnabled(store.settings.sound); render(); toast('Standardwerte wiederhergestellt');
          }
        } }, 'Einstellungen auf Standard')),
      h('p', { class: 'muted small-text', style: { textAlign: 'center' } }, 'Alle Daten bleiben lokal auf diesem Gerät.'),
      h('a', { class: 'donate', href: 'https://www.paypal.me/sirchdani', target: '_blank', rel: 'noopener' }, '♥ Spende – danke für deine Unterstützung'));
  }

  // ---- Spieler: Name & Benutzer wechseln ----
  function profileCard() {
    const cur = profiles.current;
    const inp = h('input', { class: 'text-input', value: cur.name, placeholder: 'Dein Name', maxlength: 24, 'aria-label': 'Dein Name' });
    inp.addEventListener('change', () => {
      const name = inp.value.trim();
      if (profiles.isNew) profiles.init(name); else profiles.rename(cur.id, name);
      update({ vsNames: [name, store.settings.vsNames?.[1] || ''] });
      toast('Name gespeichert');
    });
    const others = profiles.list.filter(p => p.id !== cur.id);
    const sw = async id => { profiles.switchTo(id); location.reload(); };
    return h('div', { class: 'card' }, h('h3', {}, 'Spieler'),
      h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Dein Name', h('small', {}, 'Für Begrüßung, x01, Cricket und Statistiken')), inp),
      others.length ? h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Benutzer wechseln', h('small', {}, 'Jeder Spieler hat eigene Statistiken und Einstellungen')),
        h('div', { class: 'prof-list' }, others.map(p => h('div', { class: 'prof' },
          h('button', { class: 'btn ghost small', onClick: () => sw(p.id) }, `👤 ${p.name || 'Ohne Name'}`),
          p.id !== 'main' ? h('button', { class: 'icon-btn', 'aria-label': 'Spieler löschen', title: 'Spieler löschen', onClick: async () => { if (await confirmDialog({ title: `${p.name || 'Spieler'} löschen?`, text: 'Alle Daten dieses Spielers werden auf diesem Gerät gelöscht.', ok: 'Löschen', danger: true })) { profiles.remove(p.id); render(); } } }, '✕') : null)))) : null,
      h('button', { class: 'btn ghost small', style: { width: '100%', marginTop: '8px' }, onClick: async () => {
        const name = prompt('Name des neuen Spielers:');
        if (!name || !name.trim()) return;
        if (profiles.isNew) profiles.init(cur.name);
        profiles.add(name.trim());
        location.reload();
      } }, '+ Neuer Spieler auf diesem Gerät'));
  }

  // ---- Anleitung: App auf den Homescreen ----
  function installCard() {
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
    return h('div', { class: 'card inst-card' }, h('h3', {}, '📲 App auf den Homescreen'),
      standalone ? h('p', { class: 'ok-line' }, '✓ Läuft bereits als App – alles richtig gemacht.') : h('p', { class: 'muted small-text' }, 'So wird aus der Webseite eine echte App: eigenes Icon, Vollbild, offline nutzbar.'),
      bip && !standalone ? h('button', { class: 'btn primary', style: { width: '100%', marginBottom: '10px' }, onClick: async () => { bip.prompt(); await bip.userChoice.catch(() => {}); window.__installPrompt = null; render(); } }, 'Jetzt installieren') : null,
      tabs, box);
  }

  function fieldRow(f, value) {
    let control;
    const onChange = v => {
      update({ [f.key]: v });
      if (f.key === 'sound') { sound.setEnabled(v); if (v) sound.play('hit'); }
      if (f.key === 'theme') applyTheme(v);
      // z. B. Range-Grenzen getauscht → neu zeichnen
      if (store.settings[f.key] !== v) render();
    };
    if (f.type === 'choice') control = segmented(f.options, value, onChange);
    else if (f.type === 'number') control = stepper(value, f, onChange);
    else if (f.type === 'toggle') control = toggleSwitch(value, onChange, f.label);
    return h('div', { class: 'field' }, h('div', { class: 'f-label' }, f.label, f.hint ? h('small', {}, f.hint) : null), control);
  }

  // ---- x01: Schnelltasten, Stimme, eigene Aufnahmen ----
  function x01Extras() {
    const s = store.settings;
    const inp = h('input', { class: 'text-input small', value: s.x01Shortcuts.join(', '), inputmode: 'numeric', 'aria-label': 'Schnelltasten' });
    inp.addEventListener('change', () => {
      const list = inp.value.split(/[^\d]+/).map(Number).filter(v => v >= 0 && v <= 180 && Number.isInteger(v)).slice(0, 6);
      update({ x01Shortcuts: list.length ? list : [...DEFAULT_SHORTCUTS] }); inp.value = store.settings.x01Shortcuts.join(', '); toast('Schnelltasten gespeichert');
    });
    const voiceSel = h('select', { class: 'text-input small' });
    const fillVoices = () => {
      const vs = englishVoices();
      voiceSel.replaceChildren(h('option', { value: '' }, vs.length ? 'Automatisch (Englisch)' : 'Keine englische Stimme gefunden'),
        ...vs.map(v => h('option', { value: v.voiceURI, selected: v.voiceURI === store.settings.callerVoice }, `${v.name} (${v.lang})`)));
    };
    fillVoices();
    if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = fillVoices;
    voiceSel.addEventListener('change', () => update({ callerVoice: voiceSel.value }));
    return h('div', { class: 'stack', style: { gap: '10px', marginTop: '6px' } },
      h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Schnelltasten', h('small', {}, 'Bis zu 6 Scores, mit Komma getrennt · Standard 41, 45, 58, 59, 60, 100')), inp),
      h('div', { class: 'field col' }, h('div', { class: 'f-label' }, 'Stimme (Gerät)'),
        h('div', { class: 'cat-row' }, voiceSel, h('button', { class: 'btn ghost small', onClick: () => caller.test() }, '▶ Test'))),
      recordCard());
  }
  function recordCard() {
    const list = h('div', { class: 'rec-list' });
    const have = new Set();
    let rec = null, recKey = null, stream = null;
    const paint = () => list.replaceChildren(...CLIP_LIST.map(([k, text]) => h('div', { class: `rec-row${have.has(k) ? ' has' : ''}${recKey === k ? ' rec' : ''}` },
      h('span', { class: 'rec-txt' }, text),
      h('button', { class: 'btn ghost small', disabled: !have.has(k), 'aria-label': 'Abspielen', onClick: async () => { const b = await clipStore.get(k); if (b) new Audio(URL.createObjectURL(b)).play(); } }, '▶'),
      h('button', { class: `btn small ${recKey === k ? 'fail' : 'ghost'}`, onClick: () => toggleRec(k) }, recKey === k ? '■ Stopp' : '● Aufnehmen'))));
    async function toggleRec(k) {
      if (recKey) { rec?.stop(); return; }
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { toast('Mikrofon nicht erlaubt'); return; }
      const chunks = [];
      rec = new MediaRecorder(stream); recKey = k; paint();
      rec.ondataavailable = e => chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        await clipStore.put(k, blob); forgetClip(k); have.add(k); recKey = null; rec = null; paint(); toast(`„${CLIP_LIST.find(c => c[0] === k)[1]}“ gespeichert`);
      };
      rec.start();
      setTimeout(() => { if (recKey === k) rec?.stop(); }, 4000);
    }
    clipStore.keys().then(ks => { ks.forEach(k => have.add(k)); paint(); }).catch(paint);
    paint();
    const ok = !!(window.MediaRecorder && navigator.mediaDevices);
    return h('details', { class: 'fold-inner' },
      h('summary', {}, '🎙 Eigene Stimme einsprechen'),
      h('p', { class: 'muted small-text' }, 'Sprich die Bausteine auf Englisch ein – der Caller setzt die Scores daraus zusammen (z. B. „one hundred“ + „and“ + „forty“). Fehlt ein Baustein, spricht die Gerätestimme. Caller oben auf „Eigene Stimme“ stellen.'),
      ok ? list : h('p', { class: 'muted' }, 'Aufnehmen wird von diesem Browser nicht unterstützt.'));
  }

  // ---- Designs (aufklappbar) ----
  function designCard() {
    const cur = store.settings.theme;
    const DESIGNS = [
      ['leek', 'TheLeek', 'Klassische Kacheln, Lauch-Maskottchen', 'icons/mascot.webp'],
      ['diagonal', 'TheLeek Diagonal', 'Startseite mit schrägen Feldern', 'icons/thrower.webp'],
      ['clean', 'Clean List', 'Ruhige Liste – minimalistisch', 'icons/logo.webp'],
      ['today', 'Heute-Karte', 'Tagesfokus mit Start-Button', 'icons/logo.webp'],
      ['dash', 'Dashboard', 'Kennzahlen + Tab-Leiste unten', 'icons/logo.webp'],
      ['tsv', 'TSV', 'TSV 1913 Ettringen – Blau/Rot/Grün', 'icons/tsv.webp'],
    ];
    return h('details', { class: 'card fold' },
      h('summary', {}, h('span', {}, '🎨 Designs'), h('span', { class: 'muted small-text' }, DESIGNS.find(d => d[0] === cur)?.[1] ?? '')),
      h('div', { class: 'design-grid' }, DESIGNS.map(([k, name, desc, img]) => h('button', { class: `design-opt d-${k}${k === cur ? ' on' : ''}`, onClick: () => { update({ theme: k }); applyTheme(k); render(); toast(`Design: ${name}`); } },
        h('span', { class: 'do-prev' }, h('img', { src: img, alt: '' })),
        h('b', {}, name), h('span', {}, desc)))));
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
    return h('details', { class: 'card fold' }, h('summary', {}, h('span', {}, '🗂 Kategorien'), h('span', { class: 'muted small-text' }, `${s.categories.length} Kategorien`)), box);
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
      one('leekOrder', '🥬 TheLeek Training', 'Haken = Spiel ist enthalten. Reihenfolge per Pfeil oder am Griff ziehen. Im Programm starten die Spiele direkt mit den Standardwerten.'),
      one('leekXOrder', '🔥 TheLeek Training Extreme', 'Wie TheLeek, plus ATC Doppel, „Ich liebe meine Doppel“ (D20 · D10 · D5, 10 Runden) und 15 Runden 121 am Ende.'));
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
  return h('section', { class: 'screen' },
    h('div', { class: 'topbar' }, iconBtn('back', 'Zurück', onBack), h('h2', {}, 'Einstellungen', h('span', { class: 'sub' }, 'Admin-Bereich'))),
    body);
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
    list.replaceChildren(...qs.map(q => h('div', { class: 'quiz-admin-item' },
      h('div', { class: 'qa-txt' }, h('b', {}, q.q), h('span', { class: 'muted' }, `✓ ${q.a} · ✗ ${q.wrong.join(' · ')}`)),
      h('button', { onClick: () => edit(q) }, 'Bearbeiten'),
      h('button', { onClick: async () => {
        if (!(await confirmDialog({ title: 'Frage löschen?', text: q.q, ok: 'Löschen', danger: true }))) return;
        data.questions = data.questions.filter(x => x.id !== q.id); save();
      } }, '🗑'))));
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
