window.AURORA_GAP = {
  lang: "de",
  slug: "disclosure-in-place",
  kind: "request",
  status: "presented",
  component: "Disclosure",
  target: { repo: "example-owner/aurora" },
  aurora: { version: "0.30.1" },
  summary: {
    title: "Inhalte an Ort und Stelle aufklappen",
    oneLine:
      "Aurora hat nichts, das selten gebrauchte Gruppen einer Seite an Ort und Stelle auf- und zuklappt. Apps bauen dafür eigene Klappzeilen, jede mit eigenem Fokusring und eigener Bewegung.",
  },
  private: {
    screen: "Einstellungen, Abschnitt Benachrichtigungen",
    asked: "Die selten gebrauchten Optionen sollen eingeklappt starten.",
    workaround: {
      what: "Eigene Klappzeile auf dem nativen details-Element",
      where: "src/lib/standins/Fold.svelte:1",
    },
    shots: [],
  },
  demo: "demo.html",
  tried: [
    {
      component: "Tabs",
      purpose:
        "Wechselt zwischen gleichrangigen Ansichten; genau eine ist sichtbar.",
      what: "Eine Lasche je Gruppe.",
      verdict: "wrong-job",
      why: "Es bleibt immer genau eine Gruppe offen, und auf dem Telefon laufen fünf Laschen aus der Zeile.",
    },
    {
      component: "Sheet",
      purpose: "Legt eine Aufgabe über die Seite.",
      what: "Die seltenen Optionen in ein Sheet auslagern.",
      verdict: "wrong-job",
      why: "Nimmt die Person aus der Seite; Werte zweier Gruppen lassen sich nicht nebeneinander lesen.",
    },
    {
      component: "Card",
      purpose: "Fasst zusammengehörige Inhalte auf einer Fläche.",
      what: "Karte mit eigenem Kopf-Button und Chevron.",
      verdict: "bends",
      why: "Zustand, aria-expanded, Tastatur und Bewegung mussten von Hand gebaut werden.",
    },
    {
      component: "DropdownMenu",
      purpose: "Bietet Aktionen zu einem Auslöser an.",
      what: "Optionen als Menüeinträge.",
      verdict: "wrong-job",
      why: "Ein Menü schließt nach der Wahl und trägt keine Formularfelder.",
    },
  ],
  anatomy: [
    {
      n: 1,
      name: "Root",
      role: "die Gruppe; hält fest, welche Einträge offen sind",
      children: [
        {
          n: 2,
          name: "Item",
          role: "ein Eintrag aus Kopf und Fläche",
          children: [
            {
              n: 3,
              name: "Trigger",
              role: "die Überschrift als Schalter, mindestens 44 px hoch",
              layout: "row",
              children: [
                { n: 4, name: "Label", role: "Titel des Eintrags" },
                {
                  n: 5,
                  name: "Summary",
                  role: "Kurzwert im geschlossenen Zustand",
                  optional: true,
                },
                { n: 6, name: "Chevron", role: "zeigt offen oder geschlossen" },
              ],
            },
            {
              n: 7,
              name: "Panel",
              role: "der aufgeklappte Inhalt, im Lesefluss direkt nach dem Kopf",
            },
          ],
        },
      ],
    },
  ],
  states: [
    {
      name: "geschlossen",
      shows: "Kopf mit Kurzwert; die Fläche ist nicht im Tab-Lauf",
    },
    {
      name: "offen",
      shows: "Chevron gedreht, Fläche sichtbar, aria-expanded ist true",
    },
    {
      name: "Fokus",
      shows: "Ring auf dem ganzen Kopf, nicht nur auf dem Text",
    },
    { name: "gesperrt", shows: "Kopf gedämpft, öffnet nicht, bleibt lesbar" },
    { name: "wenig Bewegung", shows: "öffnet ohne Höhen-Animation" },
  ],
  api: {
    code: '<Disclosure.Root type="multiple" bind:value={open}>\n  <Disclosure.Item value="quiet">\n    <Disclosure.Trigger summary="off">Quiet hours</Disclosure.Trigger>\n    <Disclosure.Panel>…</Disclosure.Panel>\n  </Disclosure.Item>\n</Disclosure.Root>',
    props: [
      {
        name: "type",
        type: '"single" | "multiple"',
        default: '"multiple"',
        does: "ob ein Öffnen die anderen schließt",
      },
      {
        name: "value",
        type: "string | string[]",
        does: "die offenen Einträge; bindbar, mit onValueChange",
      },
      {
        name: "headingLevel",
        type: "2 | 3 | 4",
        does: "Überschriften-Ebene der Köpfe",
      },
    ],
  },
  decisions: [
    {
      question: "Wo sitzt der Chevron?",
      options: [
        {
          key: "a",
          what: "am Ende der Zeile",
          why: "der Titel bleibt bündig mit dem Seiteninhalt",
          recommended: true,
        },
        {
          key: "b",
          what: "vor dem Titel",
          why: "liest sich wie ein Baum, gut bei verschachtelten Gruppen",
        },
      ],
    },
    {
      question: "Wie trennen sich die Einträge?",
      options: [
        {
          key: "a",
          what: "Haarlinien in einer gemeinsamen Fläche",
          why: "ruhig, eine Gruppe",
          recommended: true,
        },
        {
          key: "b",
          what: "jede Zeile eine eigene Karte",
          why: "trägt mehr Gewicht, wenn Einträge unabhängig sind",
        },
      ],
    },
  ],
  accessibility: [
    "Kopf ist ein button in einer Überschrift, mit aria-expanded und aria-controls",
    "Enter und Leertaste schalten; die Fläche folgt im DOM direkt auf den Kopf",
    "Ziel mindestens 44 px auf Touch; Fokusring auf dem ganzen Kopf",
  ],
  acceptance: [
    "Story mit fünf Einträgen bei 320 px ohne horizontales Scrollen",
    "Tastatur-Story: Tab erreicht jeden Kopf, Enter öffnet, der Inhalt ist als Nächstes im Tab-Lauf",
    "Specimen in Hell und Dunkel, wenig Bewegung ohne Höhen-Animation",
  ],
  size: "m",
  upgrade: {
    breaking: false,
    notes:
      "Neu und additiv. Apps mit eigener Klappzeile tauschen sie beim nächsten Upgrade aus.",
  },
  issue: {
    title: "Disclosure: open rarely needed groups in place",
    form: "1-component-request.yml",
    labels: ["kind:request", "state:needs-triage"],
    hash: "3f2a9c41d07be8a2",
    markdown:
      '### Use case\n\nA settings page has groups that most people never open. They should start closed and open in place, so the values of two groups can still be read side by side. This comes up on every settings and detail page with optional sections.\n\n### What was tried\n\n- **Tabs**: one tab per group. Wrong job: exactly one group stays open, and five tabs overflow a phone.\n- **Sheet**: moving the rare options into a sheet. Wrong job: it takes the person out of the page.\n- **Card** with a hand-built header button: had to be bent; state, `aria-expanded`, keys and motion were written by hand.\n- **DropdownMenu**: wrong job; a menu closes after a choice and holds no form fields.\n\n### Layer\n\nCore (any app)\n\n### Anatomy\n\n1. Root: the group; knows which items are open\n2. Item: one entry, a header and a panel\n3. Trigger: the heading as a button, at least 44 px high\n4. Label\n5. Summary (optional): a short value shown while closed\n6. Chevron\n7. Panel: the disclosed content, next in reading order\n\n### States\n\n| State | Shows |\n| --- | --- |\n| closed | header with the summary; the panel is out of the tab order |\n| open | chevron turned, panel visible, `aria-expanded` true |\n| focus | ring on the whole header |\n| disabled | muted header, does not open |\n| reduced motion | opens without a height animation |\n\n### API sketch\n\n```svelte\n<Disclosure.Root type="multiple" bind:value={open}>\n  <Disclosure.Item value="quiet">\n    <Disclosure.Trigger summary="off">Quiet hours</Disclosure.Trigger>\n    <Disclosure.Panel>…</Disclosure.Panel>\n  </Disclosure.Item>\n</Disclosure.Root>\n```\n\n### Decisions for the maintainer\n\n1. Where does the chevron sit? a) at the end of the row (recommended: the title stays flush with the page) b) before the title\n2. How are items separated? a) hairlines inside one surface (recommended: calm, one group) b) one card per item\n\n### Acceptance checks\n\n- A story with five items at 320 px without horizontal scroll\n- A keyboard story: Tab reaches each header, Enter opens, the content is next in the tab order\n\n### Size and upgrade notes\n\nM. New and additive; nothing breaks.\n\n### Demo\n\n<details>\n<summary>Demo (HTML and CSS, made-up data)</summary>\n\n```html\n<details open><summary>Reminders</summary>…</details>\n```\n\n</details>\n',
  },
  missing: ["Responsive", "Content"],
  scrub: {
    at: "2026-12-23 01:20",
    terms: 14,
    strangerRead:
      "Nennt nur eine Einstellungsseite mit Gruppen; kein Hinweis auf die App, ihre Daten oder ihre Routen.",
    results: [
      { id: "app", label: "Name und Repository der App", ok: true },
      { id: "terms", label: "Eigene Sperrwörter (14)", ok: true },
      { id: "routes", label: "Routen der App", ok: true },
      { id: "paths", label: "Pfade und $lib-Importe", ok: true },
      { id: "mail", label: "E-Mail-Adressen", ok: true },
      { id: "links", label: "Links außerhalb der Bibliothek", ok: true },
      { id: "refs", label: "Nackte #-Verweise", ok: true },
      { id: "images", label: "Bilder und eingebettete Daten", ok: true },
      {
        id: "demo",
        label: "Demo: kein Script, keine fremden Adressen",
        ok: true,
      },
    ],
  },
};
