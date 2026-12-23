window.AURORA_GAP = {
  lang: "de",
  slug: "disclosure-in-place",
  kind: "request",
  status: "presented",
  component: "Disclosure",
  target: {
    repo: "example-owner/aurora",
  },
  aurora: {
    version: "0.30.1",
  },
  summary: {
    title: "Inhalte an Ort und Stelle aufklappen",
    oneLine:
      "Aurora hat nichts, das selten gebrauchte Gruppen einer Seite an Ort und Stelle auf- und zuklappt. Apps bauen dafür eigene Klappzeilen, jede mit eigenem Fokusring und eigener Bewegung.",
  },
  demo: "demo.html",
  tried: [
    {
      component: "Tabs",
      what: "One tab per group.",
      verdict: "wrong-job",
      why: "Exactly one group stays open, and on a phone five tabs run out of the row.",
    },
    {
      component: "Sheet",
      what: "Move the rare options into a sheet.",
      verdict: "wrong-job",
      why: "It takes the person out of the page; the values of two groups cannot be read side by side.",
    },
    {
      component: "Card",
      what: "A card with its own header button and chevron.",
      verdict: "bends",
      why: "State, aria-expanded, keyboard and motion had to be built by hand.",
    },
    {
      component: "DropdownMenu",
      what: "The options as menu items.",
      verdict: "wrong-job",
      why: "A menu closes after the choice and carries no form fields.",
    },
  ],
  anatomy: [
    {
      n: 1,
      name: "Root",
      role: "the group; holds which items are open",
      optional: null,
      layout: "",
      children: [
        {
          n: 2,
          name: "Item",
          role: "one entry, a header and a panel",
          optional: null,
          layout: "",
          children: [
            {
              n: 3,
              name: "Trigger",
              role: "the heading as a switch, at least 44 px high",
              optional: null,
              layout: "row",
              children: [
                {
                  n: 4,
                  name: "Label",
                  role: "the entry's title",
                  optional: null,
                  layout: "",
                  children: [],
                },
                {
                  n: 5,
                  name: "Summary",
                  role: "a short value while closed",
                  optional: true,
                  layout: "",
                  children: [],
                },
                {
                  n: 6,
                  name: "Chevron",
                  role: "shows open or closed",
                  optional: null,
                  layout: "",
                  children: [],
                },
              ],
            },
            {
              n: 7,
              name: "Panel",
              role: "the opened content, right after the header in reading order",
              optional: null,
              layout: "",
              children: [],
            },
          ],
        },
      ],
    },
  ],
  states: [
    {
      name: "closed",
      shows: "header with the short value; the panel is out of the tab order",
    },
    {
      name: "open",
      shows: "chevron turned, panel visible, aria-expanded is true",
    },
    {
      name: "focus",
      shows: "ring on the whole header, not only on the text",
    },
    {
      name: "disabled",
      shows: "header dimmed, does not open, stays readable",
    },
    {
      name: "reduced motion",
      shows: "opens without animating the height",
    },
  ],
  api: {
    code: '\u003cDisclosure.Root type="multiple" bind:value={open}>\n  \u003cDisclosure.Item value="quiet">\n    \u003cDisclosure.Trigger summary="off">Quiet hours\u003c/Disclosure.Trigger>\n    \u003cDisclosure.Panel>…\u003c/Disclosure.Panel>\n  \u003c/Disclosure.Item>\n\u003c/Disclosure.Root>',
    props: [
      {
        name: "type",
        type: '"single" | "multiple"',
        default: '"multiple"',
        does: "whether opening one closes the others",
      },
      {
        name: "value",
        type: "string | string[]",
        default: "",
        does: "the open items; bindable, with onValueChange",
      },
      {
        name: "headingLevel",
        type: "2 | 3 | 4",
        default: "",
        does: "the heading level of the headers",
      },
    ],
  },
  decisions: [
    {
      question: "Where does the chevron sit?",
      options: [
        {
          key: "a",
          what: "at the end of the row",
          why: "the title stays flush with the page",
          recommended: true,
        },
        {
          key: "b",
          what: "before the title",
          why: "reads like a tree, good for nested groups",
          recommended: null,
        },
      ],
    },
    {
      question: "How are items separated?",
      options: [
        {
          key: "a",
          what: "hairlines inside one surface",
          why: "calm, one group",
          recommended: true,
        },
        {
          key: "b",
          what: "one card per item",
          why: "carries more weight when items are independent",
          recommended: null,
        },
      ],
    },
  ],
  accessibility: [
    "The header is a button inside a heading, with aria-expanded and aria-controls",
    "Enter and Space toggle; the panel follows the header in the DOM",
    "Target at least 44 px on touch; the focus ring sits on the whole header",
  ],
  acceptance: [
    "A story with five items at 320 px without horizontal scroll",
    "A keyboard story: Tab reaches each header, Enter opens, the content is next in the tab order",
    "A specimen in Light and Dark; reduced motion opens without animating the height",
  ],
  size: "m",
  upgrade: {
    breaking: false,
    notes:
      "New and additive. Apps with a fold of their own swap it at their next upgrade.",
  },
  missing: ["Responsive"],
  private: {
    screen: "Einstellungen, Abschnitt Benachrichtigungen",
    asked: "Die selten gebrauchten Optionen sollen eingeklappt starten.",
    files: ["apps/web/src/lib/standins/Fold.svelte"],
    workaround: {
      what: "Eigene Klappzeile auf dem nativen details-Element",
      where: "apps/web/src/lib/standins/Fold.svelte:1",
    },
    shots: [],
  },
  issue: {
    title: "Disclosure: open rarely needed groups in place",
    form: "1-component-request.yml",
    labels: ["kind:request", "state:needs-triage"],
    hash: "9587562efa70b483462b023aa88b65b86dd58e7bfd3c00dedf747c5fdc9b0dcb",
    markdown:
      '### Use case\n\nA settings page has groups that most people never open. They should start closed and open in place, so the values of two groups can still be read side by side. This comes up on every settings and detail page with optional sections.\n\n### What was tried\n\n- **Tabs**: One tab per group. Wrong job: Exactly one group stays open, and on a phone five tabs run out of the row.\n- **Sheet**: Move the rare options into a sheet. Wrong job: It takes the person out of the page; the values of two groups cannot be read side by side.\n- **Card**: A card with its own header button and chevron. Had to be bent: State, aria-expanded, keyboard and motion had to be built by hand.\n- **DropdownMenu**: The options as menu items. Wrong job: A menu closes after the choice and carries no form fields.\n\n### Layer\n\nCore (any app)\n\n### Anatomy\n\n1. Root: the group; holds which items are open\n2. Item: one entry, a header and a panel\n3. Trigger: the heading as a switch, at least 44 px high\n4. Label: the entry\'s title\n5. Summary (optional): a short value while closed\n6. Chevron: shows open or closed\n7. Panel: the opened content, right after the header in reading order\n\n### States\n\n| State | Shows |\n| --- | --- |\n| closed | header with the short value; the panel is out of the tab order |\n| open | chevron turned, panel visible, aria-expanded is true |\n| focus | ring on the whole header, not only on the text |\n| disabled | header dimmed, does not open, stays readable |\n| reduced motion | opens without animating the height |\n\n### API sketch\n\n```svelte\n\u003cDisclosure.Root type="multiple" bind:value={open}>\n  \u003cDisclosure.Item value="quiet">\n    \u003cDisclosure.Trigger summary="off">Quiet hours\u003c/Disclosure.Trigger>\n    \u003cDisclosure.Panel>…\u003c/Disclosure.Panel>\n  \u003c/Disclosure.Item>\n\u003c/Disclosure.Root>\n```\n\n- `type`: `"single" | "multiple"` (default `"multiple"`), whether opening one closes the others\n- `value`: `string | string[]`, the open items; bindable, with onValueChange\n- `headingLevel`: `2 | 3 | 4`, the heading level of the headers\n\n### Accessibility\n\n- The header is a button inside a heading, with aria-expanded and aria-controls\n- Enter and Space toggle; the panel follows the header in the DOM\n- Target at least 44 px on touch; the focus ring sits on the whole header\n\n### Decisions for the maintainer\n\n1. Where does the chevron sit? a) at the end of the row (recommended: the title stays flush with the page) b) before the title (reads like a tree, good for nested groups)\n2. How are items separated? a) hairlines inside one surface (recommended: calm, one group) b) one card per item (carries more weight when items are independent)\n\n### Acceptance checks\n\n- A story with five items at 320 px without horizontal scroll\n- A keyboard story: Tab reaches each header, Enter opens, the content is next in the tab order\n- A specimen in Light and Dark; reduced motion opens without animating the height\n\n### Size and upgrade notes\n\nM. Nothing breaks on upgrade. New and additive. Apps with a fold of their own swap it at their next upgrade.\n\n### Demo\n\n\u003cdetails>\n\u003csummary>Demo (HTML and CSS, made-up data)\u003c/summary>\n\n```html\n\u003c!doctype html>\n\u003chtml lang="en">\n  \u003ctitle>Disclosure sketch\u003c/title>\n  \u003cstyle>\n    body {\n      margin: 0;\n      padding: 20px;\n      font:\n        15px/1.5 system-ui,\n        sans-serif;\n      color: #181320;\n      background: #fff;\n    }\n    h1 {\n      font-size: 18px;\n      margin: 0 0 4px;\n    }\n    p.hint {\n      margin: 0 0 16px;\n      color: #6b6776;\n      font-size: 13px;\n    }\n    .group {\n      border: 1px solid rgb(36 24 48 / 0.1);\n      border-radius: 14px;\n      overflow: hidden;\n      max-width: 560px;\n    }\n    details + details {\n      border-top: 1px solid rgb(36 24 48 / 0.08);\n    }\n    summary {\n      list-style: none;\n      display: flex;\n      align-items: center;\n      gap: 10px;\n      padding: 14px 16px;\n      min-height: 44px;\n      cursor: pointer;\n      font-weight: 600;\n    }\n    summary::-webkit-details-marker {\n      display: none;\n    }\n    summary::after {\n      content: "";\n      margin-inline-start: auto;\n      width: 8px;\n      height: 8px;\n      border-inline-end: 2px solid #6b6776;\n      border-block-end: 2px solid #6b6776;\n      transform: rotate(45deg);\n      transition: transform 0.15s;\n    }\n    details[open] summary::after {\n      transform: rotate(-135deg);\n    }\n    summary small {\n      font-weight: 400;\n      color: #6b6776;\n    }\n    .panel {\n      padding: 0 16px 16px;\n      color: #383442;\n    }\n    .row {\n      display: flex;\n      justify-content: space-between;\n      gap: 12px;\n      padding: 8px 0;\n      border-top: 1px dashed rgb(36 24 48 / 0.1);\n    }\n    @media (prefers-reduced-motion: reduce) {\n      summary::after {\n        transition: none;\n      }\n    }\n  \u003c/style>\n  \u003ch1>Notification settings\u003c/h1>\n  \u003cp class="hint">Made-up data. The rarely needed groups open in place.\u003c/p>\n  \u003cdiv class="group">\n    \u003cdetails open>\n      \u003csummary>Reminders \u003csmall>2 on\u003c/small>\u003c/summary>\n      \u003cdiv class="panel">\n        \u003cdiv class="row">\u003cspan>Before a deadline\u003c/span>\u003cspan>3 days\u003c/span>\u003c/div>\n        \u003cdiv class="row">\u003cspan>Weekly summary\u003c/span>\u003cspan>Monday\u003c/span>\u003c/div>\n      \u003c/div>\n    \u003c/details>\n    \u003cdetails>\n      \u003csummary>Quiet hours \u003csmall>off\u003c/small>\u003c/summary>\n      \u003cdiv class="panel">\n        \u003cdiv class="row">\u003cspan>From\u003c/span>\u003cspan>22:00\u003c/span>\u003c/div>\n      \u003c/div>\n    \u003c/details>\n    \u003cdetails>\n      \u003csummary>Advanced \u003csmall>3 options\u003c/small>\u003c/summary>\n      \u003cdiv class="panel">\n        \u003cdiv class="row">\u003cspan>Digest format\u003c/span>\u003cspan>Plain text\u003c/span>\u003c/div>\n      \u003c/div>\n    \u003c/details>\n  \u003c/div>\n\u003c/html>\n```\n\n\u003c/details>\n',
  },
  scrub: {
    at: "2026-12-23T01:44:34.222Z",
    terms: 4,
    ok: true,
    results: [
      {
        id: "app",
        label: "The app's name and repository",
        ok: true,
        count: 0,
        matches: [],
      },
      {
        id: "terms",
        label: "The app's private terms (4)",
        ok: true,
        count: 0,
        matches: [],
      },
      {
        id: "routes",
        label: "The app's routes",
        ok: true,
        count: 0,
        matches: [],
      },
      {
        id: "paths",
        label: "File paths and $lib imports",
        ok: true,
        count: 0,
        matches: [],
      },
      {
        id: "mail",
        label: "E-mail addresses",
        ok: true,
        count: 0,
        matches: [],
      },
      {
        id: "links",
        label: "Links outside the library's repository, W3C and MDN",
        ok: true,
        count: 0,
        matches: [],
      },
      {
        id: "refs",
        label: "Bare # references (write the full URL)",
        ok: true,
        count: 0,
        matches: [],
      },
      {
        id: "mentions",
        label:
          "Mentions and references to other repositories (put a package name in backticks)",
        ok: true,
        count: 0,
        matches: [],
      },
      {
        id: "images",
        label: "Images and embedded data",
        ok: true,
        count: 0,
        matches: [],
      },
      {
        id: "demo",
        label: "Demo: loads nothing, no script, at most 20 KB",
        ok: true,
        count: 0,
        matches: [],
      },
    ],
    strangerRead:
      "A settings page with groups that open in place; nothing says which app, organisation or person.",
  },
};
