// Release Notes: dezenter Hinweis auf der Startseite, sobald neue Spiele dazukommen.
// Neue Version → oben in RELEASES eintragen. Gesehen wird pro Gerät gespeichert.
import { h, glyphNode } from './ui.js';
import { gameById } from './games/registry.js';

export const RELEASES = [
  {
    id: '2027-01-09', date: '09.01.2027', title: 'Übergänge üben mit Undo',
    games: [],
    notes: ['Übergänge üben: jeder Dart lässt sich mit Undo (oder ⌫) zurücknehmen – inklusive Bewertung und Zählung. So kannst du einfach ausprobieren, was bei einem anderen Wurf passiert.'],
  },
  {
    id: '2027-01-08', date: '08.01.2027', title: 'Aufgeräumt: nur noch Dashboard & TSV',
    games: [],
    notes: [
      'Designs reduziert: Dashboard (Standard) und TSV',
      '„Grown on the oche.“ wird oben rechts alle 10 Sekunden neu geschrieben',
      'Schnellstart-Karten für Einzelspiele & Versus: großes Symbol, Typ und Kurzinfo',
      'Unschärfe unter der Menüleiste jetzt auch auf dem iPhone',
    ],
  },
  {
    id: '2027-01-07', date: '07.01.2027', title: 'Neue Startkacheln, 5 Schnellstarts & Profilbild ausrichten',
    games: [],
    notes: [
      'Startseite: große Kacheln im Einzeltraining-Stil',
      'Schnellstart mit bis zu 5 Plätzen – jetzt auch Versus-Duelle',
      'Profilbild im Kreis verschieben und zoomen wie bei WhatsApp',
      'Splash: das Logo fliegt zum Schluss nach oben links an seinen Platz',
      'Stabiler nach App-Wechsel am iPhone (Ton, Sprache und Display-an werden sauber pausiert)',
      'Trainingsprogramm: mehr Abstand unter den Überschriften',
      'Inhalt unter und um die Menüleiste wird beim Scrollen unscharf',
    ],
  },
  {
    id: '2027-01-06', date: '06.01.2027', title: 'Verschieben, Wischen & neuer Abschluss',
    games: [],
    notes: [
      'Reihenfolge im Plan: gedrückt halten und ziehen – das Spiel schwebt, die anderen rutschen zur Seite',
      'Nach links wischen zum Löschen oder Bearbeiten: eigene Pläne, Wochenpläne, Schnellstart, Plan-Spiele, Quizfragen',
      'Training geschafft: Kreis schließt sich, Haken zeichnet sich, dazu PORRO',
      'x01: unter dem Rest immer Leg-Ø, Match-Ø und First-9-Ø',
      'Schnellstart: Zahnrad an der Überschrift öffnet die Verwaltung der 3 Plätze',
      'Splash etwas ruhiger und nach Updates nicht mehr doppelt; Startseite scrollt komplett über die Leiste',
    ],
  },
  {
    id: '2027-01-05', date: '05.01.2027', title: 'Die App heißt jetzt PORRO',
    games: [],
    notes: [
      'Neuer Name, neues Logo, neues App-Icon und neuer Startbildschirm',
      'Deine Daten, Pläne und Statistiken bleiben unverändert',
    ],
  },
  {
    id: '2027-01-04', date: '04.01.2027', title: 'Zahlenringe, größere Zielzahlen & Lieblingsdoppel-Zoom',
    games: [],
    notes: [
      'Zahlenring in 9 Farben wählbar (Einstellungen → Darstellung) – wie bei Precise: nur Zahlen und Zahlendraht, das Board bleibt original',
      'Schnellstart auf der Startseite: bis zu 3 Plätze, Ändern über das kleine Zahnrad',
      'Zielzahlen in allen Spielen mit Board größer und gleich groß',
      'Lieblingsdoppel: 3 Zoom-Ausschnitte neben dem Board, Doppel leuchten deutlicher',
      'Around the Clock: Fehlwurf-Grenze abschaltbar, „Nochmal“-Angebot beim Überschreiten',
      'Zusammenfassung: „Noch nicht ganz“ steht jetzt direkt unter dem jeweiligen Spiel',
      'Trainingszeit doppelt so groß, Programm-Ablauf überdeckt keine Inhalte mehr',
      'Vollbild & Schließen nur noch per Klick/Tippen (kein Esc/F), Zahlen per Tastatur sofort eingebbar',
      '„Darts lernen“ heißt jetzt „Darts Theorie“',
    ],
  },
  {
    id: '2027-01-03', date: '03.01.2027', title: 'Neue Startseite, dunkles Board & Vollbild',
    games: [],
    notes: [
      'Startseite: eigene Schnellstart-Leiste mit bis zu 3 Spielen oder Trainings – wischen oder automatisch alle 5 Sekunden wechseln.',
      'Profilbild: unter Mehr → Profil hochladen, es erscheint auf der Startseite neben deinem Namen.',
      'Untere Leiste: rund, fest unten – und statt Versus jetzt direkt die Einstellungen.',
      'Darstellung: neues dunkles Board (Noir) mit TheLeek-Aufdruck – gilt für alle Spiele mit Board.',
      'Vollbild-Knopf oben rechts und auf Wunsch automatisch Vollbild beim Spielstart.',
      'Alle Boards in den Spielen gleich groß und immer an derselben Stelle.',
      'Random Checkouts: Restzahl und Infos deutlich größer.',
      'Eigene Trainingspläne bekommen ein Icon. Nach dem Training: kurzer Jubel-Moment und der Vergleich zum letzten Mal.',
      '„Ich liebe meine Doppel“ heißt jetzt „Lieblingsdoppel“.',
    ],
  },
  {
    id: '2027-01-02', date: '02.01.2027', title: '3 neue Spiele & schnellere Eingabe',
    games: ['shanghai', 'halveit', 'jdc'],
    notes: [
      'x01 gegen den Computer: Er wirft erst 3,5 Sekunden nach dir – keine überlappenden Ansagen mehr.',
      'Ich werde Caller: Caller-Ansicht jetzt von rechts (über die rechte Schulter), Vorschau beim Wählen der Ansicht, Treffer-Punkt erst wenn der Dart steckt.',
      'Einheitliche Symbole: alle Schließen-X rot und oben rechts.',
      'Neue Leek-Stimme für den Caller: rau und rauchig, alle Scores von 0 bis 180 plus Game on, Game shot und Bust – auch offline. Umschaltbar unter Einstellungen → Caller-Stimme.',
      'Neu: Shanghai (Single, Double & Triple = Sofortsieg), Halve It (Ziel verfehlt → Punkte halbiert) und die JDC Challenge.',
      'x01: Checkout-Abfrage in einem Fenster – Darts gesamt und Darts aufs Doppel mit einem Tipp. Der Computer-Wurf wird nicht mehr extra eingeblendet.',
      'Alle Spiele mit Punkte-Eingabe haben jetzt dieselbe Eingabe wie x01.',
      'Übergänge: Pop-up beim Ziel (Start → Rest) und auf Wunsch deine Darts eintragen. Die App merkt sich, wie du jeden Rest meistens spielst – unter Stats → Spiele → Übergänge.',
      'Spielkacheln: Name immer oben links, Beschreibung mittig. Die Spiel-Erklärung öffnet sich nur noch über das „i“.',
      'Übergänge üben: Profi-Wege für 268, 273, 302, 306, 308 und 309.',
    ],
  },
  {
    id: '2027-01-01b', date: '01.01.2027', title: 'Neues Board, echte Pfeile & Übergänge',
    games: ['uebergang'],
    notes: [
      'Neues Board Turnier-Original mit Sisal, Metall-Spinne und TheLeek-Aufdruck – dazu echte 3D-Pfeile (Leek Black). Unter Einstellungen → Board-Stil zurück auf Klassisch.',
      'Neues Spiel Übergänge: von 250–350 so schnell wie möglich auf ein Finish stellen, endlos.',
      'Übergänge üben neu: Lernen (Rest eingeben → Weg mit Begründung, z. B. 305 → T18) und Üben (echte Würfe eintippen, Tipp nach jedem Dart).',
      'Pfeile fliegen jetzt kurz ein, Treffer sind dezent beschriftet (T20 · 20 · D20), die Spitze leuchtet leicht. TV- und Caller-Sicht zeigen die Aufbautiefe der Scheibe.',
      'Ich werde Caller: echte 3D-Pfeile, TV-Kamera oder Caller-Sicht von der Seite und Auto-Zoom auf die Gruppe.',
      'Finish-Wege: Treffer leuchten mit Label, dein Weg wird als Linie gezeichnet, bei Fehlern zusätzlich der richtige Weg.',
    ],
  },
  {
    id: '2026-12-22', date: '22.12.2026', title: '4 neue Spiele',
    games: ['score65', 'atcx', 't4d', 'fussball'],
    notes: [
      'Around the Clock (alle Varianten) und Around the Uhrzeigersinn jetzt auch Reverse – ab Bull rückwärts.',
      'Fußball gibt es auch im Versus: Bull erobert den Ball, Doppel = Tor.',
      'Stats → Spiele: Statistik zu jedem einzelnen Spiel.',
    ],
  },
  {
    id: '2026-12-19', date: 'Dezember 2026', title: '2 neue Spiele',
    games: ['atcBoard', 'pm41'],
    notes: ['Ich liebe meine Doppel: jetzt Dart für Dart mit Doppelquote.', 'Trainingspläne zeigen Gesamtzeit und eine Uhr pro Spiel.'],
  },
];

const KEY = 'leek-news-seen';
const seen = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const markSeen = () => { try { localStorage.setItem(KEY, RELEASES[0].id); } catch { /* egal */ } };
export const hasNews = () => seen() !== RELEASES[0].id;

// Kleine Pille „Neu: …“ – verschwindet, sobald angesehen
export function newsPill(play) {
  if (!hasNews()) return null;
  const r = RELEASES[0];
  const pill = h('button', { class: 'news-pill', onClick: () => { markSeen(); pill.remove(); newsDialog(play); } },
    h('span', { class: 'np-dot' }), h('b', {}, 'Neu'), h('span', {}, `${r.title} – jetzt ausprobieren`), h('span', { class: 'np-chev' }, '›'));
  return pill;
}

export function newsDialog(play) {
  markSeen();
  const root = document.getElementById('modal-root');
  const close = () => back.remove();
  const back = h('div', { class: 'modal-back', onClick: e => { if (e.target === back) close(); } },
    h('div', { class: 'modal news-modal', role: 'dialog', 'aria-label': 'Neuigkeiten' },
      h('h3', {}, 'Was ist neu?'),
      RELEASES.map((r, i) => h('section', { class: `news-rel${i ? ' old' : ''}` },
        h('div', { class: 'nr-head' }, h('b', {}, r.title), h('small', {}, r.date)),
        h('div', { class: 'nr-games' }, r.games.map(gameById).filter(Boolean).map(g => h('button', { class: 'nr-game', onClick: () => { close(); play(g.id); } },
          glyphNode(g.glyph, 'nr-ic'), h('span', { class: 'nr-txt' }, h('b', {}, g.name), h('small', {}, g.tile || g.short || '')), h('span', { class: 'nr-play' }, 'Spielen ›')))),
        r.notes?.length ? h('ul', { class: 'nr-notes' }, r.notes.map(n => h('li', {}, n))) : null)),
      h('button', { class: 'btn primary', 'data-key': 'Enter Escape', onClick: close }, 'Alles klar')));
  root.append(back);
}
