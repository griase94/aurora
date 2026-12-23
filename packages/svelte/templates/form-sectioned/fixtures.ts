import type { ComponentProps } from "svelte";
import type FormSectioned from "./FormSectioned.svelte";
import type { PersonRecord } from "./FormSectioned.svelte";

type Props = ComponentProps<typeof FormSectioned>;

const person: PersonRecord = {
  id: "p-0031",
  name: "Ayumi Hollowell",
  email: "ayumi.hollowell@example.org",
  notify: true,
  phone: "+49 221 555 0142",
  memberSince: "2021-03-01",
  country: "DE",
  street: "Lindenweg 14",
  postcode: "50674",
  city: "Köln",
  iban: "DE02120300000000202051",
  accountHolder: "",
  role: "reviewer",
  approvalLimitCents: 25_000,
  note: "Covers the workshop claims while Tobiah is away until October.",
};

/** What the reader had typed when the save was refused. */
const typed = {
  ...person,
  email: "imani.rookwood@example.org",
  approvalLimitCents: 80_000,
};

/**
 * Props for every state the manifest lists. `demo.go` shows another state in
 * place, the way a form action's answer would: the Atlas has no server, and
 * no other page to leave for.
 */
export function states(demo: {
  go: (state: string) => void;
}): Record<string, Props> {
  const shared: Props = {
    onsubmit: (event) => {
      event.preventDefault();
      demo.go("saving");
    },
    onretry: () => demo.go("default"),
    // Where the reader would land is another page: here the form stands as stored again.
    ondiscard: () => demo.go("default"),
  };
  const base: Props = {
    ...shared,
    person,
    recordHref: `/people/${person.id}`,
  };
  return {
    default: base,
    new: {
      ...shared,
      create: true,
      onsubmit: (event) => {
        event.preventDefault();
        demo.go("adding");
      },
      ondiscard: () => demo.go("new"),
    },
    // Reached from `new` the fields keep what was typed: no record arrives, so nothing reseeds them.
    adding: {
      ...shared,
      create: true,
      saving: true,
      person: {
        name: "Linh Harrowgate",
        email: "linh.harrowgate@example.org",
        phone: "+49 30 555 0117",
      },
      // Given up, the fields are this state's sample values again: it stays where they belong.
      ondiscard: () => demo.go("adding"),
    },
    refused: {
      ...base,
      form: {
        errors: {
          email: "Imani Rookwood already signs in with this address.",
          approvalLimitCents:
            "A reviewer approves up to €500.00. For more, make them treasurer.",
        },
        values: typed,
      },
    },
    failed: {
      ...base,
      form: {
        message:
          "The changes could not be saved: the connection dropped. Nothing you typed is lost. Try again in a moment.",
        values: { ...person, phone: "+49 221 555 0199" },
      },
    },
    saving: { ...base, saving: true },
    // The app's router held a navigation back; staying clears it.
    leaving: { ...base, held: "/people", onkeep: () => demo.go("default") },
    loading: { ...base, person: null, loading: true },
    error: {
      ...base,
      person: null,
      problem: {
        title: "This person could not be loaded",
        description:
          "The connection dropped on the way. What is stored has not changed.",
      },
    },
    missing: { ...base, person: null },
    long: {
      ...base,
      person: {
        ...person,
        id: "p-0044",
        name: "Maximiliane Oluwaseun-Fitzgerald",
        email: "maximiliane.oluwaseun-fitzgerald@example.org",
        street: "Obere Sankt-Leonhard-Straße 128, Hinterhaus, 3. Stock links",
        postcode: "78112",
        city: "Sankt Georgen im Schwarzwald",
        accountHolder:
          "Erbengemeinschaft Oluwaseun-Fitzgerald und Wintersteiger",
        role: "treasurer",
        approvalLimitCents: null,
        note: "Took over the treasury in spring after two years as a reviewer. Signs for the bank together with Ikenna Brackwater. Away for most of August every year; Priyanka Marlstone stands in and needs the treasurer role for those weeks, which has to be taken back by hand afterwards. Prefers a call over email for anything above a thousand euros.",
      },
      recordHref: "/people/p-0044",
      ondiscard: () => demo.go("long"),
    },
  };
}
