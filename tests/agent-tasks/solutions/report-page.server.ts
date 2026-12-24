import { fail } from "@sveltejs/kit";
import { TOOLS } from "$lib/loans";
import type {
  ReportResult,
  ReportValues,
} from "$lib/screens/public-submission/PublicSubmission.svelte";
import { addReport } from "$lib/server/reports";
import type { Actions } from "./$types";

const isDay = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(Date.parse(s)) &&
  new Date(s).toISOString().startsWith(s);

export const actions = {
  default: async ({ request }) => {
    const data = await request.formData();
    const read = (name: string) => String(data.get(name) ?? "").trim();
    const cost = read("cost");
    const values: ReportValues = {
      tool: read("tool"),
      date: read("date"),
      cost: /^\d+$/.test(cost) ? Number(cost) : null,
      email: read("email"),
    };
    const photo = data.get("photo");
    const errors: Extract<ReportResult, { ok: false }>["errors"] = {};
    if (!TOOLS.some((t) => t === values.tool))
      errors.tool = "Choose a tool from the list.";
    if (!isDay(values.date)) errors.date = "Enter the day the tool broke.";
    if (values.cost === null)
      errors.cost = "Enter what a repair would cost, or an estimate.";
    if (
      !(photo instanceof File) ||
      !photo.size ||
      !photo.type.startsWith("image/")
    )
      errors.photo = "Add a photo of the damage.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))
      errors.email = "Enter an address like name@example.com.";
    if (
      Object.keys(errors).length ||
      values.cost === null ||
      !(photo instanceof File)
    )
      return fail(400, { ok: false, errors, values } satisfies ReportResult);
    const { reference } = addReport({
      ...values,
      cost: values.cost,
      photo: photo.name,
    });
    return {
      ok: true,
      reference,
      values,
      photoName: photo.name,
    } satisfies ReportResult;
  },
} satisfies Actions;
