/**
 * The records of a made-up field-service app, for the pages that show a whole
 * app frame: a list of jobs, and what one job holds. Every site, person and
 * amount is invented; money is integer cents.
 */
import type { Tone } from "@aurora/svelte/tone";

export interface FieldJob {
  id: number;
  title: string;
  site: string;
  due: string;
  technician: string | null;
  status: { label: string; tone: Tone };
  cents: number;
  customer: string;
  contract: string;
}

const UNASSIGNED = { label: "No technician", tone: "warn" } as const;
const PLANNED = { label: "Planned", tone: "info" } as const;
const LATE = { label: "Late", tone: "critical" } as const;
const PARTS = { label: "Parts ordered", tone: "neutral" } as const;

const OWNERS: Record<string, string> = {
  "Mill Road": "Mill Road Housing",
  "Harbour Court": "Harbour Court management",
  "Orchard Road": "Orchard Road Nursery",
  "Station Square": "Station Square Offices",
  "Garden Street": "Garden Street Bakery",
  "Castle Hill": "Castle Hill Residents",
};

const row = (
  id: number,
  title: string,
  site: string,
  due: string,
  technician: string | null,
  status: FieldJob["status"],
  cents: number,
): FieldJob => ({
  id,
  title,
  site,
  due,
  technician,
  status,
  cents,
  // A street has one owner here, and a regular visit belongs to a care plan.
  customer: OWNERS[site.replace(/ \d+$/, "")] ?? "Private customer",
  contract: /service|inspection|balance/i.test(title)
    ? "Care plan, yearly"
    : "Repairs, by the hour",
});

export const FIELD_JOBS: FieldJob[] = [
  row(
    1041,
    "Boiler service",
    "Mill Road 4",
    "Today, 10:30",
    null,
    UNASSIGNED,
    18_900,
  ),
  row(
    1042,
    "Leak under the kitchen sink",
    "Harbour Court 12",
    "Today, 13:00",
    "Ines Falk",
    LATE,
    24_500,
  ),
  row(
    1043,
    "Annual inspection, heat pump",
    "Orchard Road 31",
    "Tomorrow, 08:00",
    "Tom Reed",
    PLANNED,
    32_000,
  ),
  row(
    1044,
    "Replace the circulation pump",
    "Station Square 2",
    "Tomorrow, 11:15",
    "Ines Falk",
    PARTS,
    61_250,
  ),
  row(
    1045,
    "Radiator stays cold",
    "Mill Road 9",
    "Thursday, 09:00",
    null,
    UNASSIGNED,
    12_400,
  ),
  row(
    1046,
    "Fit a water softener",
    "Garden Street 18",
    "Thursday, 14:30",
    "Priya Shah",
    PLANNED,
    89_900,
  ),
  row(
    1047,
    "Pressure drops overnight",
    "Harbour Court 3",
    "Friday, 08:45",
    "Tom Reed",
    PLANNED,
    15_700,
  ),
  row(
    1048,
    "Thermostat swap, four rooms",
    "Castle Hill 7",
    "Friday, 12:00",
    null,
    UNASSIGNED,
    43_600,
  ),
  row(
    1049,
    "Drain camera survey",
    "Orchard Road 5",
    "Monday, 10:00",
    null,
    UNASSIGNED,
    27_800,
  ),
  row(
    1050,
    "Boiler service",
    "Station Square 14",
    "Monday, 13:30",
    "Tom Reed",
    PLANNED,
    18_900,
  ),
  row(
    1051,
    "Underfloor heating, bleed and balance",
    "Garden Street 2",
    "Tuesday, 09:30",
    "Ines Falk",
    PARTS,
    36_300,
  ),
  row(
    1052,
    "Expansion tank replacement",
    "Castle Hill 21",
    "Wednesday, 08:00",
    "Tom Reed",
    PLANNED,
    29_500,
  ),
];

const TRAVEL = 3_500;

/** What job 1042, the one with a history, has cost. */
const FIELD_COSTS: { what: string; cents: number }[] = [
  { what: "Travel", cents: TRAVEL },
  { what: "Labour, two hours", cents: 14_000 },
  { what: "Seal and trap", cents: 7_000 },
];

/** What was written about job 1042. */
const FIELD_NOTES: { who: string; when: string; what: string }[] = [
  {
    who: "Ines Falk",
    when: "Today, 09:12",
    what: "The customer is at home until noon. The meter cupboard is locked, the key is with the caretaker.",
  },
  {
    who: "Office",
    when: "Yesterday, 16:40",
    what: "Second visit agreed. The first repair held for two weeks.",
  },
  {
    who: "Tom Reed",
    when: "Monday, 11:05",
    what: "Trap and seal replaced. The pipe behind the panel looks old and should be watched.",
  },
  {
    who: "Office",
    when: "Monday, 08:30",
    what: "Reported by phone: water under the sink since the weekend, no damage to the floor so far.",
  },
];

/** What a job has cost so far. */
export const costsOf = (job: FieldJob) =>
  job.id === 1042
    ? FIELD_COSTS
    : [
        { what: "Travel", cents: TRAVEL },
        { what: "Labour and parts", cents: job.cents - TRAVEL },
      ];

/** What a record tells about a job beside its facts. */
export const notesOf = (job: FieldJob) =>
  job.id === 1042
    ? FIELD_NOTES
    : [
        {
          who: "Office",
          when: "Monday, 09:20",
          what: "Booked by phone. The customer hears the evening before when we come.",
        },
      ];
