// @vitest-environment node
// The type-money merge contract: with it, cn() keeps the roles and the
// caller's classes that the roles do not replace. The first block pins the
// losses WITHOUT it, so the day tailwind-merge learns the roles by itself
// this test says the module can go.
import { describe, it, expect } from "vitest";
import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge, twMerge } from "tailwind-merge";
import { withTypeMoneyMerge } from "./type-money.merge";

const merge = extendTailwindMerge(withTypeMoneyMerge);
const cn = (...inputs: ClassValue[]) => merge(clsx(inputs));
const words = (s: string) => s.split(" ").sort();

describe("without the contract (stock twMerge)", () => {
  it("reads the roles as text colours and drops things silently", () => {
    expect(twMerge("text-kpi-label", "text-primary")).toBe("text-primary");
  });
});

describe("with withTypeMoneyMerge", () => {
  it("a colour after a role keeps the role", () => {
    expect(words(cn("text-kpi-label", "text-primary"))).toEqual(
      words("text-kpi-label text-primary"),
    );
  });

  it.each(["text-kpi-label", "text-caps-label"])(
    "%s replaces an earlier size, weight, tracking, leading and ink",
    (role) => {
      expect(
        cn(
          "text-sm font-semibold tracking-wide leading-5 text-ink-900 uppercase",
          role,
        ),
      ).toBe(`uppercase ${role}`);
    },
  );

  it("one caps role at a time: the later wins", () => {
    expect(cn("text-kpi-label", "text-caps-label")).toBe("text-caps-label");
    expect(cn("text-caps-label", "text-kpi-label")).toBe("text-kpi-label");
  });

  it("a size after a caps role keeps both (one-directional by design; retune via --caps-label-size)", () => {
    expect(words(cn("text-caps-label", "text-xs"))).toEqual(
      words("text-caps-label text-xs"),
    );
  });

  it("leaves unrelated merges alone", () => {
    expect(cn("px-2 text-sm", "px-4 text-base")).toBe("px-4 text-base");
    expect(cn("text-ink-500", "text-ink-900")).toBe("text-ink-900");
  });
});
