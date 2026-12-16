// Spielerkarte im Stil der TV-Einblendungen (PDC/WM): Name, Spitzname, Darts, Wurfhand …
// Daten pro Profil in store.settings.playerCard. Einblendung nach dem Ausbullen (abschaltbar).
import { h, ICONS, segmented, toast } from './ui.js';
import { store } from './store.js';
import { profiles } from './profile.js';
import { sound } from './sound.js';
import { ratingTier } from './games/ratingtest.js';

export const PC_FIELDS = [
  { key: 'nick', label: 'Spitzname', ph: 'z. B. The Leek' },
  { key: 'darts', label: 'Darts', ph: 'Marke / Modell' },
  { key: 'weight', label: 'Gewicht', ph: 'z. B. 22', suffix: 'g', num: true },
  { key: 'hand', label: 'Wurfhand', choice: [['R', 'Rechts'], ['L', 'Links']] },
  { key: 'fav', label: 'Lieblingsdoppel', ph: 'z. B. D16' },
  { key: 'club', label: 'Verein / Team', ph: 'z. B. TSV Ettringen' },
  { key: 'nation', label: 'Nation / Ort', ph: 'z. B. Deutschland' },
  { key: 'walkon', label: 'Walk-on-Song', ph: 'Interpret – Titel' },
  { key: 'since', label: 'Spielt seit', ph: 'z. B. 2019', num: true },
  { key: 'idol', label: 'Vorbild', ph: 'z. B. Luke Humphries' },
];

export const cardData = () => ({ hand: 'R', ...(store.settings.playerCard || {}) });
export const myName = () => profiles.current.name || store.settings.vsNames?.[0] || '';
const hasCard = d => PC_FIELDS.some(f => f.key !== 'hand' && String(d[f.key] || '').trim());

const D_KEYS = Array.from({ length: 20 }, (_, i) => `D${i + 1}`);
// Automatische Werte aus den eigenen Daten
export function cardStats() {
  const x01 = store.list('x01Runs').slice(-10).map(r => r.avg).filter(Boolean);
  let a = 0, c = 0; for (const k of D_KEYS) { const x = store.fieldStats[k]; if (x) { a += x[0]; c += x[1]; } }
  const rt = store.list('ratingRuns').slice(-1)[0];
  const co = store.checkoutRuns.slice(-30); const coA = co.reduce((s, r) => s + r.attempts, 0), coC = co.reduce((s, r) => s + r.checks, 0);
  return [
    ['Average', x01.length ? (x01.reduce((s, v) => s + v, 0) / x01.length).toFixed(1).replace('.', ',') : '–'],
    ['Doppelquote', a >= 9 ? `${Math.round(c / a * 100)}%` : '–'],
    ['Checkout', coA >= 5 ? `${Math.round(coC / coA * 100)}%` : '–'],
    ['Leek-Rating', rt ? `${rt.rating}` : '–', rt ? ratingTier(rt.rating) : null],
  ];
}

// Die Karte selbst (auch als Vorschau im Editor)
export function playerCardEl(d = cardData(), name = myName()) {
  const parts = String(name || 'Spieler').trim().split(/\s+/);
  const first = parts.length > 1 ? parts.slice(0, -1).join(' ') : '';
  const last = parts[parts.length - 1];
  const row = (label, value) => (String(value || '').trim() ? h('div', { class: 'pc-row' }, h('span', {}, label), h('b', {}, value)) : null);
  const darts = [d.darts, d.weight ? `${d.weight} g` : ''].filter(Boolean).join(' · ');
  const stats = cardStats();
  return h('div', { class: 'pcard' },
    h('div', { class: 'pc-stripe' }),
    h('div', { class: 'pc-top' },
      h('div', { class: 'pc-badge', html: ICONS.dart }),
      h('div', { class: 'pc-names' },
        first ? h('div', { class: 'pc-first' }, first) : null,
        h('div', { class: 'pc-last' }, last),
        d.nick ? h('div', { class: 'pc-nick' }, `„${d.nick}“`) : null)),
    h('div', { class: 'pc-rows' },
      row('Darts', darts),
      row('Wurfhand', d.hand === 'L' ? 'Links' : d.hand === 'R' ? 'Rechts' : ''),
      row('Lieblingsdoppel', d.fav),
      row('Verein', d.club),
      row('Nation', d.nation),
      row('Spielt seit', d.since),
      row('Vorbild', d.idol),
      row('Walk-on', d.walkon)),
    h('div', { class: 'pc-stats' }, stats.map(([l, v, sub]) => h('div', {}, h('b', {}, v), h('span', {}, l), sub ? h('small', {}, sub) : null))));
}

// Einblendung nach dem Ausbullen: nur für den eigenen Spieler, wenn Karte gefüllt und Einstellung an
export function playerIntro(names = []) {
  return new Promise(resolve => {
    const s = store.settings;
    const me = myName().trim().toLowerCase();
    const d = cardData();
    if (!s.playerCardIntro || !me || !hasCard(d) || !names.some(n => String(n || '').trim().toLowerCase() === me)) return resolve();
    let done = false;
    const close = () => { if (done) return; done = true; wrap.classList.add('out'); setTimeout(() => { wrap.remove(); resolve(); }, 380); };
    const wrap = h('div', { class: 'modal-back pc-wrap', onClick: close },
      h('div', { class: 'pc-intro' },
        h('div', { class: 'pc-intro-kick' }, 'Now on the oche'),
        playerCardEl(d),
        h('button', { class: 'btn primary pc-go', 'data-key': 'Enter Space Escape', onClick: e => { e.stopPropagation(); close(); } }, 'Weiter')));
    document.getElementById('modal-root').append(wrap);
    sound.play('start');
    setTimeout(close, 7000);
  });
}

// Editor (unter „Mehr“)
export function playerCardEditor() {
  const d = cardData();
  const preview = h('div', { class: 'pc-preview' });
  const nameInp = h('input', { class: 'text-input pc-inp', value: myName(), maxlength: 32, placeholder: 'Vor- und Nachname', 'aria-label': 'Name' });
  const save = () => {
    const name = nameInp.value.trim();
    profiles.rename(profiles.current.id, name);
    const vs = [...(store.settings.vsNames || ['', ''])];
    if (profiles.current.id === 'main' && name) vs[0] = name;
    store.saveSettings({ ...store.settings, playerCard: { ...d }, vsNames: vs });
    preview.replaceChildren(playerCardEl(d, name));
  };
  let tmr = null;
  const later = () => { clearTimeout(tmr); tmr = setTimeout(save, 300); };
  nameInp.addEventListener('input', later);
  const fields = PC_FIELDS.map(f => {
    if (f.choice) return h('div', { class: 'pc-field' }, h('span', { class: 'f-label' }, f.label), segmented(f.choice, d[f.key], v => { d[f.key] = v; save(); }));
    const inp = h('input', { class: 'text-input pc-inp', value: d[f.key] || '', placeholder: f.ph, maxlength: 40, inputmode: f.num ? 'numeric' : null, 'aria-label': f.label });
    inp.addEventListener('input', () => { d[f.key] = inp.value.trim(); later(); });
    return h('label', { class: 'pc-field' }, h('span', { class: 'f-label' }, f.label, f.suffix ? h('small', {}, ` (${f.suffix})`) : null), inp);
  });
  preview.append(playerCardEl(d));
  const toggleRow = h('label', { class: 'pc-toggle' },
    h('input', { type: 'checkbox', checked: !!store.settings.playerCardIntro, onChange: e => { store.saveSettings({ ...store.settings, playerCardIntro: e.target.checked }); toast(e.target.checked ? 'Einblendung an' : 'Einblendung aus'); } }),
    h('span', {}, h('b', {}, 'Nach dem Ausbullen einblenden'), h('small', {}, 'x01 & Versus – wenn du mitspielst')));
  return h('div', { class: 'pc-editor' },
    preview,
    toggleRow,
    h('label', { class: 'pc-field' }, h('span', { class: 'f-label' }, 'Name'), nameInp),
    fields,
    h('p', { class: 'muted small-text' }, 'Average, Doppelquote, Checkout und Leek-Rating füllt die App automatisch aus deinen Trainings.'));
}
