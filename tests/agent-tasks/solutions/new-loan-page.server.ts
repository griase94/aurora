import { fail } from "@sveltejs/kit";
import { TOOLS } from "$lib/loans";
import { addLoan } from "$lib/server/loans";
import type { Actions } from "./$types";

const isDay = (s: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(Date.parse(s)) &&
  new Date(s).toISOString().startsWith(s);

export const actions: Actions = {
  default: async ({ request }) => {
    const data = await request.formData();
    const read = (name: string) => String(data.get(name) ?? "").trim();
    const values = {
      borrower: read("borrower"),
      email: read("email"),
      tool: read("tool"),
      due: read("due"),
      note: read("note"),
    };
    const errors: Partial<Record<keyof typeof values, string>> = {};
    if (!values.borrower) errors.borrower = "Enter who borrows the tool.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email))
      errors.email = "Enter an address like name@example.com.";
    if (!TOOLS.some((t) => t === values.tool))
      errors.tool = "Choose a tool from the list.";
    if (!isDay(values.due)) errors.due = "Enter the day the tool is due back.";
    if (Object.keys(errors).length) return fail(400, { values, errors });
    addLoan(values);
    return { saved: values.borrower };
  },
};
