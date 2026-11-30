import { describe, expect, it, vi } from "vitest";
import {
  fetchJsonOrSignIn,
  SignedOutError,
  signInHref,
} from "@aurora/svelte/list-query";

function answer(init: Partial<Response>): typeof fetch {
  return vi.fn(async () => init as Response) as unknown as typeof fetch;
}

describe("fetchJsonOrSignIn", () => {
  it("returns the JSON of a good answer", async () => {
    const onSignedOut = vi.fn();
    const out = await fetchJsonOrSignIn<{ a: number }>("/x", {
      onSignedOut,
      fetch: answer({
        ok: true,
        status: 200,
        type: "basic",
        json: async () => ({ a: 1 }),
      }),
    });
    expect(out).toEqual({ a: 1 });
    expect(onSignedOut).not.toHaveBeenCalled();
  });

  it("sends a run-out session to sign in instead of parsing the sign-in page", async () => {
    for (const res of [
      { ok: false, status: 0, type: "opaqueredirect" as const },
      { ok: false, status: 401, type: "basic" as const },
    ]) {
      const onSignedOut = vi.fn();
      await expect(
        fetchJsonOrSignIn("/x", { onSignedOut, fetch: answer(res) }),
      ).rejects.toBeInstanceOf(SignedOutError);
      expect(onSignedOut).toHaveBeenCalledOnce();
    }
  });

  it("asks without following redirects", async () => {
    const f = answer({
      ok: true,
      status: 200,
      type: "basic",
      json: async () => ({}),
    });
    await fetchJsonOrSignIn("/x", { onSignedOut: () => {}, fetch: f });
    expect(f).toHaveBeenCalledWith(
      "/x",
      expect.objectContaining({ redirect: "manual" }),
    );
  });

  it("rejects any other failure as a plain error", async () => {
    await expect(
      fetchJsonOrSignIn("/x", {
        onSignedOut: () => {},
        fetch: answer({ ok: false, status: 500, type: "basic" }),
      }),
    ).rejects.not.toBeInstanceOf(SignedOutError);
  });

  it("builds the sign-in address with the way back", () => {
    expect(signInHref("/app/mitglieder?q=Anna")).toBe(
      "/sign-in?redirectTo=%2Fapp%2Fmitglieder%3Fq%3DAnna",
    );
  });
});
