// Startseite: 3 frei wählbare Kennzahlen mit optionalem Ziel (Motivation)
import { h, numpadDialog, toast } from './ui.js';
import { store } from './store.js';
import { streak } from './calendar.js';

const D_KEYS = Array.from({ length: 20 }, (_, i) => `D${i + 1}`);
const avg = a => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : null);
const weekStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
const dec1 = v => v.toFixed(1).replace('.', ',');

// value: Zahl oder null · fmt: Anzeige · unit: kleine Einheit
export const KPI_METRICS = [
  { id: 'x01avg', label: 'x01 Average', short: 'x01 Ø', calc: () => avg(store.list('x01Runs').slice(-10).map(r => r.avg).filter(Boolean)), fmt: dec1 },
  { id: 'scoreavg', label: 'Scoring Ø (3 Darts)', short: 'Scoring Ø', calc: () => avg([...store.list('scoringRuns'), ...store.list('x01Runs')].sort((a, b) => a.date - b.date).slice(-10).map(r => r.avg).filter(Boolean)), fmt: dec1 },
  { id: 'dblq', label: 'Doppelquote', short: 'Doppel', unit: '%', calc: () => { let a = 0, c = 0; for (const k of D_KEYS) { const x = store.fieldStats[k]; if (x) { a += x[0]; c += x[1]; } } return a >= 5 ? c / a * 100 : null; }, fmt: v => Math.round(v) },
  { id: 'coq', label: 'Checkout-Quote', short: 'Checkout', unit: '%', calc: () => { const r = store.checkoutRuns.slice(-20); const a = r.reduce((s, x) => s + x.attempts, 0); return a ? r.reduce((s, x) => s + x.checks, 0) / a * 100 : null; }, fmt: v => Math.round(v) },
  { id: 'rating', label: 'Leek-Rating', short: 'Rating', calc: () => store.list('ratingRuns').slice(-1)[0]?.rating ?? null, fmt: v => Math.round(v) },
  { id: 'streak', label: 'Tage in Folge', short: 'Serie', unit: 'Tg', calc: () => streak().days || 0, fmt: v => v },
  { id: 'week', label: 'Trainings diese Woche', short: 'Woche', calc: () => store.sessions.filter(x => x.start >= weekStart()).length, fmt: v => v },
  { id: 'minutes', label: 'Minuten diese Woche', short: 'Minuten', unit: 'min', calc: () => Math.round(store.sessions.filter(x => x.start >= weekStart()).reduce((s, x) => s + ((x.end || x.start) - x.start), 0) / 60000), fmt: v => v },
  { id: 'bullq', label: 'Bull-Quote', short: 'Bull', unit: '%', calc: () => { const x = store.fieldStats.BULL; return x && x[0] >= 5 ? x[1] / x[0] * 100 : null; }, fmt: v => Math.round(v) },
  { id: 'custom', label: 'Eigener Wert', short: 'Eigener Wert', calc: k => (k.value ?? null), fmt: v => v },
];
export const DEFAULT_KPIS = [{ m: 'x01avg' }, { m: 'dblq' }, { m: 'streak', goal: 7 }];
export const metricOf = id => KPI_METRICS.find(m => m.id === id) || KPI_METRICS[0];

export function kpiTile(k, i, onChanged) {
  const M = metricOf(k.m);
  const v = M.calc(k);
  const label = k.m === 'custom' ? (k.label || 'Eigener Wert') : M.short;
  const goal = Number(k.goal) || null;
  const p = goal && v != null ? Math.max(0, Math.min(1, v / goal)) : null;
  return h('button', { class: `pk${p != null && p >= 1 ? ' reached' : ''}`, onClick: () => kpiEditor(i, onChanged), 'aria-label': `${label} – antippen zum Ändern` },
    h('span', { class: 'pk-label' }, label),
    h('span', { class: 'pk-val' }, v == null ? '–' : String(M.fmt(v)), M.unit && v != null ? h('small', {}, M.unit) : null),
    goal ? h('span', { class: 'pk-goal' }, h('i', { style: { width: `${Math.round((p || 0) * 100)}%` } })) : null,
    h('span', { class: 'pk-sub' }, goal ? (p >= 1 ? 'Ziel erreicht ✓' : `Ziel ${goal}${M.unit === '%' ? '%' : ''}`) : 'Ziel setzen'));
}

// Kennzahl wählen + Ziel / eigener Wert
export function kpiEditor(i, onChanged) {
  const list = [...(store.settings.homeKpis || DEFAULT_KPIS)];
  const k = { ...list[i] };
  const metBox = h('div', { class: 'pk-opts' });
  const extra = h('div', { class: 'stack', style: { gap: '8px' } });
  const paint = () => {
    metBox.replaceChildren(...KPI_METRICS.map(M => h('button', { class: `pk-opt${k.m === M.id ? ' on' : ''}`, onClick: () => { k.m = M.id; if (M.id !== 'custom') { delete k.value; } paint(); } }, M.label)));
    const goalBtn = h('button', { class: 'btn ghost small', onClick: async () => { const r = await numpadDialog({ title: 'Ziel', sub: metricOf(k.m).label, value: k.goal ?? '', max: 9999 }); if (r !== null) { k.goal = r === '' ? null : r; paint(); } } }, k.goal ? `Ziel: ${k.goal}` : 'Ziel festlegen (optional)');
    const kids = [goalBtn];
    if (k.m === 'custom') {
      const lab = h('input', { class: 'text-input small', placeholder: 'Name, z. B. „Liga-Average“', value: k.label || '', maxlength: 18 });
      lab.addEventListener('input', () => { k.label = lab.value.trim(); });
      kids.unshift(lab, h('button', { class: 'btn ghost small', onClick: async () => { const r = await numpadDialog({ title: 'Aktueller Wert', value: k.value ?? '', max: 9999 }); if (r !== null) { k.value = r === '' ? null : r; paint(); } } }, k.value != null ? `Wert: ${k.value}` : 'Wert eintragen'));
    }
    extra.replaceChildren(...kids);
  };
  paint();
  const close = () => back.remove();
  const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) close(); } },
    h('div', { class: 'modal stack pk-modal', role: 'dialog' },
      h('h3', {}, `Kennzahl ${i + 1}`),
      h('p', { class: 'muted small-text' }, 'Was willst du auf der Startseite sehen? Mit Ziel bekommst du einen Fortschrittsbalken.'),
      metBox, extra,
      h('div', { class: 'btn-row' },
        h('button', { class: 'btn ghost', 'data-key': 'Escape', onClick: close }, 'Abbrechen'),
        h('button', { class: 'btn primary', 'data-key': 'Enter', onClick: () => { list[i] = k; store.saveSettings({ ...store.settings, homeKpis: list }); close(); toast('Gespeichert'); onChanged?.(); } }, 'Speichern'))));
  document.getElementById('modal-root').append(back);
}
