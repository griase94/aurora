// Every chrome string, English first with a German overlay.
// A missing `de` falls back to `en`. Ids and slugs are never translated.
// kit-showcase-strings.test.ts fails on a chrome literal outside t().
import type { Loc } from "../contract";
import { ui } from "../route.svelte";
import { ws } from "../ws";

export const STRINGS = {
  // ── shell
  "brand.name": { en: "Atlas" },
  "brand.kit": { en: "Aurora" },
  "brand.tagline": { en: "Aurora, on show.", de: "Aurora, zum Anschauen." },
  skip: { en: "Skip to content", de: "Zum Inhalt springen" },
  "search.placeholder": {
    en: "Search components, tokens, terms",
    de: "Komponenten, Tokens, Begriffe suchen",
  },
  "search.short": { en: "Search", de: "Suchen" },
  "search.label": { en: "Search Aurora", de: "Aurora durchsuchen" },
  "search.empty": {
    en: "Nothing matches “{q}”. Browse every component instead.",
    de: "Nichts passt zu „{q}“. Stattdessen alle Komponenten ansehen.",
  },
  "search.hint": {
    en: "↑↓ to move · Enter to open · Esc to close",
    de: "↑↓ bewegen · Enter öffnen · Esc schließen",
  },
  "search.kind.component": { en: "Component", de: "Komponente" },
  "search.kind.template": { en: "Screen template", de: "Bildschirm-Vorlage" },
  "search.recent": { en: "Recent", de: "Zuletzt" },
  "search.suggested": { en: "Suggested", de: "Vorschläge" },
  "search.suggest.adopt": { en: "The quick start", de: "Der Schnellstart" },
  "search.suggest.review": {
    en: "Parts becoming a screen, step by step",
    de: "Teile werden ein Bildschirm, Schritt für Schritt",
  },
  "search.suggest.compose": {
    en: "A Kasse screen from kit parts",
    de: "Ein Kasse-Bildschirm aus Kit-Teilen",
  },
  "search.suggest.colour": {
    en: "Colour by job, measured in both themes",
    de: "Farbe nach Aufgabe, in beiden Themen gemessen",
  },
  "search.kind.stub": { en: "Not on show yet", de: "Noch nicht ausgestellt" },
  "search.kind.token": {
    en: "Token · Enter copies",
    de: "Token · Enter kopiert",
  },
  "search.kind.page": { en: "Page", de: "Seite" },
  "search.kind.term": { en: "Glossary", de: "Glossar" },
  "search.results": {
    en: "{n, plural, one {# result} other {# results}}",
    de: "{n} Treffer",
  },
  "theme.label": { en: "Theme", de: "Thema" },
  "theme.day": { en: "Day", de: "Tag" },
  "theme.day@ld": {
    en: "Light",
    de: "Hell",
  },
  "theme.night": { en: "Night", de: "Nacht" },
  "theme.night@ld": {
    en: "Dark",
    de: "Dunkel",
  },
  "scene.day": {
    en: "Day",
    de: "Tag",
  },
  "scene.day@ld": {
    en: "Light",
    de: "Hell",
  },
  "scene.night": {
    en: "Night",
    de: "Nacht",
  },
  "scene.night@ld": {
    en: "Dark",
    de: "Dunkel",
  },
  "lang.label": { en: "Language", de: "Sprache" },
  "lang.hint": {
    en: "DE switches the shell and the notes; a component's summary and usage prose stay English until the kit pages are translated.",
    de: "DE schaltet die Oberfläche und die Notizen um; Zusammenfassung und Gebrauchstexte der Komponenten bleiben Englisch, bis die Kit-Seiten übersetzt sind.",
  },
  "brand.label": { en: "Brand theme", de: "Markenthema" },
  "brand.opt.aurora": { en: "Aurora" },
  "brand.opt.neutral": { en: "Neutral" },
  "brand.opt.demo": { en: "Demo" },
  "brand.name.aurora": {
    en: "Aurora default",
    de: "Aurora-Standard",
  },
  "brand.name.neutral": { en: "neutral" },
  "brand.name.demo": { en: "demo (Tidewater)" },
  "layer.label": { en: "Layer", de: "Schicht" },
  "layer.core": { en: "Core", de: "Kern" },
  "layer.brand": { en: "Brand theme", de: "Markenthema" },
  "layer.product": { en: "Product", de: "Produkt" },
  "layer.mixed": {
    en: "Core, with brand and product tracks marked",
    de: "Kern, Marken- und Produktspuren markiert",
  },
  "nav.adopt": { en: "Adopt and theme", de: "Übernehmen und gestalten" },
  handbook: { en: "Handbook", de: "Handbuch" },
  "handbook.open": { en: "Open in Handbook", de: "Im Handbuch öffnen" },
  "handbook.openShared": {
    en: "Open {page} in Handbook",
    de: "{page} im Handbuch öffnen",
  },
  newTab: {
    en: "opens in a new tab",
    de: "öffnet in einem neuen Tab",
  },
  "stage.a11y.more": {
    en: "Role, keys and focus, in Accessibility below",
    de: "Rolle, Tasten und Fokus, unten in Barrierefreiheit",
  },
  "menu.open": { en: "Open the index", de: "Index öffnen" },
  "menu.close": { en: "Close the index", de: "Index schließen" },
  "nav.label": { en: "Aurora index", de: "Aurora-Index" },
  "nav.overview": { en: "Overview", de: "Überblick" },
  "nav.foundations": { en: "Foundations", de: "Grundlagen" },
  "nav.components": { en: "Components", de: "Komponenten" },
  "nav.patterns": { en: "Patterns", de: "Muster" },
  "nav.templates": { en: "Templates", de: "Vorlagen" },
  "nav.templates.all": { en: "All templates", de: "Alle Vorlagen" },
  "nav.all": { en: "All of Aurora", de: "Ganz Aurora" },
  "nav.tour": { en: "The tour", de: "Die Tour" },
  "nav.status": { en: "Status", de: "Status" },
  "nav.soon": { en: "soon", de: "bald" },
  "nav.notYet": { en: "not yet", de: "noch nicht" },
  code: { en: "code", de: "Code" },
  "keys.title": { en: "Keyboard", de: "Tastatur" },
  "keys.search": { en: "Search", de: "Suchen" },
  "keys.night": { en: "Toggle Night", de: "Nacht umschalten" },
  "keys.night@ld": {
    en: "Toggle Dark",
    de: "Dunkel umschalten",
  },
  "keys.inspect": { en: "Inspect", de: "Untersuchen" },
  "keys.xray": { en: "X‑ray", de: "Röntgen" },
  "keys.anatomy": { en: "Anatomy", de: "Anatomie" },
  "keys.close": { en: "Close", de: "Schließen" },
  "keys.help": { en: "This list", de: "Diese Liste" },
  "keys.off": { en: "off", de: "aus" },
  "keys.single": {
    en: "Single-key shortcuts",
    de: "Einzeltasten-Kürzel",
  },
  "keys.single.note": {
    en: 'N, I, X, A, / and ?. Off, they never fire by accident; the list stays reachable from search (⌘K, "Keyboard").',
    de: "N, I, X, A, / und ?. Aus feuern sie nie aus Versehen; die Liste bleibt über die Suche erreichbar (⌘K, „Tastatur“).",
  },
  "keys.note": {
    en: "Keys are ignored while you type and inside an open menu or picker.",
    de: "Beim Tippen und in einem offenen Menü oder Picker sind die Tasten aus.",
  },
  copied: { en: "Copied", de: "Kopiert" },
  copy: { en: "Copy", de: "Kopieren" },
  "copied.what": { en: "Copied {what}", de: "{what} kopiert" },
  close: { en: "Close", de: "Schließen" },

  "nf.title": { en: "Nothing on show here", de: "Hier ist nichts ausgestellt" },
  "nf.body": {
    en: "This address names no page of Atlas. Search with ⌘K, or start from the overview.",
    de: "Diese Adresse nennt keine Seite des Atlas. Such mit ⌘K oder fang beim Überblick an.",
  },

  // ── status marks
  // The public vocabulary: the same three words in the Handbook.
  "status.public.stable": { en: "Stable", de: "Stabil" },
  "status.public.beta": { en: "Beta", de: "Beta" },
  "status.public.deprecated": { en: "Deprecated", de: "Abgelöst" },
  "status.stable": { en: "Stable", de: "Stabil" },
  "status.unreviewed": { en: "Unreviewed", de: "Ungeprüft" },
  "status.gap": { en: "Gap", de: "Lücke" },
  "status.deprecated": {
    en: "Deprecated",
    de: "Abgelöst",
  },
  "status.reason.deprecated": {
    en: "Use {use} instead",
    de: "Nimm stattdessen {use}",
  },
  "status.none": { en: "Not on show yet", de: "Noch nicht ausgestellt" },
  "status.reason.noTest": {
    en: "no test holds it yet",
    de: "noch hält es kein Test",
  },
  "status.reason.noStory": {
    en: "no Handbook page yet",
    de: "noch keine Handbuch-Seite",
  },
  "status.reason.callers": {
    en: "{n, plural, =0 {no caller in the app} one {one caller in the app} other {# callers in the app}}; Stable needs three",
    de: "{n, plural, =0 {kein Aufrufer in der App} one {ein Aufrufer in der App} other {# Aufrufer in der App}}; Stabil braucht drei",
  },
  "status.reason.shared": {
    en: "documented on the {page} Handbook page",
    de: "beschrieben auf der Handbuch-Seite {page}",
  },
  "status.reason.noCallers": {
    en: "no app code calls it yet",
    de: "noch ruft kein App-Code es auf",
  },
  "status.reason.full": {
    en: "Handbook page, {g, plural, one {# guard test} other {# guard tests}} and {n, plural, one {# caller} other {# callers}}",
    de: "Handbuch-Seite, {g} Wächter und {n} Aufrufer",
  },
  "status.reason.gaps": {
    en: "{n, plural, one {# dated known gap} other {# dated known gaps}} on the page",
    de: "{n, plural, one {# datierte bekannte Lücke} other {# datierte bekannte Lücken}} auf der Seite",
  },
  "status.reason.local": {
    en: "Handbook page, a test beside it and {n, plural, one {# caller} other {# callers}}",
    de: "Handbuch-Seite, Test daneben und {n} Aufrufer",
  },
  "status.reason.unlisted": {
    en: "not in the kit status yet",
    de: "noch nicht im Kit-Status",
  },

  // ── home
  "home.eyebrow": {
    en: "Aurora · one design system, many apps",
    de: "Aurora · ein Designsystem, viele Apps",
  },
  "home.h1": {
    en: "Calm, exact interfaces for apps that handle money.",
    de: "Ruhige, genaue Oberflächen für Apps, die mit Geld umgehen.",
  },
  "home.lede": {
    en: "Aurora comes in three layers: a core any app adopts, a brand theme that sets the look, and the product one app builds on top. Everything here is the real kit, running live: press {btn} and {amt} go back to Anna, or switch the brand in the top bar (in the menu on a phone).",
    de: "Aurora hat drei Schichten: einen Kern, den jede App übernimmt, ein Markenthema, das den Look setzt, und das Produkt, das eine App darauf baut. Alles hier ist das echte Kit, live: Drück auf {btn}, und {amt} gehen an Anna zurück, oder wechsle die Marke oben in der Leiste (auf dem Handy im Menü).",
  },
  "home.lede.one": {
    en: "Aurora comes in three layers: a core any app adopts, a brand theme that sets the look, and the product one app builds on top. Everything here is the real kit, running live: press {btn} and {amt} go back to Anna.",
    de: "Aurora hat drei Schichten: einen Kern, den jede App übernimmt, ein Markenthema, das den Look setzt, und das Produkt, das eine App darauf baut. Alles hier ist das echte Kit, live: Drück auf {btn}, und {amt} gehen an Anna zurück.",
  },
  "home.adopt": {
    en: "Adopt and theme Aurora",
    de: "Aurora übernehmen und gestalten",
  },
  "home.layers.title": { en: "Three layers", de: "Drei Schichten" },
  "home.layers.lede": {
    en: "What a second app takes as it is, what it swaps for its own, and what stays with the reference app. Every foundation page says which layer it belongs to.",
    de: "Was eine zweite App so übernimmt, wie es ist, was sie gegen ihr Eigenes tauscht und was bei der Referenz-App bleibt. Jede Grundlagen-Seite sagt, zu welcher Schicht sie gehört.",
  },
  "home.layers.core": {
    en: "Tokens, primitives, patterns, motion, density and accessibility. App-agnostic: integer minor units in any currency, one money formatter, one state grammar.",
    de: "Tokens, Primitive, Muster, Bewegung, Dichte und Barrierefreiheit. App-unabhängig: ganze Kleinsteinheiten in jeder Währung, ein Geld-Formatierer, eine Zustandsgrammatik.",
  },
  "home.layers.brand": {
    en: "The look: accent, neutral ramp, the duo, the wash, radius character and elevation. One file of custom properties; Aurora's default brand is the one that ships today.",
    de: "Der Look: Akzent, Neutral-Leiter, das Duo, der Schleier, Radius-Charakter und Höhe. Eine Datei mit Custom Properties; heute gibt es Auroras Standardmarke.",
  },
  "home.layers.product": {
    en: "The domain: Sphären, Einnahme, Ausgabe and Spende, Auslagen, the German copy. Built from the core, for the reference app only.",
    de: "Die Domäne: Sphären, Einnahme, Ausgabe und Spende, Auslagen, die deutschen Texte. Aus dem Kern gebaut, nur für die Referenz-App.",
  },
  "home.layers.go.core": {
    en: "Type & numbers",
    de: "Schrift & Zahlen",
  },
  "home.layers.go.brand": {
    en: "Adopt and theme",
    de: "Übernehmen und gestalten",
  },
  "home.layers.go.product": {
    en: "The Auslage review",
    de: "Die Auslagen-Prüfung",
  },
  "home.browse": { en: "Browse components", de: "Komponenten ansehen" },

  // the Tour (WS-5 B)
  "tour.title": { en: "The tour", de: "Die Tour" },
  "tour.lede": {
    en: "One Auslage card, assembled from Aurora's layers one step at a time. Scroll: each step adds one layer to the card on the stage, and links the chapter that explains it.",
    de: "Eine Auslage-Karte, Schicht für Schicht aus Aurora zusammengesetzt. Scroll: jeder Schritt legt eine Schicht auf die Karte auf der Bühne und verlinkt das Kapitel, das sie erklärt.",
  },
  "tour.steps": { en: "Steps of the tour", de: "Schritte der Tour" },
  "tour.sketch": { en: "A sketch", de: "Eine Skizze" },
  "tour.sketch.body": {
    en: "Structure first: a card, two chips, a name, an amount, a receipt, two actions. No colour and no depth yet, but every box is already a real kit part.",
    de: "Erst die Struktur: eine Karte, zwei Chips, ein Name, ein Betrag, ein Beleg, zwei Handlungen. Noch keine Farbe und keine Tiefe, aber jede Box ist schon ein echtes Kit-Teil.",
  },
  "tour.inks": { en: "Inks", de: "Tinten" },
  "tour.inks.body": {
    en: "Each line takes its rung on the ink ladder: ink-900 for what you read first, ink-500 for the purpose and the meta. The tags are the contrast on the card, measured just now from this theme's tokens.",
    de: "Jede Zeile nimmt ihre Sprosse auf der Tintenleiter: ink-900 für das, was man zuerst liest, ink-500 für Zweck und Meta. Die Schilder sind der Kontrast auf der Karte, gerade eben aus den Tokens dieses Themas gemessen.",
  },
  "tour.colour": { en: "Colour by job", de: "Farbe nach Aufgabe" },
  "tour.colour.body": {
    en: "Colour arrives only where it has a job: the chip's tone says how the Auslage stands, the avatar says who sent it. Pink marks identity and the primary action, never a number.",
    de: "Farbe kommt nur dort, wo sie eine Aufgabe hat: der Ton des Chips sagt, wie die Auslage steht, der Avatar, wer sie geschickt hat. Pink zeichnet Identität und die Haupthandlung aus, nie eine Zahl.",
  },
  "tour.money": { en: "Tabular money", de: "Tabellarisches Geld" },
  "tour.money.body": {
    en: "The amount is integer cents, set by formatMoney: tabular figures, a real minus when there is one, and {gap} before € so the unit never wraps away.",
    de: "Der Betrag sind ganze Cent, gesetzt von formatMoney: Tabellenziffern, ein echtes Minus, wenn es eines gibt, und {gap} vor €, damit die Einheit nie abbricht.",
  },
  "tour.altitude": { en: "Violet altitude", de: "Violette Höhe" },
  "tour.altitude.body": {
    en: "Depth is a tinted shadow on the wash, never grey on violet: the card lifts one step above its ground.",
    de: "Tiefe ist ein getönter Schatten auf dem Schleier, nie Grau auf Violett: die Karte hebt sich eine Stufe über ihren Grund.",
  },
  "tour.duo": { en: "The duo", de: "Das Duo" },
  "tour.duo.body": {
    en: "The one loud thing on the card: Freigeben, a gradient twice the button's width. Hover moves it; its white label never drops below AA.",
    de: "Das eine Laute auf der Karte: Freigeben, ein Verlauf doppelt so breit wie der Knopf. Hover verschiebt ihn; sein weißes Label fällt nie unter AA.",
  },
  "tour.parts": { en: "Real parts", de: "Echte Teile" },
  "tour.parts.body": {
    en: "X‑ray on: every box on the card is a live kit component, the same one the app ships.",
    de: "Röntgen an: jede Box auf der Karte ist eine lebende Kit-Komponente, dieselbe, die die App ausliefert.",
  },
  "tour.night": { en: "Day to Night, once", de: "Einmal von Tag zu Nacht" },
  "tour.night@ld": {
    en: "Light to Dark, once",
    de: "Einmal von Hell zu Dunkel",
  },
  "tour.night.body": {
    en: "The same card in Night: the dusk line crosses it once. On the Overview the seam is yours to drag.",
    de: "Dieselbe Karte bei Nacht: die Dämmerungslinie quert sie einmal. Auf dem Überblick ziehst du die Naht selbst.",
  },
  "home.foundationsDoor": { en: "The foundations", de: "Die Grundlagen" },

  "home.contentNote": {
    en: "Demo content is the app's real German. That's content, not chrome.",
    de: "Die Demo-Inhalte sind das echte Deutsch der App. Das ist Inhalt, keine Oberfläche.",
  },
  "home.try.move": {
    en: "Drag the line.",
    de: "Zieh die Linie.",
  },
  "home.try.move.B": {
    en: "Drag the line, or tap the plate: it lands where the tap was, beside the nearest word or card, or all the way next to an edge.",
    de: "Zieh die Linie, oder tipp auf die Platte: sie landet beim Tipp, neben dem nächsten Wort oder der nächsten Karte, und ganz am Rand, wenn du neben dem Rand tippst.",
  },
  "home.try.move.C": {
    en: "Drag the line, or tap its knob: all {night}, all {day}, back to rest.",
    de: "Zieh die Linie, oder tipp auf ihren Knopf: nur {night}, nur {day}, zurück in die Mitte.",
  },
  "home.try.move.D": {
    en: "Drag the line, or use the buttons below the plate.",
    de: "Zieh die Linie, oder nimm die Knöpfe unter der Platte.",
  },
  "home.try.move.E": {
    en: "Drag the line, or tap a side for all {night} or all {day}; the middle brings it back.",
    de: "Zieh die Linie, oder tipp auf eine Seite für nur {night} oder nur {day}; die Mitte holt sie zurück.",
  },
  "home.try.keys": {
    en: "Keys: N for {theme}, X for X‑ray.",
    de: "Tasten: N für {theme}, X für Röntgen.",
  },
  "home.try@ld": {
    en: "Try: drag the line · N for Dark · X for X‑ray",
    de: "Probier: die Linie ziehen · N für Dunkel · X für Röntgen",
  },
  "home.plate.caption": {
    en: "One scene in both themes, in the {brand} brand theme.",
    de: "Eine Szene in beiden Themen, im Markenthema {brand}.",
  },
  "home.seam": {
    en: "Day and Night divider",
    de: "Trenner zwischen Tag und Nacht",
  },
  "home.seam.value": {
    en: "{day} % Day, {night} % Night",
    de: "{day} % Tag, {night} % Nacht",
  },
  "home.seam.value@ld": {
    en: "{day} % Light, {night} % Dark",
    de: "{day} % Hell, {night} % Dunkel",
  },
  "home.seam.more": {
    en: "More {theme}",
    de: "Mehr {theme}",
  },
  "home.seam.rest": {
    en: "Back to rest",
    de: "Zurück in die Mitte",
  },
  "home.announce.approved": {
    en: "Approved. The Saldo drops by {amt}.",
    de: "Freigegeben. Der Saldo sinkt um {amt}.",
  },
  "home.announce.rejected": {
    en: "Rejected. Anna gets an email with the reason; the Saldo stays as it is.",
    de: "Abgelehnt. Anna bekommt eine Mail mit dem Grund; der Saldo bleibt, wie er ist.",
  },
  "home.announce.reset": {
    en: "Undone. Anna's Auslage waits for review again.",
    de: "Rückgängig gemacht. Annas Auslage wartet wieder auf Prüfung.",
  },
  "home.seam@ld": {
    en: "Light and Dark divider",
    de: "Trennlinie zwischen Hell und Dunkel",
  },
  "home.reset": { en: "Reset the scene", de: "Szene zurücksetzen" },
  "home.duo.title": { en: "The duo", de: "Das Duo" },
  "home.duo.lede": {
    en: "The one loud thing on a page. Its gradient moves on hover; its contrast does not.",
    de: "Das eine Laute auf einer Seite. Sein Verlauf bewegt sich beim Hover, sein Kontrast nicht.",
  },
  "home.duo.more": { en: "How the duo is built", de: "Wie das Duo gebaut ist" },
  "home.wall.title": { en: "All of Aurora", de: "Ganz Aurora" },
  "home.wall.lede": {
    en: "Every component, live at its defaults. Open one for a quick look.",
    de: "Jede Komponente, live mit ihren Voreinstellungen. Öffne eine für einen schnellen Blick.",
  },
  "home.wall.more": {
    en: "The full wall and the register",
    de: "Die ganze Wand und das Verzeichnis",
  },
  "home.found.title": { en: "Foundations", de: "Grundlagen" },
  "home.start.title": {
    en: "From install to a first screen",
    de: "Von der Installation zum ersten Bildschirm",
  },
  "home.start.lede": {
    en: "Three steps, then two worked screens that show the parts becoming a page.",
    de: "Drei Schritte, dann zwei ausgearbeitete Bildschirme, die zeigen, wie aus Teilen eine Seite wird.",
  },
  "home.start.install": { en: "Install", de: "Installieren" },
  "home.start.install.text": {
    en: "Two packages and the CSS entry, before Tailwind.",
    de: "Zwei Pakete und der CSS-Einstieg, vor Tailwind.",
  },
  "home.start.install.go": { en: "The quick start", de: "Der Schnellstart" },
  "home.start.theme": { en: "Theme", de: "Gestalten" },
  "home.start.theme.text": {
    en: "One attribute for the theme; a brand is a file of custom properties.",
    de: "Ein Attribut für das Thema; eine Marke ist eine Datei aus Custom Properties.",
  },
  "home.start.theme.go": {
    en: "Write a brand file",
    de: "Eine Markendatei schreiben",
  },
  "home.start.compose": { en: "Compose", de: "Zusammensetzen" },
  "home.start.compose.text": {
    en: "Shell, header, list and action bar: a Kasse screen from kit parts.",
    de: "Rahmen, Kopf, Liste und Aktionsleiste: ein Kasse-Bildschirm aus Kit-Teilen.",
  },
  "home.start.compose.go": {
    en: "Compose a screen",
    de: "Einen Bildschirm bauen",
  },
  "home.start.review": {
    en: "A member paid for the Verein and wants it back: the review, step by step, with buttons that really move the state.",
    de: "Ein Mitglied hat für den Verein bezahlt und will es zurück: die Prüfung Schritt für Schritt, mit Knöpfen, die den Zustand wirklich bewegen.",
  },
  "home.start.composeDoor": {
    en: "Switch the parts of a Kasse screen on and off, on a desk and in a real phone frame.",
    de: "Schalte die Teile eines Kasse-Bildschirms an und aus, am Schreibtisch und in einem echten Handy-Rahmen.",
  },
  "home.start.open": { en: "Open the pattern", de: "Das Muster öffnen" },
  "home.found.lede": {
    en: "The rules underneath, each with an instrument you can touch.",
    de: "Die Regeln darunter, jede mit einem Instrument zum Anfassen.",
  },
  "home.doors.legend": {
    en: "Layer: ",
    de: "Schicht: ",
  },
  "colophon.built": {
    en: "Built from the kit itself: every specimen is a real Svelte component with the real tokens.",
    de: "Aus dem Kit selbst gebaut: jedes Exemplar ist eine echte Svelte-Komponente mit den echten Tokens.",
  },
  "colophon.last": {
    en: "Last built {at} (Berlin) · {sha}",
    de: "Zuletzt gebaut {at} (Berlin) · {sha}",
  },
  "colophon.machine": { en: "For machines", de: "Für Maschinen" },

  // ── wall / register / status
  "wall.scaled": { en: "scaled · {p} %", de: "skaliert · {p} %" },
  "wall.open": { en: "Open page", de: "Seite öffnen" },
  "ql.still": {
    en: "A still picture until you try it.",
    de: "Ein stilles Bild, bis du es ausprobierst.",
  },
  "ql.live": {
    en: "Live. Esc closes its own overlay first, then the quick look.",
    de: "Live. Esc schließt erst die eigene Ebene, dann den schnellen Blick.",
  },
  "ql.try": { en: "Try it here", de: "Hier ausprobieren" },
  "wall.quick": { en: "Quick look", de: "Schneller Blick" },
  "wall.stub": { en: "Not on show yet", de: "Noch nicht ausgestellt" },
  "unit.px": {
    en: "{n} px",
    de: "{n} px",
  },
  "unit.ms": {
    en: "{n} ms",
    de: "{n} ms",
  },
  "wall.showRest": {
    en: "Show the other {n}",
    de: "Die anderen {n} zeigen",
  },
  "wall.deprecated": {
    en: "On its way out",
    de: "Wird abgelöst",
  },
  "wall.deprecated.use": {
    en: "Use {use}",
    de: "Nimm {use}",
  },
  "all.title": { en: "All of Aurora", de: "Ganz Aurora" },
  "all.lede": {
    en: "Every component Aurora shows, family by family. The wall plays each one live; the register below lists them by name and status.",
    de: "Jede Komponente, die Aurora zeigt, Familie für Familie. Die Wand spielt jede live ab; das Verzeichnis darunter listet sie nach Name und Status.",
  },
  "all.register.status": {
    en: "By status, with API links",
    de: "Nach Status, mit API-Links",
  },
  "all.register": { en: "The register", de: "Das Verzeichnis" },
  "all.families": { en: "Families", de: "Familien" },
  "all.jump": {
    en: "Jump to the register",
    de: "Zum Verzeichnis springen",
  },
  "all.switch": {
    en: "Wall or register",
    de: "Wand oder Verzeichnis",
  },
  "all.switch.wall": {
    en: "Wall",
    de: "Wand",
  },
  "all.switch.register": {
    en: "Register",
    de: "Verzeichnis",
  },
  "all.filter": { en: "Filter the register", de: "Verzeichnis filtern" },
  "all.col.component": { en: "Component", de: "Komponente" },
  "all.col.group": { en: "Group", de: "Gruppe" },
  "all.col.status": { en: "Status", de: "Status" },
  "all.col.file": { en: "File", de: "Datei" },
  "all.internals": {
    en: "+ {n, plural, one {# internal} other {# internals}}: {list}",
    de: "+ {n} Innenteile: {list}",
  },
  "all.none": {
    en: "No component matches “{q}”.",
    de: "Keine Komponente passt zu „{q}“.",
  },
  "status.title": { en: "Honest status", de: "Ehrlicher Status" },
  // The public build's Status page: a maturity table.
  "status.public.title": { en: "Status", de: "Status" },
  "status.public.lede": {
    en: "How far each component has come. A Stable component keeps its API; a Beta one works and is in use but may still change; a Deprecated one names what to use instead.",
    de: "Wie weit jede Komponente ist. Eine stabile behält ihre API; eine Beta-Komponente funktioniert und ist im Einsatz, kann sich aber noch ändern; eine abgelöste nennt, was du stattdessen nimmst.",
  },
  "status.public.means.stable": {
    en: "Documented, tested and in use; the API holds.",
    de: "Beschrieben, getestet und im Einsatz; die API hält.",
  },
  "status.public.means.beta": {
    en: "Works and is in use; the API may still change.",
    de: "Funktioniert und ist im Einsatz; die API kann sich noch ändern.",
  },
  "status.public.means.deprecated": {
    en: "Kept so older code keeps working; use its successor.",
    de: "Bleibt, damit älterer Code weiterläuft; nimm den Nachfolger.",
  },
  "status.col.family": { en: "Family", de: "Familie" },
  "cp.api": { en: "API & usage", de: "API & Gebrauch" },
  "cp.api.short": { en: "API & usage", de: "API & Gebrauch" },
  // Product-layer components in the public build: no import to copy.
  "cp.product": {
    en: "Reference app only, not in the package",
    de: "Nur in der Referenz-App, nicht im Paket",
  },
  "cp.api.link": {
    en: "API & usage in the Handbook",
    de: "API & Gebrauch im Handbuch",
  },
  "cp.api.lede": {
    en: "Every prop of {name} with its type and default, every story and the code to copy live in the Handbook, Aurora's reference.",
    de: "Jede Prop von {name} mit Typ und Standardwert, jede Story und der Code zum Kopieren stehen im Handbuch, Auroras Nachschlagewerk.",
  },
  "cp.stub.public": {
    en: "This component is documented in the Handbook; it has no live stage in the Atlas.",
    de: "Diese Komponente ist im Handbuch beschrieben; im Atlas hat sie keine Live-Bühne.",
  },
  "cp.onThisPage": { en: "On this page", de: "Auf dieser Seite" },
  "status.lede": {
    en: "Where every component stands, why, which tests guard it, who calls it, and the known gaps the Handbook records for each, with the date each was found.",
    de: "Wo jede Komponente steht, warum, welche Tests sie bewachen, wer sie aufruft, und die bekannten Lücken, die das Handbuch zu jeder festhält, mit dem Tag, an dem sie gefunden wurde.",
  },
  "status.count.components": {
    en: "{n, plural, =0 {no components} one {# component} other {# components}}",
    de: "{n, plural, =0 {keine Komponente} one {# Komponente} other {# Komponenten}}",
  },
  "status.count.findings": {
    en: "{n, plural, =0 {none open} one {# open} other {# open}}",
    de: "{n, plural, =0 {keine offen} one {# offen} other {# offen}}",
  },
  "status.count.findingsOn": {
    en: "{n} open on {c} components",
    de: "{n} offen an {c} Komponenten",
  },
  "status.folderGuards": {
    en: "none of its own; its folder has {n}",
    de: "keine eigenen; sein Ordner hat {n}",
  },
  "status.col.reason": { en: "Reason", de: "Grund" },
  "status.col.guards": { en: "Guards", de: "Wächter" },
  "status.col.callers": { en: "Callers", de: "Aufrufer" },
  "status.col.notes": { en: "Props without a note", de: "Props ohne Notiz" },
  "status.notes.count": { en: "{open} of {all}", de: "{open} von {all}" },
  "status.notes.line": {
    en: "{open} of {all} props without a note",
    de: "{open} von {all} Props ohne Notiz",
  },
  "status.callers.n": {
    en: "{n, plural, =0 {no callers} one {# caller} other {# callers}}",
    de: "{n, plural, =0 {keine Aufrufer} one {# Aufrufer} other {# Aufrufer}}",
  },
  "status.gaps.more": {
    en: "and {n, plural, one {# more} other {# more}}",
    de: "und {n} weitere",
  },
  "status.gaps": { en: "Known gaps in the kit", de: "Bekannte Lücken im Kit" },
  "status.gaps.lede": {
    en: "The dated gaps each Handbook page records, read from the same source the Handbook shows. Shown, not hidden; each says where it is.",
    de: "Die datierten Lücken, die jede Handbuch-Seite festhält, aus derselben Quelle, die das Handbuch zeigt. Gezeigt, nicht versteckt; jede sagt, wo sie sitzt.",
  },
  "status.col.finding": { en: "Finding", de: "Befund" },
  "status.col.where": { en: "Where", de: "Wo" },
  "status.col.component": { en: "Component", de: "Komponente" },
  "status.col.date": { en: "Recorded", de: "Erfasst" },
  "status.legend": {
    en: "Every mark is a shape and a colour, never colour alone. Stable takes a Handbook page, a test and at least three callers in the app, with no dated gap open. Gap clears all of that but has a dated gap open. Unreviewed fails an earlier rung; any dated gaps it also has are named in its reason.",
    de: "Jede Marke ist Form und Farbe, nie nur Farbe. Stabil heißt: Handbuch-Seite, ein Test, mindestens drei Aufrufer in der App und keine offene datierte Lücke. Lücke erfüllt all das, hat aber eine offene datierte Lücke. Ungeprüft scheitert an einer früheren Stufe; datierte Lücken, die es zusätzlich hat, nennt sein Grund.",
  },
  "status.board": {
    en: "Every component",
    de: "Alle Komponenten",
  },
  "status.jump.board": {
    en: "{n} components",
    de: "{n} Komponenten",
  },
  "status.en": {
    en: "in English",
    de: "auf Englisch",
  },

  // ── component page
  "cp.breadcrumb": { en: "Breadcrumb", de: "Brotkrumen" },
  "cp.source": { en: "Source", de: "Quelle" },
  "cp.import": { en: "Import", de: "Import" },
  "cp.guards": { en: "Guards", de: "Wächter" },
  "cp.callers": {
    en: "{n, plural, =0 {no callers yet} one {# caller} other {# callers}}",
    de: "{n, plural, =0 {noch keine Aufrufer} other {# Aufrufer}}",
  },
  "cp.noGuards": { en: "no guard test yet", de: "noch kein Wächter-Test" },
  "cp.stage": { en: "Stage", de: "Bühne" },
  "cp.usage": { en: "Usage", de: "Verwendung" },
  "cp.usage.lede": {
    en: "Follows the stage: only the props you changed, and the import the component really exposes.",
    de: "Folgt der Bühne: nur die geänderten Props und der Import, den die Komponente wirklich anbietet.",
  },
  "cp.matrix": { en: "Variants × states", de: "Varianten × Zustände" },
  "cp.matrix.lede": {
    en: "Painted from the component's own CSS: hover, focus and pressed are its real rules, forced on.",
    de: "Aus dem CSS der Komponente gemalt: Hover, Fokus und Gedrückt sind ihre echten Regeln, erzwungen.",
  },
  "cp.matrix.lede.still": {
    en: "Every value side by side, at rest: it has no hover, focus or pressed of its own.",
    de: "Jeder Wert nebeneinander, in Ruhe: Hover, Fokus oder Gedrückt hat es nicht.",
  },
  "cp.demos": { en: "Demos", de: "Demos" },
  "cp.rules": { en: "Rules", de: "Regeln" },
  "cp.do": { en: "Do", de: "So" },
  "cp.dont": { en: "Don't", de: "Nicht so" },
  "cp.a11y": { en: "Accessibility", de: "Barrierefreiheit" },
  "cp.a11y.role": { en: "Role and name", de: "Rolle und Name" },
  "cp.a11y.structure": { en: "Structure", de: "Aufbau" },
  "cp.a11y.keys": { en: "Keyboard", de: "Tastatur" },
  "cp.a11y.focus": { en: "Focus", de: "Fokus" },
  "cp.a11y.hit": { en: "Hit area", de: "Trefferfläche" },
  "cp.a11y.proved": { en: "Proved by", de: "Bewiesen durch" },
  "cp.a11y.gaps": { en: "Known gaps", de: "Bekannte Lücken" },
  "cp.a11y.noGaps": {
    en: "No dated gap on file.",
    de: "Keine datierte Lücke vermerkt.",
  },
  "cp.props": { en: "Props reference", de: "Props-Referenz" },
  "cp.props.name": { en: "Prop", de: "Prop" },
  "cp.props.type": { en: "Type", de: "Typ" },
  "cp.props.default": { en: "Default", de: "Standard" },
  "cp.props.note": { en: "Note", de: "Hinweis" },
  "cp.provenance": { en: "Provenance", de: "Herkunft" },
  "cp.history": { en: "History", de: "Verlauf" },
  "cp.related": { en: "Related", de: "Verwandt" },
  "cp.na": {
    en: "n/a for this component",
    de: "entfällt bei dieser Komponente",
  },
  "cp.tokens.none": {
    en: "This component paints with no theme token: it takes its look from the parts it holds.",
    de: "Diese Komponente malt mit keinem Theme-Token: Sie bekommt ihr Aussehen von den Teilen, die sie hält.",
  },
  "cp.tokens.unlisted": {
    en: "Its Handbook page lists no tokens for it.",
    de: "Die Handbuch-Seite nennt keine Tokens dafür.",
  },
  "cp.tokens.derived": {
    en: "Its Handbook page lists none, so these are read from the specimen as it renders now.",
    de: "Die Handbuch-Seite nennt keine, darum sind diese vom Exemplar abgelesen, so wie es gerade rendert.",
  },
  "cp.stub.stage": { en: "Not on show yet", de: "Noch nicht ausgestellt" },
  "cp.stub.body": {
    en: "This component exists in the kit, but it has no showcase entry yet. It sits on the coverage allowlist in tests/unit/kit-showcase-coverage.allowlist.txt, which may only shrink.",
    de: "Diese Komponente gibt es im Kit, sie hat aber noch keinen Schau-Eintrag. Sie steht auf der Abdeckungs-Ausnahmeliste in tests/unit/kit-showcase-coverage.allowlist.txt, die nur schrumpfen darf.",
  },
  "cp.stub.callers": { en: "Called from", de: "Aufgerufen von" },
  "cp.internals": {
    en: "Internals folded under it",
    de: "Darunter gefaltete Innenteile",
  },

  // ── stage
  "stage.toolbar": { en: "Stage controls", de: "Bühnen-Steuerung" },
  "stage.view": { en: "View", de: "Ansicht" },
  "stage.view.single": { en: "Single", de: "Einzeln" },
  "stage.view.split": { en: "Day | Night", de: "Tag | Nacht" },
  "stage.view.split@ld": {
    en: "Light | Dark",
    de: "Hell | Dunkel",
  },
  "stage.vp": { en: "Viewport", de: "Viewport" },
  "stage.vp.fluid": { en: "Fluid", de: "Fließend" },
  "stage.ground": { en: "Ground", de: "Grund" },
  "motion.state.rest": { en: "rest", de: "Ruhe" },
  "motion.state.hover": { en: "hover", de: "Hover" },
  "motion.state.pressed": { en: "pressed", de: "Gedrückt" },
  "stage.display": { en: "Display", de: "Darstellung" },
  "stage.dock.open": { en: "Props", de: "Props" },
  "stage.dock.title": { en: "{name}: props", de: "{name}: Props" },
  "stage.dock.close": { en: "Close the props", de: "Props schließen" },
  "stage.density": { en: "Density", de: "Dichte" },
  "stage.density.comfortable": { en: "Comfortable", de: "Komfortabel" },
  "stage.density.compact": { en: "Compact", de: "Kompakt" },
  "stage.density.touch": { en: "Touch", de: "Touch" },
  "stage.density.kiosk": { en: "Kiosk", de: "Kiosk" },
  "stage.density.note": {
    en: "Compact preview: only what already reads a density role responds; the other parts keep their own sizes.",
    de: "Kompakt-Vorschau: Nur was schon eine Dichte-Rolle liest, reagiert; die übrigen Teile behalten ihre eigenen Größen.",
  },
  "stage.ground.neutral": { en: "Neutral", de: "Neutral" },
  "stage.ground.wash": { en: "Brand wash", de: "Markenschleier" },
  "stage.ground.card": { en: "Card", de: "Karte" },
  "stage.ground.grid": { en: "Grid", de: "Raster" },
  "stage.tools": { en: "Tools", de: "Werkzeuge" },
  "stage.inspect": { en: "Inspect", de: "Untersuchen" },
  "stage.xray": { en: "X‑ray", de: "Röntgen" },
  "xray.standIn": { en: "stand-in", de: "Platzhalter" },
  // Why the desk opens annotated from a laptop width.
  "p.compose.xray.hint": {
    en: "Outlines each part and names it",
    de: "Umrandet jeden Teil und nennt ihn",
  },
  "stage.anatomy": { en: "Anatomy", de: "Anatomie" },
  "stage.specimen": { en: "{name} specimen", de: "{name}-Exemplar" },
  "stage.frame": {
    en: "{name} in a {w} px frame",
    de: "{name} in einem {w}-px-Rahmen",
  },
  "stage.frame.scaled": {
    en: "{w} px frame, shown at {p} %",
    de: "{w}-px-Rahmen, gezeigt mit {p} %",
  },
  "stage.frame.overlay": {
    en: "Overlays render in a frame, so portals stay in the theme and nothing is clipped. It is a still picture until you try it.",
    de: "Überlagerungen laufen in einem Rahmen, damit Portale im Thema bleiben und nichts abgeschnitten wird. Bis du es ausprobierst, ist es ein stilles Bild.",
  },
  "stage.frame.live": {
    en: "Live. Esc closes the open overlay and leaves the frame.",
    de: "Live. Esc schließt die offene Ebene und verlässt den Rahmen.",
  },
  "stage.panel": { en: "Stage panel", de: "Bühnen-Panel" },
  "stage.panel.show": { en: "Show in the panel", de: "Im Panel zeigen" },
  "stage.a11y.noHit": {
    en: "nothing to press in this specimen",
    de: "in diesem Exemplar ist nichts zu drücken",
  },
  "stage.tab.props": { en: "Props", de: "Props" },
  "stage.tab.tokens": { en: "Tokens", de: "Tokens" },
  "stage.tab.a11y": { en: "A11y", de: "A11y" },
  "stage.reset": { en: "Reset", de: "Zurücksetzen" },
  "stage.noControls": {
    en: "This specimen has no live props.",
    de: "Dieses Exemplar hat keine live Props.",
  },
  "stage.a11y.role": { en: "Role", de: "Rolle" },
  "stage.a11y.hit": { en: "Hit area now", de: "Trefferfläche jetzt" },
  "stage.a11y.measure": {
    en: "measured on the stage",
    de: "auf der Bühne gemessen",
  },
  "stage.twin.hidden": {
    en: "Night twin (a copy for looking, not for tabbing)",
    de: "Nacht-Zwilling (zum Ansehen, nicht zum Tabben)",
  },
  "stage.twin.hidden@ld": {
    en: "Dark twin (a copy for looking, not for tabbing)",
    de: "Dunkel-Zwilling (zum Ansehen, nicht zum Tabben)",
  },

  // ── inspector / xray
  "insp.title": { en: "Inspector", de: "Inspektor" },
  "insp.hint": {
    en: "Inspect · true size · hover, focus or tap a part; tap again to unpin",
    de: "Untersuchen · echte Größe · fahr über ein Teil, fokussier es oder tipp es an; nochmal tippen löst es",
  },
  "insp.pinned": { en: "Pinned", de: "Angeheftet" },
  "insp.size": { en: "Size", de: "Größe" },
  "insp.padding": { en: "Padding", de: "Innenabstand" },
  "insp.radius": { en: "Radius", de: "Radius" },
  "insp.type": { en: "Type", de: "Schrift" },
  "insp.fill": { en: "Fill", de: "Fläche" },
  "insp.text": { en: "Text", de: "Text" },
  "insp.edge": { en: "Edge", de: "Kante" },
  "insp.shadow": { en: "Shadow", de: "Schatten" },
  "insp.contrast": { en: "Contrast", de: "Kontrast" },
  "insp.contrast.min": {
    en: "lowest over the surface",
    de: "niedrigster Wert über der Fläche",
  },
  "insp.derived": { en: "derived", de: "abgeleitet" },
  "insp.none": { en: "none", de: "keine" },
  "insp.from.class": {
    en: "from its utility class",
    de: "aus der Utility-Klasse",
  },

  // ── foundations
  "f.colour": { en: "Colour", de: "Farbe" },
  "f.duo": { en: "The duo", de: "Das Duo" },
  "f.type": { en: "Type & numbers", de: "Schrift & Zahlen" },
  "f.shape": { en: "Shape & depth", de: "Form & Tiefe" },
  "f.motion": { en: "Motion", de: "Bewegung" },
  "f.density": { en: "Density", de: "Dichte" },
  "f.icons": { en: "Icons & mark", de: "Icons & Marke" },
  "f.states": { en: "State grammar", de: "Zustandsgrammatik" },
  "icons.lede": {
    en: "One icon set, Lucide, drawn as line icons in the current ink: the {n} icons the kit uses today, the three sizes it draws them at, when an icon needs a label, and Aurora's own mark.",
    de: "Ein Icon-Set, Lucide, als Linien-Icons in der aktuellen Tinte: die {n} Icons, die das Kit heute nutzt, die drei Größen, in denen es sie zeichnet, wann ein Icon ein Label braucht, und Auroras eigenes Zeichen.",
  },
  "icons.set": { en: "The set in use", de: "Das Set im Einsatz" },
  "icons.set.why": {
    en: "Every icon a kit component imports, most used first. Import one icon per file (@lucide/svelte/icons/check); the barrel import fails ESLint. No other glyph source: no emoji, no Unicode marks, no inline SVG copies.",
    de: "Jedes Icon, das eine Kit-Komponente importiert, das meistgenutzte zuerst. Importiere ein Icon pro Datei (@lucide/svelte/icons/check); der Sammelimport scheitert an ESLint. Keine andere Glyphenquelle: keine Emoji, keine Unicode-Zeichen, keine kopierten Inline-SVGs.",
  },
  "icons.filter": { en: "Find an icon", de: "Icon finden" },
  "icons.filter.placeholder": { en: "arrow", de: "arrow" },
  "icons.count": { en: "{n} icons match", de: "{n} Icons passen" },
  "icons.none": {
    en: "No icon in use is called “{q}”.",
    de: "Kein genutztes Icon heißt „{q}“.",
  },
  "icons.uses": {
    en: "{n, plural, one {# use} other {# uses}}",
    de: "{n}× genutzt",
  },
  "icons.size": { en: "Three sizes", de: "Drei Größen" },
  "icons.size.why": {
    en: "Sizes are roles, not numbers picked per call site. The icon takes the current ink, so it follows its label, its state and the theme.",
    de: "Größen sind Rollen, keine Zahlen je Aufrufstelle. Das Icon nimmt die aktuelle Tinte, folgt also seinem Label, seinem Zustand und dem Thema.",
  },
  "icons.size.sm": {
    en: "Chips, badges and meta lines.",
    de: "Chips, Abzeichen und Meta-Zeilen.",
  },
  "icons.size.md": {
    en: "The default: buttons, rows and fields.",
    de: "Der Standard: Buttons, Zeilen und Felder.",
  },
  "icons.size.lg": {
    en: "Toolbars and empty states.",
    de: "Werkzeugleisten und leere Zustände.",
  },
  "icons.label": {
    en: "Beside a label, or alone",
    de: "Neben einem Label oder allein",
  },
  "icons.label.why": {
    en: "Beside a label an icon is decoration: aria-hidden, the label names the action. Alone it is the whole control, so it needs an aria-label that names the action and the thing, and a 44 px hit area.",
    de: "Neben einem Label ist ein Icon Schmuck: aria-hidden, das Label nennt die Aktion. Allein ist es die ganze Bedienung, braucht also ein aria-label, das Aktion und Gegenstand nennt, und 44 px Trefferfläche.",
  },
  "icons.label.with": {
    en: "With a label: the icon is aria-hidden.",
    de: "Mit Label: das Icon ist aria-hidden.",
  },
  "icons.label.alone": {
    en: 'Alone: Button size="icon" gives the 44 px hit area; aria-label="Beleg entfernen" names it.',
    de: 'Allein: Button size="icon" gibt die 44 px Trefferfläche; aria-label="Beleg entfernen" benennt ihn.',
  },
  "icons.mark": { en: "Aurora's mark", de: "Auroras Zeichen" },
  "icons.mark.why": {
    en: "Three arcs from one baseline: the core and the two layers built on it. It belongs to the design system, so every brand theme shows the same mark in the current ink; an app's own logo stays with its brand theme.",
    de: "Drei Bögen aus einer Grundlinie: der Kern und die zwei Schichten darauf. Es gehört dem Design-System, also zeigt jedes Markenthema dasselbe Zeichen in der aktuellen Tinte; das eigene Logo einer App bleibt bei ihrem Markenthema.",
  },
  "f.a11y": { en: "Accessibility", de: "Barrierefreiheit" },
  "f.chapter": { en: "Chapter {n}", de: "Kapitel {n}" },
  "f.next": { en: "Next: {name}", de: "Weiter: {name}" },
  "f.doctrine": {
    en: "Where older doctrine disagrees",
    de: "Wo ältere Doktrin widerspricht",
  },
  "f.proposed": { en: "Proposed", de: "Vorschlag" },
  "f.proposedBy": { en: "Proposed · {id}", de: "Vorschlag · {id}" },
  "f.proposedPlain": {
    en: "Proposed, not in the kit yet",
    de: "Vorschlag, noch nicht im Kit",
  },
  "f.decided": { en: "Decided {date} · {id}", de: "Entschieden {date} · {id}" },
  "f.planned.body": {
    en: "The live chapters:",
    de: "Die Kapitel, die schon live sind:",
  },
  "f.planned.icons": {
    en: "It will show the one icon set (lucide), the sizes and stroke the kit draws it at, when an icon carries a label and when it stands alone, and the brand mark.",
    de: "Es wird das eine Icon-Set (lucide) zeigen, in welchen Größen und Strichstärken das Kit es zeichnet, wann ein Icon ein Label trägt und wann es allein steht, und das Markenzeichen.",
  },
  "f.planned.states": {
    en: "It will show every interactive state side by side on real components: rest, hover, focus, pressed, disabled, loading, invalid, and focus with invalid together.",
    de: "Es wird jeden Bedienzustand nebeneinander an echten Komponenten zeigen: Ruhe, Hover, Fokus, gedrückt, deaktiviert, lädt, ungültig, und Fokus mit ungültig zusammen.",
  },
  "f.planned.a11y": {
    en: "It will show what the kit guarantees: contrast floors, 44 px touch targets, the focus ring, forced colours, reduced motion and the keyboard map, each with the test that holds it.",
    de: "Es wird zeigen, was das Kit zusagt: Kontrast-Untergrenzen, 44 px große Tippflächen, den Fokusring, erzwungene Farben, reduzierte Bewegung und die Tastenbelegung, jeweils mit dem Test, der es festhält.",
  },
  "f.planned.docs": {
    en: "Open the Handbook page",
    de: "Die Handbuch-Seite öffnen",
  },
  "f.tested": { en: "tested · {f}:1", de: "getestet · {f}:1" },
  "f.tested.title": {
    en: "Pinned by the contrast guard, held to a {f}:1 floor",
    de: "Vom Kontrast-Wächter festgehalten, an einer Latte von {f}:1",
  },
  "f.below": { en: "below its {f}:1 floor", de: "unter der {f}:1-Latte" },
  "f.untested": {
    en: "measured live",
    de: "live gemessen",
  },
  "f.line": { en: "aurora.css:{n}", de: "aurora.css:{n}" },
  "f.decimal": {
    en: ".",
    de: ",",
  },

  // colour page
  "colour.lede": {
    en: "Aurora spends colour by job, not by hue, and each job belongs to a layer. The core owns ink, severity and surfaces; the brand theme owns the one action colour; the product owns money kinds and the four {sph} (tax spheres). Every track says which it is. Every chip is resolved live from the stylesheet and measured just now, in both themes: Day and Night, which the app calls {tag} and {nacht}. Switch the brand in the top bar: core and brand tracks re-theme, product tracks stay.",
    de: "Aurora verteilt Farbe nach Aufgabe, nicht nach Farbton, und jede Aufgabe gehört zu einer Schicht. Der Kern besitzt Tinte, Dringlichkeit und Flächen, das Markenthema die eine Handlungsfarbe, das Produkt die Geldarten und die vier {sph}. Jede Spur sagt, welche sie ist. Jeder Chip wird live aus dem Stylesheet aufgelöst und gerade eben gemessen, in beiden Themen: {tag} und {nacht}. Wechsle oben die Marke: Kern- und Markenspuren ändern sich, Produktspuren bleiben.",
  },
  "colour.lede@ld": {
    en: "Aurora spends colour by job, not by hue, and each job belongs to a layer. The core owns ink, severity and surfaces; the brand theme owns the one action colour; the product owns money kinds and the four {sph} (tax spheres). Every track says which it is. Every chip is resolved live from the stylesheet and measured just now, in both themes: Light and Dark, which the app calls {tag} and {nacht}. Switch the brand in the top bar: core and brand tracks re-theme, product tracks stay.",
    de: "Aurora verteilt Farbe nach Aufgabe, nicht nach Farbton, und jede Aufgabe gehört zu einer Schicht. Der Kern besitzt Tinte, Dringlichkeit und Flächen, das Markenthema die eine Handlungsfarbe, das Produkt die Geldarten und die vier {sph}. Jede Spur sagt, welche sie ist. Jeder Chip wird live aus dem Stylesheet aufgelöst und gerade eben gemessen, in beiden Themen: Hell und Dunkel, in der App {tag} und {nacht}. Wechsle oben die Marke: Kern- und Markenspuren ändern sich, Produktspuren bleiben.",
  },
  "colour.lede.one": {
    en: "Aurora spends colour by job, not by hue, and each job belongs to a layer. The core owns ink, severity and surfaces; the brand theme owns the one action colour; the product owns money kinds and the four {sph} (tax spheres). Every track says which it is. Every chip is resolved live from the stylesheet and measured just now, in both themes: Day and Night, which the app calls {tag} and {nacht}. Aurora's default brand is the one brand theme today, so the brand track wears its pink.",
    de: "Aurora verteilt Farbe nach Aufgabe, nicht nach Farbton, und jede Aufgabe gehört zu einer Schicht. Der Kern besitzt Tinte, Dringlichkeit und Flächen, das Markenthema die eine Handlungsfarbe, das Produkt die Geldarten und die vier {sph}. Jede Spur sagt, welche sie ist. Jeder Chip wird live aus dem Stylesheet aufgelöst und gerade eben gemessen, in beiden Themen: {tag} und {nacht}. Auroras Standardmarke ist heute das einzige Markenthema, also trägt die Markenspur ihr Pink.",
  },
  "colour.lede.one@ld": {
    en: "Aurora spends colour by job, not by hue, and each job belongs to a layer. The core owns ink, severity and surfaces; the brand theme owns the one action colour; the product owns money kinds and the four {sph} (tax spheres). Every track says which it is. Every chip is resolved live from the stylesheet and measured just now, in both themes: Light and Dark, which the app calls {tag} and {nacht}. Aurora's default brand is the one brand theme today, so the brand track wears its pink.",
    de: "Aurora verteilt Farbe nach Aufgabe, nicht nach Farbton, und jede Aufgabe gehört zu einer Schicht. Der Kern besitzt Tinte, Dringlichkeit und Flächen, das Markenthema die eine Handlungsfarbe, das Produkt die Geldarten und die vier {sph}. Jede Spur sagt, welche sie ist. Jeder Chip wird live aus dem Stylesheet aufgelöst und gerade eben gemessen, in beiden Themen: Hell und Dunkel, in der App {tag} und {nacht}. Auroras Standardmarke ist heute das einzige Markenthema, also trägt die Markenspur ihr Pink.",
  },
  "colour.proof.note": {
    en: "A chip says tested when the contrast guard pins the same pair in that theme, with the floor it is held to. Measured live means the guard has no row for that pair; the ratio is still read from the tokens just now.",
    de: "Ein Chip sagt getestet, wenn der Kontrast-Wächter dasselbe Paar in diesem Thema festhält, mit der Latte, an der er es misst. Live gemessen heißt, der Wächter hat für das Paar keine Zeile; das Verhältnis wird trotzdem gerade eben aus den Tokens gelesen.",
  },
  "colour.ink": { en: "Ink", de: "Tinte" },
  "colour.ink.why": {
    en: "The inks on the card, darkest first. The lightest is for glyphs that steer, never for words.",
    de: "Die Tinten auf der Karte, die dunkelste zuerst. Die hellste ist für steuernde Glyphen, nie für Worte.",
  },
  "colour.pink": {
    en: "Action colour budget",
    de: "Budget der Handlungsfarbe",
  },
  "colour.pink.why": {
    en: "The brand's one loud colour (pink in Aurora's default brand), one swatch per job, sized to its budget: the action gets a double cell, every other job a single one. No status wears it: the action Freigeben does, and the Freigegeben chip after it is a plain in-the-pipeline chip.",
    de: "Die eine laute Farbe der Marke (Pink in Auroras Standardmarke), ein Feld pro Aufgabe, nach Budget bemessen: die Handlung bekommt eine doppelte Zelle, jede andere Aufgabe eine einfache. Kein Status trägt sie: die Handlung Freigeben schon, der Chip Freigegeben danach ist ein schlichter Unterwegs-Chip.",
  },
  "colour.money": { en: "Money kinds", de: "Geldarten" },
  "colour.money.why": {
    en: "Income, expense and donation each keep a colour, set on their own tints as the app's chips set them; income as running text sits on the card. Open is lavender as text and --neutral-open as a mark, which clears 3:1 on the card and on muted rows. Overdue is not a money colour: it is amber, the Warn of the Severity track.",
    de: "Einnahme, Ausgabe und Spende behalten je eine Farbe, auf ihrem eigenen Ton, wie die Chips der App sie setzen; Einnahme als Fließtext steht auf der Karte. Offen ist als Text Lavendel und als Markierung --neutral-open, das 3:1 auf der Karte und auf gedämpften Zeilen schafft. Überfällig ist keine Geldfarbe: es ist Bernstein, die Warnung der Spur Dringlichkeit.",
  },
  "colour.severity": { en: "Severity", de: "Dringlichkeit" },
  "colour.severity.why": {
    en: "Levels of urgency. Amber means a human must act, overdue included; red is for hard failures only; info is a real blue, clear of every Sphäre. Warnings never borrow the brand. As a mark, amber takes --sev-warn-accent, which clears 3:1 on the card and on muted rows.",
    de: "Stufen der Dringlichkeit. Bernstein heißt, ein Mensch muss handeln, überfällig eingeschlossen; Rot nur für harte Fehler; Info ist ein echtes Blau, klar getrennt von jeder Sphäre. Warnungen borgen nie die Marke. Als Markierung nimmt Bernstein --sev-warn-accent, das 3:1 auf der Karte und auf gedämpften Zeilen schafft.",
  },
  "colour.spheres": { en: "Sphären", de: "Sphären" },
  "colour.spheres.why": {
    en: "The four tax spheres: readable as text on their own tint, and as series marks on the card, where charts and dots draw them. The chips below show each one against the card; how far each pair stays apart is held by the theme's contrast test: at least 0.15 ΔE in OKLab in both themes, and 0.12 under protan, deutan and tritan simulation (the dataviz guide in the Handbook lists every pair).",
    de: "Die vier Steuersphären: als Text auf ihrem eigenen Ton lesbar und als Reihenmarke auf der Karte, wo Diagramme und Punkte sie zeichnen. Die Chips unten zeigen jede gegen die Karte; wie weit jedes Paar auseinander bleibt, hält der Kontrasttest des Themas fest: mindestens 0,15 ΔE in OKLab in beiden Themen und 0,12 unter Protan-, Deutan- und Tritan-Simulation (der Dataviz-Leitfaden im Handbuch listet jedes Paar).",
  },
  "colour.surfaces": { en: "Surfaces", de: "Flächen" },
  "colour.surfaces.why": {
    en: "The page, the card, the popover and the neutral ground the stages stand on.",
    de: "Die Seite, die Karte, das Popover und der neutrale Grund, auf dem die Bühnen stehen.",
  },
  "duo.source": {
    en: "aurora.css:{n} · the Character section",
    de: "aurora.css:{n} · Abschnitt Character",
  },
  "colour.on": { en: "on", de: "auf" },
  "colour.doctrine": {
    en: "Aurora was first specified as light-only. The code has shipped Night since; the code wins.",
    de: "Aurora war zuerst nur hell vorgesehen. Der Code hat seitdem Nacht ausgeliefert; der Code gewinnt.",
  },
  "colour.doctrine@ld": {
    en: "Aurora was first specified as light-only. The code has shipped Dark since; the code wins.",
    de: "Aurora war zuerst nur hell vorgesehen. Der Code hat seitdem Dunkel ausgeliefert; der Code gewinnt.",
  },

  // duo page
  "duo.lede": {
    en: "The primary action is a gradient twice as wide as the button. Hover moves its position; it never lightens. Plum and pink were built at the same lightness, so white text measures the same everywhere along the surface. The contrast cannot wobble, by construction.",
    de: "Die Haupthandlung ist ein Verlauf, doppelt so breit wie der Knopf. Hover verschiebt seine Position; er hellt nie auf. Plum und Pink haben dieselbe Helligkeit, also misst weißer Text überall auf der Fläche gleich. Der Kontrast kann nicht wackeln, per Konstruktion.",
  },
  "duo.loupe.p1": {
    en: "Drag the window along the 200 % surface, or just scroll: the magnified button shows exactly what a hover shows at that position.",
    de: "Zieh das Fenster über die 200-%-Fläche, oder scroll einfach: der vergrößerte Knopf zeigt genau, was ein Hover an dieser Stelle zeigt.",
  },
  "duo.loupe.p2": {
    en: "The ink line is the white label's contrast, measured from the live tokens: flat. The blue line is what most kits do: fade the pink on hover. By Day it sinks below AA; by Night the same fade darkens the pink instead, so it passes, but the contrast still drifts with every pixel of the hover.",
    de: "Die Tintenlinie ist der Kontrast des weißen Labels, aus den Live-Tokens gemessen: flach. Die blaue Linie ist, was die meisten Kits tun: das Pink beim Hover ausblenden. Bei Tag sinkt es unter AA; bei Nacht dunkelt dasselbe Ausblenden das Pink ab, also besteht es, aber der Kontrast wandert mit jedem Pixel des Hovers.",
  },
  "duo.loupe.p2@ld": {
    en: "The ink line is the white label's contrast, measured from the live tokens: flat. The blue line is what most kits do: fade the pink on hover. In Light it sinks below AA; in Dark the same fade darkens the pink instead, so it passes, but the contrast still drifts with every pixel of the hover.",
    de: "Die Tintenlinie ist der Kontrast des weißen Labels, aus den Live-Tokens gemessen: flach. Die blaue Linie ist, was die meisten Kits tun: das Pink beim Hover ausblenden. In Hell sinkt es unter AA; in Dunkel dunkelt dasselbe Ausblenden das Pink ab, also besteht es, aber der Kontrast wandert mit jedem Pixel des Hovers.",
  },
  "duo.loupe": { en: "The loupe", de: "Die Lupe" },
  "duo.scrub": { en: "Hover position", de: "Hover-Position" },
  "duo.scrub.hint": {
    en: "Drag, or use the arrow keys",
    de: "Ziehen oder Pfeiltasten",
  },
  "duo.lightness": {
    en: "OKLab lightness along the surface",
    de: "OKLab-Helligkeit entlang der Fläche",
  },
  "duo.whiteLabel": {
    en: "White label, measured",
    de: "Weißes Label, gemessen",
  },
  "duo.window": {
    en: "What the button shows at this position",
    de: "Was der Knopf an dieser Position zeigt",
  },
  "duo.counter": {
    en: "A typical fade-on-hover",
    de: "Ein typisches Ausblenden beim Hover",
  },
  "duo.counter.note": {
    en: "bg-primary-strong/85: fades the pink toward the card behind it.",
    de: "bg-primary-strong/85: blendet das Pink zur Karte dahinter aus.",
  },
  "duo.counter.worst": {
    en: "drops to {r}:1 at {at} % · below AA",
    de: "fällt auf {r}:1 bei {at} % · unter AA",
  },
  "duo.counter.atWorst": {
    en: "this is its low point · below AA",
    de: "das ist sein Tiefpunkt · unter AA",
  },
  "duo.counter.drift": {
    en: "drifts {lo}–{hi}:1 · the label changes as you hover",
    de: "wandert {lo}–{hi}:1 · das Label ändert sich beim Hover",
  },
  "duo.aa": { en: "AA 4.5:1", de: "AA 4,5:1" },
  "duo.flat": { en: "flat", de: "flach" },
  "duo.allAlong": {
    en: "{r} at every position",
    de: "{r} an jeder Stelle",
  },
  "duo.okl": {
    en: "OKLab lightness",
    de: "OKLab-Helligkeit",
  },
  "duo.decision": {
    en: "{ship} ships · {alt} is the alternative",
    de: "{ship} ist ausgeliefert · {alt} ist die Alternative",
  },
  "duo.decision.lede": {
    en: "How far hover moves the surface is one token, --c-duo-shift. {ship} ({sp}) ships; {alt} ({ap}) is the open alternative. Each pair shows the button at rest and as a hover paints it, so the difference reads without a mouse.",
    de: "Wie weit Hover die Fläche verschiebt, ist ein Token: --c-duo-shift. {ship} ({sp}) ist ausgeliefert; {alt} ({ap}) ist die offene Alternative. Jedes Paar zeigt den Knopf in Ruhe und so, wie ein Hover ihn malt, also liest sich der Unterschied auch ohne Maus.",
  },
  "duo.breathe.name": { en: "Breathe", de: "Atmen" },
  "duo.swap.name": { en: "Swap", de: "Tausch" },

  "duo.breathe": { en: "Breathe · 50 %", de: "Atmen · 50 %" },
  "duo.breathe.note": {
    en: "The plum stays left and the surface moves to the middle. Calmer; a frozen screenshot does not lie.",
    de: "Der Plum bleibt links, die Fläche rückt zur Mitte. Ruhiger; ein eingefrorener Screenshot lügt nicht.",
  },
  "duo.swap": { en: "Swap · 100 %", de: "Tausch · 100 %" },
  "duo.swap.note": {
    en: "The plum travels to the other side. Livelier, but rest and hover look like two different buttons.",
    de: "Der Plum wandert auf die andere Seite. Lebendiger, aber Ruhe und Hover wirken wie zwei Knöpfe.",
  },
  "duo.rest": {
    en: "At rest",
    de: "In Ruhe",
  },
  "duo.hover": {
    en: "Hover",
    de: "Hover",
  },
  "duo.shipped": {
    en: "Ships today",
    de: "Heute ausgeliefert",
  },
  "duo.tokens": { en: "Made of", de: "Gebaut aus" },

  // type page
  "type.lede": {
    en: "One family, Inter Variable, and numbers treated as first-class citizens: tabular figures, a real minus sign, integer cents underneath, and a gap that never breaks before € and %, printed by the one formatter in the UI and in charts alike.",
    de: "Eine Familie, Inter Variable, und Zahlen als Bürger erster Klasse: Tabellenziffern, ein echtes Minus, ganze Cent darunter und ein Abstand vor € und %, der nie umbricht, gesetzt vom einen Formatierer in der Oberfläche wie in Diagrammen.",
  },
  "type.lede.hair": {
    en: "One family, Inter Variable, and numbers treated as first-class citizens: tabular figures, a real minus sign, integer cents underneath, and a hairline before € and % from the one formatter, in the UI and in charts alike.",
    de: "Eine Familie, Inter Variable, und Zahlen als Bürger erster Klasse: Tabellenziffern, ein echtes Minus, ganze Cent darunter und ein Haarstrich vor € und % aus dem einen Formatierer, in der Oberfläche wie in Diagrammen.",
  },
  "type.ramp": {
    en: "Type ramp: the {n} roles",
    de: "Schriftstufen: die {n} Rollen",
  },
  "type.ramp.note": {
    en: "Each row is a type role from the kit's stylesheet, read from its token as this page renders: size, line height and tracking. A component names the role (text-meta, text-title), never a size, and 11 px is the floor. Figure XL steps down on narrow screens, so its reading follows your window.",
    de: "Jede Zeile ist eine Schriftrolle aus dem Stylesheet des Kits, aus ihrem Token gelesen, während diese Seite rendert: Größe, Zeilenhöhe und Laufweite. Eine Komponente nennt die Rolle (text-meta, text-title), nie eine Größe, und 11 px ist die Untergrenze. Zahl XL wird auf schmalen Bildschirmen kleiner, also folgt ihr Wert deinem Fenster.",
  },
  "type.axis": { en: "Weight axis", de: "Gewichtsachse" },
  "type.axis.label": { en: "Weight", de: "Gewicht" },
  "type.axis.note": {
    en: "Inter Variable · wght 100⁠–⁠900. The kit uses four of these weights: 400, 500, 600 and 700. The marks under the slider set them.",
    de: "Inter Variable · wght 100⁠–⁠900. Das Kit nutzt vier dieser Gewichte: 400, 500, 600 und 700. Die Marken unter dem Regler setzen sie.",
  },
  "type.ruler": { en: "The money ruler", de: "Das Geld-Lineal" },
  "type.ruler.lede": {
    en: "Type an amount. It is stored as integer cents and set with formatMoney.",
    de: "Tipp einen Betrag. Er wird als ganze Cent gespeichert und mit formatMoney gesetzt.",
  },
  "type.ruler.input": { en: "Amount in euros", de: "Betrag in Euro" },
  "type.ruler.cents": { en: "Stored as", de: "Gespeichert als" },
  "type.ruler.set": { en: "Set as", de: "Gesetzt als" },
  "type.ruler.tabular": { en: "Tabular figures", de: "Tabellenziffern" },
  "type.ruler.tabular.note": {
    en: "Switch them off and the ledger column wobbles.",
    de: "Schalt sie aus, und die Buchungsspalte wackelt.",
  },
  "type.ruler.minus": {
    en: "U+2212 minus, not a hyphen",
    de: "U+2212-Minus, kein Bindestrich",
  },
  "type.ruler.gap": {
    en: "{cp} before €: the unit never wraps away",
    de: "{cp} vor €: die Einheit bricht nie ab",
  },
  "type.ruler.centsValue": { en: "{n} ct", de: "{n} ct" },
  "type.gap": { en: "The gap before € and %", de: "Der Abstand vor € und %" },
  "type.gap.rule": {
    en: 'The rule: one hairline, U+2009 THIN SPACE followed by U+2060 WORD JOINER, before € and before %, printed by the one formatter for the UI and for charts. The joiner keeps a line from breaking between the figure and its unit. A channel that cannot carry it (clipboard, CSV, plain-text mail, a WinAnsi PDF face) asks for U+00A0 out loud with channel: "text".',
    de: 'Die Regel: ein Haarstrich, U+2009 THIN SPACE gefolgt von U+2060 WORD JOINER, vor € und vor %, gesetzt vom einen Formatierer für Oberfläche und Diagramme. Der Joiner verhindert einen Umbruch zwischen Zahl und Einheit. Ein Kanal, der ihn nicht tragen kann (Zwischenablage, CSV, Text-Mail, eine WinAnsi-PDF-Schrift), verlangt U+00A0 ausdrücklich mit channel: "text".',
  },
  "type.gap.rule.main": {
    en: "The rule: a no-break space, U+00A0, before € and before %, printed by formatMoney and the chart formatters, the de-DE way (12,50 €). It never lets a line break between the figure and its unit, and it survives every channel: clipboard, CSV, mail and PDF.",
    de: "Die Regel: ein geschütztes Leerzeichen, U+00A0, vor € und vor %, gesetzt von formatMoney und den Diagramm-Formatierern, wie de-DE es will (12,50 €). Zwischen Zahl und Einheit bricht nie eine Zeile, und es übersteht jeden Kanal: Zwischenablage, CSV, Mail und PDF.",
  },
  "type.gap.proposal": {
    en: "A hairline (U+2009 THIN SPACE + U+2060 WORD JOINER), a third of the gap. It would ship app-wide first (formatters, charts, mail, PDFs, every test that pins U+00A0) and only then become the rule here.",
    de: "Ein Haarstrich (U+2009 THIN SPACE + U+2060 WORD JOINER), ein Drittel des Abstands. Er käme zuerst in der ganzen App (Formatierer, Diagramme, Mail, PDFs, jeder Test, der U+00A0 festhält) und erst dann hier als Regel.",
  },
  "type.gap.hair": { en: "Hairline · the rule", de: "Haarstrich · die Regel" },
  "type.gap.hair.proposed": {
    en: "Hairline · proposed",
    de: "Haarstrich · Vorschlag",
  },
  "type.gap.nbsp": {
    en: "No-break space · text channel only",
    de: "Geschütztes Leerzeichen · nur Text-Kanal",
  },
  "type.gap.nbsp.rule": {
    en: "No-break space · the rule",
    de: "Geschütztes Leerzeichen · die Regel",
  },
  "type.gap.space": {
    en: "Plain space · never",
    de: "Normales Leerzeichen · nie",
  },
  "type.gap.measured": { en: "measured: {cp}", de: "gemessen: {cp}" },
  "type.gap.decided": {
    en: "In force on this build: formatMoney and the chart formatters already print it here, and the rest of the app follows before it becomes the rule everywhere.",
    de: "In diesem Stand in Kraft: formatMoney und die Diagramm-Formatierer setzen ihn hier schon, und der Rest der App zieht nach, bevor er überall die Regel wird.",
  },
  "type.ruler.yours": { en: "Your entry", de: "Deine Eingabe" },
  "type.ruler.invalid": {
    en: "Not an amount yet. Try 23,80 or −1.234,5, up to 999.999.999,99.",
    de: "Noch kein Betrag. Versuch 23,80 oder −1.234,5, bis 999.999.999,99.",
  },
  "type.dates": { en: "Dates", de: "Daten" },
  "type.dates.lede": {
    en: "Europe/Berlin, German order, always with the year where a year could be misread.",
    de: "Europe/Berlin, deutsche Reihenfolge, immer mit Jahr, wo ein Jahr missverstanden werden könnte.",
  },
  "type.dates.short": {
    en: "Short date",
    de: "Kurzes Datum",
  },
  "type.dates.medium": {
    en: "Date with month",
    de: "Datum mit Monat",
  },
  "type.dates.weekday": {
    en: "Weekday",
    de: "Wochentag",
  },
  "type.dates.time": {
    en: "Time",
    de: "Uhrzeit",
  },

  // shape page
  "shape.lede": {
    en: "Four corner roles, each with one job: inner for chips and wells, control for buttons and fields, surface for cards and sheets, stage for the one public stage card. A corner inside a padded surface is the outer one minus the padding. Surfaces lift on four altitude levels, with a plum shadow in Light and a lighter surface in Dark, never a grey one.",
    de: "Vier Eckenrollen, jede mit einer Aufgabe: inner für Chips und Mulden, control für Knöpfe und Felder, surface für Karten und Sheets, stage für die eine öffentliche Bühnenkarte. Eine Ecke in einer gepolsterten Fläche ist die äußere minus den Abstand. Flächen heben sich auf vier Höhenstufen, in Hell mit Plum-Schatten, in Dunkel mit hellerer Fläche, nie mit grauem Schatten.",
  },
  "shape.radius": {
    en: "Radius roles, drawn as rulers",
    de: "Radius-Rollen, als Lineal gezeichnet",
  },
  "shape.radius.note": {
    en: "Each value is the border-radius a probe element computes right now with that class. The older Tailwind names point at the roles, so retuning a role moves every call site; an alias that drifts from its role turns red.",
    de: "Jeder Wert ist der border-radius, den ein Probe-Element mit dieser Klasse gerade berechnet. Die älteren Tailwind-Namen zeigen auf die Rollen, also verschiebt eine neu gestimmte Rolle jede Verwendung; ein Alias, der von seiner Rolle abweicht, wird rot.",
  },
  "shape.drawn": {
    en: "Corners drawn at 2×.",
    de: "Ecken in doppelter Größe gezeichnet.",
  },
  "shape.aliases": {
    en: "also",
    de: "auch",
  },
  "shape.use.inner": {
    en: "chips, tags, a well inside a control",
    de: "Chips, Tags, eine Mulde in einem Bedienelement",
  },
  "shape.use.control": {
    en: "buttons, fields, pills, rows",
    de: "Knöpfe, Felder, Pillen, Zeilen",
  },
  "shape.use.surface": {
    en: "cards, sheets, popovers, dialogs",
    de: "Karten, Sheets, Popover, Dialoge",
  },
  "shape.use.stage": {
    en: "the one public stage card",
    de: "die eine öffentliche Bühnenkarte",
  },
  "shape.md": {
    en: "is for nested corners only; new code writes rounded-nested.",
    de: "ist nur für verschachtelte Ecken; neuer Code schreibt rounded-nested.",
  },
  "shape.nesting": {
    en: "Concentric nesting",
    de: "Konzentrisches Verschachteln",
  },
  "shape.nesting.lede": {
    en: "The inner corner is the outer corner minus the padding, never below 4 px; once the padding exceeds the outer radius it is the control radius. rounded-nested computes it from --nest-outer and --nest-pad on the parent. Move either slider and the inner corner follows.",
    de: "Die innere Ecke ist die äußere minus den Abstand, nie unter 4 px; ist der Abstand größer als der äußere Radius, gilt der Radius der Bedienelemente. rounded-nested rechnet sie aus --nest-outer und --nest-pad am Elternteil. Verschieb einen Regler, die innere Ecke folgt.",
  },
  "shape.nesting.outer": { en: "Outer radius", de: "Äußerer Radius" },
  "shape.nesting.pad": { en: "Padding", de: "Abstand" },
  "shape.altitude": { en: "Altitude", de: "Höhe" },
  "shape.altitude.lede": {
    en: "Four levels, one job each. By day the depth is the drop, a shadow that carries the plum hue; a grey one on the violet ground reads as dirt.",
    de: "Vier Stufen, je eine Aufgabe. Bei Tag ist die Tiefe der Schatten, und er trägt den Plum-Ton; ein grauer auf dem violetten Grund liest sich wie Schmutz.",
  },
  "shape.altitude.lede@ld": {
    en: "Four levels, one job each. In Light the depth is the drop, a shadow that carries the plum hue; a grey one on the violet ground reads as dirt.",
    de: "Vier Stufen, je eine Aufgabe. In Hell ist die Tiefe der Schatten, und er trägt den Plum-Ton; ein grauer auf dem violetten Grund liest sich wie Schmutz.",
  },
  "shape.altitude.night": {
    en: "By night a shadow barely shows on the near-black page, so each level also lifts its own surface and grades its top highlight. The grey shadow drops both, and the four levels go flat.",
    de: "Bei Nacht sieht man auf der fast schwarzen Seite kaum einen Schatten, also hebt jede Stufe auch ihre eigene Fläche an und stuft ihr Licht an der Oberkante. Der graue Schatten verliert beides, und die vier Stufen werden flach.",
  },
  "shape.altitude.night@ld": {
    en: "In Dark a shadow barely shows on the near-black page, so each level also lifts its own surface and grades its top highlight. The grey shadow drops both, and the four levels go flat.",
    de: "In Dunkel sieht man auf der fast schwarzen Seite kaum einen Schatten, also hebt jede Stufe auch ihre eigene Fläche an und stuft ihr Licht an der Oberkante. Der graue Schatten verliert beides, und die vier Stufen werden flach.",
  },
  "shape.level": {
    en: "Level {n}",
    de: "Stufe {n}",
  },
  "shape.elev.1": {
    en: "resting cards",
    de: "ruhende Karten",
  },
  "shape.elev.2": {
    en: "a card on hover, the sticky bar",
    de: "eine Karte beim Hover, die feste Leiste",
  },
  "shape.elev.3": {
    en: "popovers and menus",
    de: "Popover und Menüs",
  },
  "shape.elev.4": {
    en: "dialogs and sheets",
    de: "Dialoge und Sheets",
  },
  "shape.forbidden": {
    en: "Show the forbidden grey shadow",
    de: "Den verbotenen grauen Schatten zeigen",
  },
  "shape.wrong": {
    en: "grey drop, no surface step",
    de: "grauer Schatten, keine Flächenstufe",
  },
  "shape.doctrine": {
    en: "Older radius numbers and the --radius multiplier ladder (sm 0.6×, 2xl 1.8×, 3xl 2.2×) are retired: the four radius roles in foundations.css and the alias map in app.css are what renders (DESIGN.md, Shape).",
    de: "Ältere Radius-Zahlen und die --radius-Multiplikator-Leiter (sm 0,6×, 2xl 1,8×, 3xl 2,2×) sind abgelöst: gerendert werden die vier Radius-Rollen aus foundations.css und die Alias-Tabelle aus app.css (DESIGN.md, Shape).",
  },

  // motion page
  "motion.lede": {
    en: "Aurora moves little and on purpose. One ladder of {d} durations and {c} curves; every transition in the core reads one of them, and exit is faster than entrance. Dialogs and sheets arrive on one interruptible spring and leave on one short exit. Under reduced motion nothing travels: surfaces fade over the same durations, and every demo here waits for Play.",
    de: "Aurora bewegt sich wenig und mit Absicht. Eine Leiter aus {d} Dauern und {c} Kurven; jede Transition im Kern liest eine davon, und Abgang ist schneller als Auftritt. Dialoge und Sheets kommen auf einer unterbrechbaren Feder und gehen mit einem kurzen Abgang. Bei reduzierter Bewegung reist nichts: Flächen blenden über dieselben Dauern, und jede Demo hier wartet auf Abspielen.",
  },
  "motion.curve": {
    en: "The working curve",
    de: "Die Arbeitskurve",
  },
  "motion.curve.note": {
    en: "Pick a curve and a duration from the ladder; both are read from motion.css as this page renders. --ease-out on --dur-fast is the default for everything; the other steps have one job each.",
    de: "Wähl eine Kurve und eine Dauer aus der Leiter; beide werden aus motion.css gelesen, während diese Seite rendert. --ease-out auf --dur-fast ist der Standard für alles; die anderen Stufen haben je eine Aufgabe.",
  },
  "motion.pick.curve": {
    en: "Curve",
    de: "Kurve",
  },
  "motion.pick.dur": {
    en: "Duration",
    de: "Dauer",
  },
  "motion.use.out": {
    en: "the default for everything",
    de: "der Standard für alles",
  },
  "motion.use.expo": {
    en: "a long arrival that must not overshoot: a reveal, a layout change",
    de: "ein langer Auftritt, der nicht überschwingen darf: ein Aufklappen, ein Layoutwechsel",
  },
  "motion.use.exit": {
    en: "leaving: starts slow, ends at full speed",
    de: "Abgang: beginnt langsam, endet mit voller Geschwindigkeit",
  },
  "motion.use.instant": {
    en: "press, toggle, a colour flip",
    de: "Druck, Umschalten, ein Farbwechsel",
  },
  "motion.use.fast": {
    en: "hover, focus, small fades, every exit",
    de: "Hover, Fokus, kleine Überblendungen, jeder Abgang",
  },
  "motion.use.base": {
    en: "a routine state change: expand, swap, slide in",
    de: "ein normaler Zustandswechsel: aufklappen, tauschen, hereingleiten",
  },
  "motion.use.slow": {
    en: "a layout change or a reveal",
    de: "ein Layoutwechsel oder ein Aufdecken",
  },
  "motion.use.overlay": {
    en: "the one entrance of every dialog and sheet",
    de: "der eine Auftritt jedes Dialogs und Sheets",
  },
  "motion.sheets": {
    en: "Sheet in, sheet out",
    de: "Sheet rein, Sheet raus",
  },
  "motion.sheets.p1": {
    en: "Every dialog and sheet arrives on the house spring: --ease-spring over --dur-overlay, settled by 380 ms without a bounce. It leaves on --ease-exit over --dur-fast, 150 ms that start slow and end at full speed. The overshoot variant is retired; the spring is the one arrival.",
    de: "Jeder Dialog und jedes Sheet kommt auf der Hausfeder an: --ease-spring über --dur-overlay, bei 380 ms in Ruhe und ohne Nachfedern. Es geht mit --ease-exit über --dur-fast, 150 ms, die langsam beginnen und mit voller Geschwindigkeit enden. Die Überschwing-Variante ist abgeschafft; die Feder ist der eine Auftritt.",
  },
  "motion.sheets.p2": {
    en: "Both run as transitions, so a close during the open turns around from wherever the sheet is, and is faster in proportion to the way left. Under reduced motion the sheet fades instead of travelling, over the same durations. These sheets are the kit's own overlay-motion classes; the dots on the plot are measured from them as they move.",
    de: "Beide laufen als Transitions, also kehrt ein Schließen während des Öffnens dort um, wo das Sheet gerade ist, und ist um so viel kürzer, wie Weg fehlt. Bei reduzierter Bewegung blendet das Sheet, statt zu reisen, über dieselben Dauern. Diese Sheets sind die overlay-motion-Klassen des Kits; die Punkte im Plot sind an ihnen gemessen, während sie sich bewegen.",
  },
  "motion.open": { en: "Open", de: "Öffnen" },
  "motion.close": { en: "Close", de: "Schließen" },
  "motion.interrupt": {
    en: "Close at 40 %",
    de: "Bei 40 % schließen",
  },
  "motion.quarter": { en: "25 % speed", de: "25 % Tempo" },
  "motion.plot": {
    en: "Progress over time. Lines: the specified curves. Dots: the live sheets, measured.",
    de: "Fortschritt über die Zeit. Linien: die spezifizierten Kurven. Punkte: die echten Sheets, gemessen.",
  },
  "motion.exitLine": {
    en: "Close: the exit",
    de: "Schließen: der Abgang",
  },
  "motion.turnLine": {
    en: "Close at 40 %: the exit, shortened to the distance left",
    de: "Bei 40 % schließen: der Abgang, gekürzt auf den Rest des Wegs",
  },
  "motion.sheet.label": { en: "Sheet", de: "Sheet" },
  "motion.sheet.motion": {
    en: "With motion",
    de: "Mit Bewegung",
  },
  "motion.sheet.motion.note": {
    en: "rises on the spring, drops on the exit",
    de: "steigt auf der Feder, sinkt mit dem Abgang",
  },
  "motion.sheet.motion.os": {
    en: "your system asks for reduced motion: this one fades too",
    de: "dein System bittet um weniger Bewegung: auch dieses blendet",
  },
  "motion.sheet.reduced": {
    en: "Reduced motion",
    de: "Reduzierte Bewegung",
  },
  "motion.sheet.reduced.note": {
    en: "fades in place, same durations",
    de: "blendet am Ort, gleiche Dauern",
  },
  "motion.legend.in": {
    en: "Open: the spring",
    de: "Öffnen: die Feder",
  },
  "motion.legend.reduced": {
    en: "Reduced motion: opacity, measured",
    de: "Reduzierte Bewegung: Deckkraft, gemessen",
  },
  "motion.scrub": { en: "Time", de: "Zeit" },
  "motion.play": { en: "Play", de: "Abspielen" },
  "motion.slow": {
    en: "×10 slow motion",
    de: "×10 Zeitlupe",
  },
  "motion.simulate": {
    en: "Simulate reduced motion",
    de: "Reduzierte Bewegung simulieren",
  },
  "motion.gestures": {
    en: "The button's three gestures",
    de: "Die drei Gesten des Knopfs",
  },
  "motion.duo": { en: "Colour", de: "Farbe" },
  "motion.gestures.lede": {
    en: "Three gestures, each one rule in aurora.css: the duo's hover shift, the press that sets a button down, and the counter that turns over on an active chip. Each card names its section.",
    de: "Drei Gesten, jede eine Regel in aurora.css: der Hover des Duos, das Aufsetzen beim Drücken und die Plakette, die auf einem aktiven Chip umschlägt. Jede Karte nennt ihren Abschnitt.",
  },
  "motion.duo.note": {
    en: "Hover slides the 200 % surface by --c-duo-shift, over --dur-fast.",
    de: "Hover schiebt die 200-%-Fläche um --c-duo-shift, über --dur-fast.",
  },
  "motion.aufsetzen": { en: "Press", de: "Druck" },
  "motion.aufsetzen.note": {
    en: "The glow collapses to a contact shadow, the light lip goes out, the body drops 1 px.",
    de: "Der Glow sinkt zum Kontaktschatten, die Lichtlippe geht aus, der Körper geht 1 px runter.",
  },
  "motion.plakette": { en: "Counter", de: "Zähler" },
  "motion.plakette.note": {
    en: "On an active pill the counter flips to a white shield with a pink digit.",
    de: "Auf der aktiven Pille wird der Zähler zum weißen Schild mit pinker Ziffer.",
  },
  "motion.doctrine": {
    en: "Older specs named other durations, and earlier builds ran --transition-base and --transition-slow on a cubic-bezier(0.4, 0, 0.2, 1) curve with a 320 ms overshoot for sheets. The ladder in motion.css replaced the first, and sheets no longer overshoot. The --ease-overlay-* names are deprecated aliases of the ladder for one release, and the reference app's legacy bottom-sheet keyframe retires with its last call site.",
    de: "Ältere Vorgaben nannten andere Dauern, und frühere Stände liefen mit --transition-base und --transition-slow auf einer cubic-bezier(0.4, 0, 0.2, 1)-Kurve und einem 320-ms-Überschwingen für Sheets. Die Leiter in motion.css hat das Erste ersetzt, und Sheets schwingen nicht mehr über. Die --ease-overlay-*-Namen sind für ein Release veraltete Aliase der Leiter, und das alte Bottom-Sheet-Keyframe der Referenz-App geht mit seiner letzten Verwendung.",
  },

  // density page
  "density.lede": {
    en: 'Density is an axis of the core theme: any scope sets data-aurora-density="compact" and every row, padding and control size inside switches maps, with no component change; type keeps its size and line height. Compact only holds or shrinks a value, never grows one, and under a coarse pointer no floor drops below 44 px. The reference app itself stays comfortable.',
    de: 'Dichte ist eine Achse des Kern-Themas: Jeder Bereich setzt data-aurora-density="compact", und jede Zeilen-, Abstands- und Bediengröße darin wechselt die Tabelle, ohne dass sich eine Komponente ändert; Schrift behält Größe und Zeilenhöhe. Kompakt hält oder verkleinert einen Wert, vergrößert ihn nie, und unter einem groben Zeiger fällt keine Untergrenze unter 44 px. Die Referenz-App selbst bleibt komfortabel.',
  },
  "density.maps": { en: "The two maps", de: "Die zwei Tabellen" },
  "density.maps.table": {
    en: "The two maps, one row per role",
    de: "Die zwei Tabellen, eine Zeile pro Rolle",
  },
  "density.maps.note": {
    en: "Every value is read live from the token layer, once under each scope, for the pointer you are using right now; line heights show after the slash. Figures hold: density buys rows, not numbers.",
    de: "Jeder Wert wird live aus der Token-Schicht gelesen, einmal pro Bereich, für den Zeiger, den du gerade benutzt; Zeilenhöhen stehen nach dem Schrägstrich. Zahlen halten: Dichte kauft Zeilen, keine Ziffern.",
  },
  "density.col.role": { en: "Role", de: "Rolle" },
  "density.col.token": {
    en: "Token",
    de: "Token",
  },
  "density.holds": { en: "holds", de: "hält" },
  "density.shrinks": { en: "shrinks", de: "schrumpft" },
  "density.floors": {
    en: "Pointer-keyed floors",
    de: "Untergrenzen nach Zeiger",
  },
  "density.floors.note": {
    en: "Row and control floors key on the pointer, not on a breakpoint, and the bars are read from the same stylesheet rules as the maps. Compact trims a mouse's rows and controls; under touch nothing drops below 44 px, and the primary action holds 44 everywhere.",
    de: "Zeilen- und Bedien-Untergrenzen richten sich nach dem Zeiger, nicht nach einem Breakpoint, und die Balken werden aus denselben Stylesheet-Regeln gelesen wie die Tabellen. Kompakt kürzt Zeilen und Bedienelemente der Maus; unter Touch fällt nichts unter 44 px, und die Haupthandlung hält überall 44.",
  },
  "density.fine": { en: "Mouse or trackpad", de: "Maus oder Trackpad" },
  "density.coarse": { en: "Touch", de: "Touch" },
  "density.here": {
    en: "You are here",
    de: "Du bist hier",
  },
  "density.row": { en: "Row floor", de: "Zeilen-Untergrenze" },
  "density.control": { en: "Row control", de: "Zeilen-Bedienung" },
  "density.cta": { en: "Primary action", de: "Haupthandlung" },
  "density.scene": {
    en: "Same rows, two maps",
    de: "Dieselben Zeilen, zwei Tabellen",
  },
  "density.scene.note": {
    en: "A ledger built on the density role tokens, side by side, with the kit's Money for every amount. The kit's own rows keep literal floors of their own.",
    de: "Ein Kassenbuch auf den Rollen-Tokens der Dichte, nebeneinander, mit der Money-Komponente des Kits für jeden Betrag. Die Zeilen des Kits behalten ihre eigenen festen Untergrenzen.",
  },
  "density.rows": { en: "{n} rows in 240 px", de: "{n} Zeilen auf 240 px" },
  "density.stage": {
    en: "Every component page can show its stage compact: the Density group in the stage's Display menu, as on the Button page.",
    de: "Jede Komponentenseite kann ihre Bühne kompakt zeigen: die Gruppe Dichte im Menü Darstellung der Bühne, etwa auf der Seite Button.",
  },
  "density.stage.link": { en: "Open Button", de: "Button öffnen" },
  "density.doctrine": {
    en: 'The word density already names phone-only layout switches: StatCardStrip writes data-density="compact|card" and StatCard reads it on any ancestor, so a compact scope trips StatCard\'s phone cells below md. The axis renames that switch to data-strip-layout before it ships (decided 29.09).',
    de: 'Das Wort Dichte meint schon reine Handy-Layoutschalter: StatCardStrip schreibt data-density="compact|card", und StatCard liest es an jedem Vorfahren, also löst ein Kompakt-Bereich unter md die Handy-Zellen von StatCard aus. Die Achse benennt diesen Schalter in data-strip-layout um, bevor sie kommt (entschieden am 29.09).',
  },

  // adopt page
  "adopt.brand.surface": {
    en: "Override surface, live per brand",
    de: "Überschreibungsfläche, live je Marke",
  },
  "adopt.title": {
    en: "Adopt and theme Aurora",
    de: "Aurora übernehmen und gestalten",
  },
  "adopt.lede": {
    en: "Aurora is built so a second app can take the core, bring its own brand and leave the reference app's product layer behind. Four steps get a SvelteKit app with Tailwind 4 to its first Aurora component; the rest of the page is how a brand changes the look.",
    de: "Aurora ist so gebaut, dass eine zweite App den Kern nimmt, ihre eigene Marke mitbringt und die Produktschicht der Referenz-App zurücklässt. Vier Schritte bringen eine SvelteKit-App mit Tailwind 4 zur ersten Aurora-Komponente; der Rest der Seite zeigt, wie eine Marke den Look ändert.",
  },
  "adopt.install": { en: "Quick start", de: "Schnellstart" },
  "adopt.unpublished": {
    en: "Not on npm yet: {svelte} and {tokens} are consumed as workspace packages inside the app's monorepo until their first release. The command in step 1 is the one to run once they are published; steps 2 to 4 are what the app does today.",
    de: "Noch nicht auf npm: {svelte} und {tokens} werden bis zu ihrem ersten Release als Workspace-Pakete im Monorepo der App genutzt. Der Befehl in Schritt 1 ist der, den du nach der Veröffentlichung ausführst; Schritte 2 bis 4 macht die App schon heute so.",
  },
  "adopt.releaseAssets": {
    en: "Not on the npm registry: {svelte} and {tokens} are installed from the tarballs of the GitHub release v{version} ({repository}). The entries in step 1 go into the app's package.json; steps 2 to 4 follow as written.",
    de: "Nicht auf der npm-Registry: {svelte} und {tokens} werden aus den Tarballs des GitHub-Releases v{version} ({repository}) installiert. Die Einträge in Schritt 1 gehören in die package.json der App; Schritte 2 bis 4 folgen wie beschrieben.",
  },
  "adopt.step.install": {
    en: "Install the packages",
    de: "Pakete installieren",
  },
  "adopt.step.install.note": {
    en: "The components and the tokens, under the names every import on these pages uses (`{svelte}`, `{tokens}`), then the peers your app brings itself.",
    de: "Die Komponenten und die Tokens, unter den Namen, die jeder Import auf diesen Seiten nutzt (`{svelte}`, `{tokens}`), dann die Peers, die deine App selbst mitbringt.",
  },
  "adopt.step.install.release.note": {
    en: "The components and the tokens, under the names every import on these pages uses (`{svelte}`, `{tokens}`), each by its release tarball. Keep every override, list only the packages the app imports, then add the peers your app brings itself.",
    de: "Die Komponenten und die Tokens, unter den Namen, die jeder Import auf diesen Seiten nutzt (`{svelte}`, `{tokens}`), je über ihren Release-Tarball. Behalte jeden Override, trage nur die Pakete ein, die die App importiert, und ergänze die Peers, die deine App selbst mitbringt.",
  },
  "adopt.step.css": { en: "Import the CSS", de: "CSS einbinden" },
  "adopt.step.css.note": {
    en: "One entry brings the layer order, the tokens and the kit's styles, and lets Tailwind see Aurora's classes. It comes before Tailwind. After a build, `pnpm exec aurora-check-css` finds rules of your own that make the browser restyle a whole list.",
    de: "Ein Einstieg bringt die Layer-Reihenfolge, die Tokens und die Stile des Kits und lässt Tailwind die Klassen von Aurora sehen. Er steht vor Tailwind. Nach einem Build findet `pnpm exec aurora-check-css` eigene Regeln, bei denen der Browser eine ganze Liste neu berechnet.",
  },
  "adopt.step.theme": { en: "Set the theme", de: "Thema setzen" },
  "adopt.step.theme.note": {
    en: "The theme is one attribute on the root element; Dark adds the dark class beside it.",
    de: "Das Thema ist ein Attribut am Wurzelelement; Dunkel setzt die Klasse dark daneben.",
  },
  "adopt.step.first": {
    en: "Render a first component",
    de: "Eine erste Komponente zeigen",
  },
  "adopt.step.first.note": {
    en: "Every family is its own entry, so a page loads only what it uses. Below, the result, live.",
    de: "Jede Familie ist ein eigener Einstieg, also lädt eine Seite nur, was sie nutzt. Darunter das Ergebnis, live.",
  },
  "adopt.paths": { en: "Core paths", de: "Kern-Pfade" },
  "adopt.skip": { en: "Leave behind (product)", de: "Zurücklassen (Produkt)" },
  "adopt.brand": {
    en: "Write a brand file",
    de: "Eine Markendatei schreiben",
  },
  "adopt.brand.note": {
    en: 'A brand is custom properties only, on [data-aurora-brand="yours"]: a value for each slot of the brand contract it changes (the --au-* tokens; the old names in the table are their aliases until a cleanup release). A colour that differs in Dark is written once, as light-dark(light, dark). No selectors into components, no utilities. The table is the override surface, resolved live under each shipped brand in the current theme.',
    de: 'Eine Marke besteht nur aus Custom Properties auf [data-aurora-brand="deine"]: ein Wert für jeden Slot des Markenvertrags, den sie ändert (die --au-*-Tokens; die alten Namen in der Tabelle sind bis zu einem Cleanup-Release deren Aliasse). Eine Farbe, die im Dunkeln abweicht, steht einmal da, als light-dark(hell, dunkel). Keine Selektoren in Komponenten, keine Utilities. Die Tabelle ist die Überschreibungsfläche, live unter jeder ausgelieferten Marke im aktuellen Thema aufgelöst.',
  },
  "adopt.brand.note.one": {
    en: 'A brand is custom properties only, on [data-aurora-brand="yours"]: a value for each slot of the brand contract it changes (the --au-* tokens; the old names in the table are their aliases until a cleanup release). A colour that differs in Dark is written once, as light-dark(light, dark). No selectors into components, no utilities. The table is the override surface, resolved live under the one brand that ships today (the default brand, in aurora.css) in the current theme.',
    de: 'Eine Marke besteht nur aus Custom Properties auf [data-aurora-brand="deine"]: ein Wert für jeden Slot des Markenvertrags, den sie ändert (die --au-*-Tokens; die alten Namen in der Tabelle sind bis zu einem Cleanup-Release deren Aliasse). Eine Farbe, die im Dunkeln abweicht, steht einmal da, als light-dark(hell, dunkel). Keine Selektoren in Komponenten, keine Utilities. Die Tabelle ist die Überschreibungsfläche, live unter der einen Marke aufgelöst, die es heute gibt (die Standardmarke, in aurora.css), im aktuellen Thema.',
  },
  "adopt.group.neutrals": { en: "Neutrals", de: "Neutrale" },
  "adopt.group.accent": { en: "The one accent", de: "Der eine Akzent" },
  "adopt.group.surfaces": { en: "Brand surfaces", de: "Markenflächen" },
  "adopt.group.duo": {
    en: "The duo (primary button)",
    de: "Das Duo (Hauptknopf)",
  },
  "adopt.group.depth": { en: "Elevation and shape", de: "Höhe und Form" },
  "adopt.never": {
    en: "What a brand never touches",
    de: "Was eine Marke nie anfasst",
  },
  "adopt.never.note": {
    en: "Product families belong to the product, not the brand: --type-* (Einnahme, Ausgabe, Spende), --sphere-*, --dataviz-series-*, --st-* and --paper-*. Severity keeps its meaning in every brand: amber means act, red means failed.",
    de: "Produktfamilien gehören dem Produkt, nicht der Marke: --type-* (Einnahme, Ausgabe, Spende), --sphere-*, --dataviz-series-*, --st-* und --paper-*. Dringlichkeit behält in jeder Marke ihre Bedeutung: Bernstein heißt handeln, Rot heißt gescheitert.",
  },
  "adopt.density": {
    en: "Density is not a brand choice",
    de: "Dichte ist keine Markenentscheidung",
  },
  "adopt.density.note": {
    en: 'Density belongs to a scope, not to a brand. A brand may retune a density value but never adds a role or a third density, and coarse-pointer floors stay at 44 px in every map. A scope asks for the compact set with data-aurora-density="compact"; StatCard reads it on phones, and the maps show every value under each scope.',
    de: 'Dichte gehört zu einem Bereich, nicht zu einer Marke. Eine Marke darf einen Dichte-Wert nachstimmen, fügt aber nie eine Rolle oder eine dritte Dichte hinzu, und Untergrenzen für groben Zeiger bleiben in jeder Tabelle bei 44 px. Ein Bereich verlangt die kompakte Stufe mit data-aurora-density="compact"; StatCard liest es am Handy, und die Tabellen zeigen jeden Wert unter jedem Bereich.',
  },
  "adopt.density.more": { en: "The density maps", de: "Die Dichte-Tabellen" },
  "adopt.leaks": {
    en: "What a brand file cannot change",
    de: "Was eine Markendatei nicht ändern kann",
  },
  "adopt.leaks.note.public": {
    en: "Found by rendering every specimen under a neutral brand. A brand file does not reach these two; both hold by design.",
    de: "Gefunden, indem jedes Muster unter einer neutralen Marke gerendert wurde. Diese zwei erreicht eine Markendatei nicht; beides gilt absichtlich.",
  },
  "adopt.leak.issue": {
    en: "Issue #{n}, item {i}",
    de: "Issue #{n}, Punkt {i}",
  },
  "adopt.leaks.note": {
    en: "Found by rendering every specimen under a neutral brand. Whatever a brand sets, these four stay as they are.",
    de: "Gefunden, indem jedes Muster unter einer neutralen Marke gerendert wurde. Was eine Marke auch setzt, diese vier bleiben, wie sie sind.",
  },
  "adopt.leak.font": {
    en: "--font-sans is inlined by @theme inline, so a brand's type family never reaches the page (a brand that names another family still renders in Inter).",
    de: "--font-sans wird von @theme inline eingebacken, also erreicht die Schriftfamilie einer Marke die Seite nie (eine Marke mit anderer Familie rendert weiter in Inter).",
  },
  "adopt.leak.radius": {
    en: "Arbitrary rounded-[10px] radii in product screens (admin, portal) ignore --radius; the kit itself uses the radius roles.",
    de: "Feste rounded-[10px]-Radien in Produkt-Screens (Admin, Portal) ignorieren --radius; das Kit selbst nutzt die Radius-Rollen.",
  },
  "adopt.leak.derive": {
    en: "Brand hue is baked into about 42 tokens per theme that should derive from a few brand primitives, so a brand file restates them all.",
    de: "Der Markenton steckt in etwa 42 Tokens pro Thema, die aus wenigen Marken-Primitiven abgeleitet sein sollten, also wiederholt eine Markendatei sie alle.",
  },
  "adopt.leak.motion": {
    en: "A brand sets overlay motion through --ease-spring and --dur-overlay; the sheet's entry keyframe itself is not part of the brand file.",
    de: "Eine Marke stellt die Overlay-Bewegung über --ease-spring und --dur-overlay ein; das Eintritts-Keyframe des Sheets selbst gehört nicht zur Markendatei.",
  },

  // patterns
  "p.review": { en: "Auslage review", de: "Auslagen-Prüfung" },
  "p.review.lede": {
    en: "A member paid for the Verein and wants it back. The board reviews, approves, and the money goes out. The parts below are Aurora's components, with docs stand-ins for the app's own; the buttons really move the state.",
    de: "Ein Mitglied hat für den Verein bezahlt und will es zurück. Der Vorstand prüft, gibt frei, und das Geld geht raus. Die Teile unten sind Aurora-Komponenten, mit Platzhaltern der Doku für die eigenen Teile der App; die Knöpfe bewegen den Zustand wirklich.",
  },
  "p.review.gloss": {
    en: "money a member paid out of pocket for the Verein, and wants back.",
    de: "Geld, das ein Mitglied für den Verein vorgestreckt hat und zurückwill.",
  },
  "p.review.step": { en: "Step", de: "Schritt" },
  "p.review.made.part": {
    en: "docs stand-in, no page",
    de: "Platzhalter der Doku, keine Seite",
  },
  "p.review.made": { en: "Made of", de: "Gebaut aus" },
  "p.compose": {
    en: "Compose a Kasse screen",
    de: "Einen Kasse-Bildschirm bauen",
  },
  "p.compose.lede": {
    en: "Switch parts on and off. At 390 the screen is a real frame, so breakpoints and the fixed action bar are real too.",
    de: "Schalte Teile an und aus. Bei 390 ist der Bildschirm ein echter Rahmen, also sind Umbrüche und die feste Aktionsleiste auch echt.",
  },
  "p.compose.parts": { en: "Parts", de: "Teile" },
  "p.compose.desk": { en: "Desk", de: "Schreibtisch" },
  "p.compose.phone": { en: "390", de: "390" },
  "p.compose.width": { en: "Width", de: "Breite" },

  // screen templates
  "tpl.lede": {
    en: "Whole screens built only from Aurora's parts, live in every state; an app copies one and owns the copy.",
    de: "Ganze Bildschirme nur aus Auroras Teilen, live in jedem Zustand; eine App kopiert einen, und die Kopie gehört ihr.",
  },
  "tpl.frame.app": { en: "Inside the app shell", de: "In der App-Hülle" },
  "tpl.frame.public": {
    en: "On a public page",
    de: "Auf einer öffentlichen Seite",
  },
  "tpl.frame.stage": {
    en: "Alone on a stage",
    de: "Allein auf einer Bühne",
  },
  "tpl.states.n": {
    en: "{n, plural, one {# state} other {# states}}",
    de: "{n, plural, one {# Zustand} other {# Zustände}}",
  },
  "tpl.controls": { en: "Preview", de: "Vorschau" },
  "tpl.state": { en: "State", de: "Zustand" },
  "tpl.width": { en: "Width", de: "Breite" },
  "tpl.alone": { en: "Open alone", de: "Allein öffnen" },
  "tpl.vp.fellback": {
    en: "{asked} is too wide here, showing {w}",
    de: "{asked} ist hier zu breit, gezeigt wird {w}",
  },
  "tpl.use": { en: "Use when", de: "Passt, wenn" },
  "tpl.not": { en: "Not for", de: "Nicht für" },
  "tpl.not.instead": { en: "Instead:", de: "Stattdessen:" },
  "tpl.parts": { en: "Parts", de: "Teile" },
  "tpl.data": { en: "Data", de: "Daten" },
  "tpl.data.required": { en: "required", de: "erforderlich" },
  "tpl.adapt": { en: "Change first", de: "Zuerst anpassen" },
  "tpl.states": { en: "States", de: "Zustände" },
  "tpl.decide": {
    en: "Decisions when adapting",
    de: "Entscheidungen beim Anpassen",
  },
  "tpl.decide.default": { en: "Default:", de: "Vorgabe:" },
  "tpl.decide.options": { en: "Options:", de: "Möglichkeiten:" },
  "tpl.gaps": { en: "Known gaps", de: "Bekannte Lücken" },
  "tpl.gaps.standIn": { en: "Until then:", de: "Bis dahin:" },
  "tpl.gaps.issue": { en: "Follow the issue", de: "Zum Issue" },
  "tpl.take": { en: "Take it into an app", de: "In eine App übernehmen" },
  "tpl.take.note": {
    en: "The files are copied into the app and are the app's own from then on.",
    de: "Die Dateien werden in die App kopiert und gehören ab dann ihr.",
  },
  "tpl.take.list": { en: "List", de: "Auflisten" },
  "tpl.take.show": { en: "Read", de: "Lesen" },
  "tpl.take.add": { en: "Copy in", de: "Hineinkopieren" },

  // ── round 1 additions
  "nav.stubs": {
    en: "Not on show yet ({n})",
    de: "Noch nicht ausgestellt ({n})",
  },
  "search.kind.part": { en: "Part", de: "Teil" },
  "search.partOf": {
    en: "Shown on the {whole} page",
    de: "Zu sehen auf der Seite {whole}",
  },
  "all.partOf": {
    en: "shown on the {whole} page",
    de: "zu sehen auf der Seite {whole}",
  },
  "cp.partOf": {
    en: "{part} has no page of its own: this page, {whole}, is built on it and shows it below.",
    de: "{part} hat keine eigene Seite: Diese Seite, {whole}, baut darauf auf und zeigt es unten.",
  },
  "cp.details": {
    en: "Source, import and tests",
    de: "Quelle, Import und Tests",
  },
  "cp.callers.where": { en: "where", de: "wo" },
  "cp.callers.count": {
    en: "{n}",
    de: "{n}",
  },
  "cp.callers.more": { en: "and {n} more", de: "und {n} weitere" },
  "cp.callers.none": {
    en: "No app code calls it yet.",
    de: "Noch ruft kein App-Code sie auf.",
  },
  "cp.history.earlier": {
    en: "{n, plural, one {and # earlier change} other {and # earlier changes}}",
    de: "{n, plural, one {und # frühere Änderung} other {und # frühere Änderungen}}",
  },
  "cp.history.earlierOnly": {
    en: "No change since the kit's Handbook began; {n} before it.",
    de: "Keine Änderung, seit es das Kit-Handbuch gibt; {n} davor.",
  },
  "cp.history.unavailable": {
    en: "History is not available in this build.",
    de: "Der Verlauf steht in diesem Build nicht zur Verfügung.",
  },
  "cp.history.none": {
    en: "No shared change touches it yet.",
    de: "Noch keine geteilte Änderung berührt sie.",
  },
  "cp.na.matrix": {
    en: "nothing to cross: no variant axis with interactive states",
    de: "nichts zu kreuzen: keine Variantenachse mit interaktiven Zuständen",
  },
  "cp.na.demos": {
    en: "no demos beyond the stage",
    de: "keine Demos außer der Bühne",
  },
  "cp.na.rules": {
    en: "no Do / Don't written",
    de: "kein So / Nicht so geschrieben",
  },
  "cp.na.props": { en: "takes no props", de: "nimmt keine Props" },
  "cp.na.props.compound": {
    en: "a compound: its parts take the props (the stage's controls set the ones that matter)",
    de: "ein Verbund: seine Teile nehmen die Props (die Regler der Bühne setzen die wichtigen)",
  },
  "cp.na.lead": {
    en: "Not on this page:",
    de: "Nicht auf dieser Seite:",
  },
  "stage.anatomy.absent": {
    en: "not in this state",
    de: "nicht in diesem Zustand",
  },
  "cp.props.lede": {
    en: "Required props first, then the optional ones; a default as the source writes it, a constant with its value.",
    de: "Pflicht-Props zuerst, dann die optionalen; ein Default so, wie die Quelle ihn schreibt, eine Konstante mit ihrem Wert.",
  },
  "cp.props.required": { en: "required", de: "Pflicht" },
  "cp.props.bindable": {
    en: "bindable",
    de: "bindbar",
  },
  "cp.props.conv.class": {
    en: "Classes merged onto the root element.",
    de: "Klassen, die auf das Wurzelelement kommen.",
  },
  "cp.props.conv.testid": {
    en: "A test hook on the root element.",
    de: "Ein Test-Haken am Wurzelelement.",
  },
  "cp.props.conv.id": {
    en: "The element's id; a label's `for` points at it.",
    de: "Die id des Elements; das `for` eines Labels zeigt darauf.",
  },
  "cp.props.conv.children": {
    en: "What the component wraps.",
    de: "Was die Komponente umschließt.",
  },
  "cp.props.conv.disabled": {
    en: "Not operable and announced so; prefer a gated state that says why.",
    de: "Nicht bedienbar und so angesagt; besser ein gesperrter Zustand, der sagt, warum.",
  },
  "cp.props.conv.required": {
    en: "The field must be filled; said to assistive technology.",
    de: "Das Feld muss ausgefüllt sein; wird der Hilfstechnik gesagt.",
  },
  "cp.props.conv.placeholder": {
    en: "A sample value, never the label.",
    de: "Ein Beispielwert, nie das Label.",
  },
  "cp.props.conv.name": {
    en: "The form field's name when it is submitted.",
    de: "Der Name des Formularfelds beim Absenden.",
  },
  "cp.props.conv.aria": {
    en: "Passed to the element as {name}.",
    de: "Geht als {name} an das Element.",
  },
  "cp.props.conv.on": { en: "Called on {what}." },
  "cp.props.oneOf": {
    en: "One of {list}.",
    de: "Eins von {list}.",
  },
  "cp.props.scroll": {
    en: "Props table, scrolls sideways",
    de: "Props-Tabelle, scrollt seitlich",
  },
  "cp.props.attrs": {
    en: "Takes the attributes of {type}, and passes every one through.",
    de: "Nimmt die Attribute von {type} und reicht jedes weiter.",
  },
  "cp.props.root": {
    en: "takes the props of {type} (open, onOpenChange and the rest) and passes every one through.",
    de: "nimmt die Props von {type} (open, onOpenChange und die übrigen) und reicht jede weiter.",
  },
  "cp.props.forwarded": {
    en: "Every other attribute of the underlying element is forwarded as it is (disabled, href, aria-*…)",
    de: "Jedes weitere Attribut des darunterliegenden Elements wird unverändert weitergereicht (disabled, href, aria-*…)",
  },
  "stage.zoom": { en: "shown at {p} %", de: "gezeigt mit {p} %" },
  "stage.zoom.held": {
    en: "{w} % does not fit here, shown at {p} %",
    de: "{w} % passt hier nicht, gezeigt mit {p} %",
  },
  "stage.zoom.capped": {
    en: "{w} % asked, shown at {p} %, this component's most",
    de: "{w} % gewünscht, gezeigt mit {p} %, dem Höchsten dieser Komponente",
  },
  "stage.zoom.none": {
    en: "This specimen fills its ground: there is no room to zoom",
    de: "Dieses Beispiel füllt seinen Grund: zum Zoomen ist kein Platz",
  },
  "stage.zoom.cap": {
    en: "This component is shown at most at {p} %",
    de: "Diese Komponente wird höchstens mit {p} % gezeigt",
  },
  "stage.zoom.label": { en: "Zoom", de: "Zoom" },
  "stage.vp.readout": {
    en: "{w} × {h} px · {p} %",
    de: "{w} × {h} px · {p} %",
  },
  "stage.vp.fellback": {
    en: "768 is too wide here, showing {w}",
    de: "768 ist hier zu breit, gezeigt wird {w}",
  },
  "stage.zoom.off": {
    en: "Inspect and X-ray measure at 100 %",
    de: "Inspect und X-Ray messen bei 100 %",
  },
  "stage.vp.nofit": {
    en: "Too wide to show at true size in this window",
    de: "Zu breit, um in diesem Fenster in Originalgröße zu erscheinen",
  },
  "strip.hint": {
    en: "every value, live; pick one for the stage",
    de: "jeder Wert, live; einen für die Bühne wählen",
  },
  "strip.pick": {
    en: "Show {prop} {v} on the stage",
    de: "{prop} {v} auf der Bühne zeigen",
  },
  "strip.zoom": { en: "shown at {p}", de: "gezeigt mit {p}" },
  "strip.on": { en: "on", de: "an" },
  "strip.off": { en: "off", de: "aus" },
  "wall.pattern.line": {
    en: "Seven parts, one screen: approve Anna's Auslage",
    de: "Sieben Teile, ein Bildschirm: Annas Auslage freigeben",
  },
  "wall.all": { en: "See all of Aurora", de: "Ganz Aurora ansehen" },
  "f.maintainers": {
    en: "Notes for maintainers",
    de: "Hinweise für die Pflege",
  },
  "duo.forced": {
    en: "Not measured in forced colours: the system paints its own colours here. In normal colour mode the label measures {r}:1.",
    de: "In erzwungenen Farben nicht gemessen: das System malt hier eigene Farben. Im normalen Farbmodus misst das Label {r}:1.",
  },
  "duo.forced.short": {
    en: "n/a in forced colours",
    de: "entfällt in erzwungenen Farben",
  },
} satisfies Record<string, Loc>;

export type StringKey = keyof typeof STRINGS;

/**
 * Plurals, ICU-style: `{n, plural, one {# caller} other {# callers}}`. The
 * category comes from Intl.PluralRules for the chrome language; `#` is the
 * number. Plain `{var}` slots are filled after.
 */
const PLURAL =
  /\{(\w+), plural,((?:\s*(?:=\d+|zero|one|two|few|many|other)\s*\{[^{}]*\})+)\s*\}/g;
const rulesCache = new Map<string, Intl.PluralRules>();
function plural(lang: string, n: number, cases: string): string {
  const map = new Map<string, string>();
  for (const m of cases.matchAll(
    /(=\d+|zero|one|two|few|many|other)\s*\{([^{}]*)\}/g,
  ))
    map.set(m[1]!, m[2]!);
  let rules = rulesCache.get(lang);
  if (!rules) rulesCache.set(lang, (rules = new Intl.PluralRules(lang)));
  const pick =
    map.get(`=${n}`) ?? map.get(rules.select(n)) ?? map.get("other") ?? "";
  return pick.replaceAll("#", String(n));
}

export function format(
  s: string,
  lang: string,
  vars?: Record<string, string | number>,
): string {
  let out = s.replace(PLURAL, (_m, k: string, cases: string) =>
    plural(lang, Number(vars?.[k] ?? 0), cases),
  );
  if (vars)
    for (const [k, v] of Object.entries(vars))
      out = out.replaceAll(`{${k}}`, String(v));
  return out;
}

/**
 * Keys that name the two themes inside the dusk scene itself. WS-11 C keeps
 * Day and Night there and says Light and Dark everywhere else.
 */
const SCENE_KEYS = new Set<string>([
  "scene.day",
  "scene.night",
  "home.seam",
  "home.seam.value",
  "tour.night",
]);

/**
 * WS-11: the chrome names the themes Light and Dark (A, the docs' word)
 * or Day and Night (B, the 29.09 build). A key with a `<key>@ld` twin
 * switches to it; the URL keeps `?theme=day|night` either way.
 */
function themeNaming(key: string): string {
  if (!(`${key}@ld` in STRINGS)) return key;
  const pick = ws("WS-11");
  if (pick === "A" || (pick === "C" && !SCENE_KEYS.has(key)))
    return `${key}@ld`;
  return key;
}

/** The chrome string for a key, in the current language, with {vars} filled. */
export function t(
  key: StringKey,
  vars?: Record<string, string | number>,
): string {
  const e: Loc = STRINGS[themeNaming(key) as StringKey];
  const s = (ui.lang === "de" ? e.de : undefined) ?? e.en;
  return format(s, ui.lang === "de" ? "de" : "en", vars);
}

/** The brand switch's short label; a brand file with no string shows its id. */
export function brandOption(b: string): string {
  const key = `brand.opt.${b}`;
  return key in STRINGS ? t(key as StringKey) : b;
}

/** A brand's full name; a brand file with no string shows its id. */
export function brandName(b: string): string {
  const key = `brand.name.${b}`;
  return key in STRINGS ? t(key as StringKey) : b;
}

/** A localised entry text ({ en, de? }). */
export function L(loc: Loc | undefined): string {
  if (!loc) return "";
  return (ui.lang === "de" ? loc.de : undefined) ?? loc.en;
}

/** A recorded date (ISO) in the chrome language: 29.10.2026, or 29 Oct 2026. */
export function day(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return ui.lang === "de"
    ? d.toLocaleDateString("de-DE", {
        timeZone: "Europe/Berlin",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      })
    : d.toLocaleDateString("en-GB", {
        timeZone: "Europe/Berlin",
        day: "numeric",
        month: "short",
        year: "numeric",
      });
}

/** German number formatting for ratios and measures, in either chrome language. */
export function num(n: number, digits = 2): string {
  return n.toLocaleString(ui.lang === "de" ? "de-DE" : "en-GB", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}
