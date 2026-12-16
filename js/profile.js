// Spielerprofile im Browser: mehrere Nutzer auf einem Gerät, jeder mit eigenen Daten. Kein Login, keine Cloud.
const PKEY = 'leek-profiles';
const read = () => { try { return JSON.parse(localStorage.getItem(PKEY) || 'null'); } catch { return null; } };
const write = p => { try { localStorage.setItem(PKEY, JSON.stringify(p)); } catch { /* voll */ } };

export const profiles = {
  get raw() { return read(); },
  get isNew() { return !read(); },
  get list() { return read()?.list || [{ id: 'main', name: '' }]; },
  get current() { const p = read(); return p?.list.find(x => x.id === p.cur) || { id: 'main', name: '' }; },
  // Speicher-Suffix: Hauptprofil nutzt die alten Schlüssel (keine Migration nötig)
  get suffix() { const id = this.current.id; return id === 'main' ? '' : `@${id}`; },
  init(name) { write({ cur: 'main', list: [{ id: 'main', name: name || '' }] }); },
  rename(id, name) { const p = read() || { cur: 'main', list: [{ id: 'main', name: '' }] }; const x = p.list.find(y => y.id === id); if (x) x.name = name; write(p); },
  add(name) { const p = read() || { cur: 'main', list: [{ id: 'main', name: '' }] }; const id = Date.now().toString(36); p.list.push({ id, name }); p.cur = id; write(p); return id; },
  switchTo(id) { const p = read(); if (!p) return; p.cur = id; write(p); },
  remove(id) {
    const p = read(); if (!p || id === 'main') return;
    p.list = p.list.filter(x => x.id !== id); if (p.cur === id) p.cur = 'main'; write(p);
    try { localStorage.removeItem(`leek-darttraining-v1@${id}`); localStorage.removeItem(`leek-darttraining-resume@${id}`); } catch { /* egal */ }
  },
};
