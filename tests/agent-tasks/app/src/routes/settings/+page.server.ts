import type { Actions, PageServerLoad } from "./$types";

let reminders = true;

export const load: PageServerLoad = () => ({ reminders });

export const actions: Actions = {
  default: async ({ request }) => {
    reminders = (await request.formData()).get("reminders") === "on";
    return { saved: true };
  },
};
