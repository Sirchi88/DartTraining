// Gemeinsame Eingabe-Bausteine: Feld-Tastatur (S/D/T + 1–20, Bull, Bullseye, Miss) und Zahlenfeld.
import { h, fastTap } from './ui.js';

// Wert eines Feld-Schlüssels: S20, D20, T20, 25, 50, MISS
export function dartValue(key) {
  if (key === '25') return 25;
  if (key === '50') return 50;
  if (key === 'MISS') return 0;
  const m = /^([SDT])(\d+)$/.exec(key);
  if (!m) return 0;
  return Number(m[2]) * ({ S: 1, D: 2, T: 3 })[m[1]];
}
export const isDoubleKey = key => key === '50' || /^D\d+$/.test(key);
export const dartLabel = key => (key === '25' ? 'Bull' : key === '50' ? 'Bullseye' : key === 'MISS' ? 'Miss' : key.startsWith('S') ? key.slice(1) : key);

export function fieldPad({ onDart, miss = false }) {
  let mult = 'S';
  const wrap = h('div', { class: 'field-pad' });
  const render = () => {
    wrap.replaceChildren(
      h('div', { class: 'fp-mult' }, [['S', 'Single'], ['D', 'Double'], ['T', 'Triple']].map(([k, l]) =>
        h('button', { class: `${k === mult ? 'on' : ''} m-${k}`, 'data-snd': 'none', onClick: () => { mult = k; render(); } }, l))),
      h('div', { class: 'fp-grid' }, Array.from({ length: 20 }, (_, i) => i + 1).map(n =>
        fastTap(h('button', { 'data-snd': 'tap' }, n), () => { onDart(`${mult}${n}`); if (mult !== 'S') { mult = 'S'; render(); } }))),
      h('div', { class: 'fp-extra' },
        fastTap(h('button', { 'data-snd': 'tap' }, 'Bull 25'), () => onDart('25')),
        fastTap(h('button', { 'data-snd': 'tap' }, 'Bullseye 50'), () => onDart('50')),
        miss ? fastTap(h('button', { 'data-snd': 'tap', class: 'miss' }, 'Miss'), () => onDart('MISS')) : null));
  };
  render();
  return wrap;
}

// Taschenrechner-Zahlenfeld. onDigit(d), onBack(), onOk()
export function numPad({ onDigit, onBack, onOk, okLabel = 'OK' }) {
  const b = (label, fn, cls = '', key = null) => fastTap(h('button', { class: cls, 'data-snd': 'tap', 'data-key': key }, label), fn);
  return h('div', { class: 'num-pad' },
    [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => b(n, () => onDigit(String(n)), 'digit', String(n))),
    b('⌫', onBack, 'del', 'Backspace'), b('0', () => onDigit('0'), 'digit', '0'), b(okLabel, onOk, 'ok', 'Enter'));
}

// Punkte-Eingabe wie bei x01: große Anzeige mit OK rechts, darunter 1–9, ⌫, 0
export function scoreEntry({ label = 'Aufnahme', value = '', onDigit, onBack, onOk, okLabel = 'OK', max = 180 }) {
  const b = (label, fn, cls = '', key = null) => fastTap(h('button', { class: cls, 'data-snd': 'tap', 'data-key': key }, label), fn);
  const digit = d => { const v = (value + d).replace(/^0+(?=\d)/, ''); if (v.length <= 3 && Number(v) <= max) onDigit(d, v); };
  return h('div', { class: 'sc-entry' },
    h('div', { class: 'x01-input big' },
      h('div', { class: 'x01-in-main' }, h('span', { class: 'lbl' }, label), h('span', { class: `val${value ? '' : ' empty'}` }, value || '0')),
      fastTap(h('button', { class: 'x01-ok', 'data-snd': 'tap', 'data-key': 'Enter' }, okLabel), onOk)),
    h('div', { class: 'keypad' },
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => b(n, () => digit(String(n)), '', String(n))),
      b('⌫', onBack, 'del', 'Backspace'), b('0', () => digit('0'), 'zero', '0')));
}
