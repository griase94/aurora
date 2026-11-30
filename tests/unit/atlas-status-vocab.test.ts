/**
 * The Atlas's status badges say the words the shared publicStatus gives
 * (the cross-lane contract): Stable, Beta, Deprecated; nothing for
 * a component that is not on show.
 */
import { describe, expect, it } from "vitest";
import { publicStatus } from "../../apps/docs/src/lib/kit/showcase/status-vocab";
import { publicStatus as shared } from "../../apps/docs/src/lib/kit/status-ladder";

describe("Atlas public status", () => {
  it("maps every mark onto the shared words", () => {
    expect(publicStatus("stable")).toBe("stable");
    expect(publicStatus("unreviewed")).toBe("beta");
    expect(publicStatus("gap")).toBe("beta");
    expect(publicStatus("deprecated")).toBe("deprecated");
    expect(publicStatus("none")).toBeNull();
  });
  it("deprecated wins over any rung", () => {
    expect(shared("stable", true)).toBe("Deprecated");
    expect(shared("gap")).toBe("Beta");
    expect(shared("unverified")).toBe("Beta");
    expect(shared("stable")).toBe("Stable");
  });
});
