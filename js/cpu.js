// Computergegner: Stufen mit Namen statt nackter Averages – fein einstellbar per Regler.
import { h } from './ui.js';

export const CPU_TIERS = [
  { avg: 20, name: 'Einsteiger', desc: 'Trifft die Scheibe – meistens.' },
  { avg: 30, name: 'Kneipe', desc: 'Freitagabend-Niveau, ab und zu eine 60.' },
  { avg: 40, name: 'Hobby', desc: 'Regelmäßig am Board, Doppel sind Glückssache.' },
  { avg: 50, name: 'Kreisliga', desc: 'Solide Aufnahmen, checkt Standardwege.' },
  { avg: 60, name: 'Bezirksliga', desc: 'Konstante 60er, ab und zu die Tonne.' },
  { avg: 70, name: 'Landesliga', desc: 'Viele 100er, Doppel um die 30 %.' },
  { avg: 80, name: 'Oberliga-Ass', desc: 'Gefährlich – lässt wenig liegen.' },
  { avg: 88, name: 'Semi-Pro', desc: 'Challenge-Tour-Niveau.' },
  { avg: 95, name: 'Tour-Profi', desc: 'PDC-Tour: 140er im Rhythmus.' },
  { avg: 102, name: 'Weltklasse', desc: 'Top-16 der Welt.' },
  { avg: 110, name: 'TheLeek', desc: 'Unmenschlich. Viel Glück.' },
];
export const tierOf = avg => [...CPU_TIERS].reverse().find(t => avg >= t.avg) || CPU_TIERS[0];
// grobe Umrechnung 3-Dart-Average → Cricket-MPR und Doppelquote
export const mprOf = avg => Math.max(0.5, Math.round((avg / 25) * 10) / 10);
export const dblQuoteOf = avg => Math.round(Math.min(55, Math.max(5, (avg - 20) * 0.5 + 5)));
export const cpuLabel = avg => `${tierOf(avg).name} (Ø ${avg})`;

// Regler mit Stufen-Namen. onChange(avg)
export function cpuPicker(value, onChange, { cricket = false } = {}) {
  let v = Number(value) || 50;
  const name = h('b', {}), info = h('small', {}), fill = h('i', {});
  const input = h('input', { type: 'range', min: 20, max: 115, step: 1, value: v, class: 'cpu-range', 'aria-label': 'Stärke des Computers' });
  const paint = () => {
    const t = tierOf(v);
    name.textContent = t.name;
    info.textContent = `${cricket ? `${String(mprOf(v)).replace('.', ',')} MPR · ` : ''}Ø ${v} · Doppel ~${dblQuoteOf(v)} % — ${t.desc}`;
    fill.style.width = `${((v - 20) / 95) * 100}%`;
  };
  input.addEventListener('input', () => { v = Number(input.value); paint(); onChange(v); });
  const step = d => { v = Math.max(20, Math.min(115, v + d)); input.value = v; paint(); onChange(v); };
  const tiers = h('div', { class: 'cpu-tiers' }, CPU_TIERS.filter((_, i) => i % 2 === 0 || i === CPU_TIERS.length - 1).map(t => h('button', { type: 'button', onClick: () => { v = t.avg; input.value = v; paint(); onChange(v); } }, t.name)));
  paint();
  return h('div', { class: 'cpu-picker' },
    h('div', { class: 'cpu-head' }, h('button', { type: 'button', class: 'cpu-step', onClick: () => step(-1), 'aria-label': 'schwächer' }, '−'),
      h('div', { class: 'cpu-name' }, name, info),
      h('button', { type: 'button', class: 'cpu-step', onClick: () => step(1), 'aria-label': 'stärker' }, '+')),
    h('div', { class: 'cpu-track' }, fill, input),
    tiers);
}
