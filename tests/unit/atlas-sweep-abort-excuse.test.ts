/**
 * The Atlas sweep's abort filter (apps/docs/tests/atlas/_helpers/abort-excuse.ts):
 * an aborted request is excused only when its frame was loaded on the route the
 * sweep just left and the page has since discarded that frame. An abort on the
 * current route, on a route two steps back, or any other failure is a problem.
 */
import { describe, expect, it } from "vitest";
import {
  excusedAbort,
  type FailedRequest,
} from "../../apps/docs/tests/atlas/_helpers/abort-excuse";

const base: FailedRequest = {
  errorText: "net::ERR_ABORTED",
  isSubframe: true,
  frameRoute: "#/c/a",
  currentRoute: "#/c/b",
  previousRoute: "#/c/a",
  frameDetached: true,
};

describe("excusedAbort", () => {
  it("excuses an abort of the frame of the route just left", () => {
    expect(excusedAbort(base)).toBe(true);
  });
  it("does not excuse an abort on the current route", () => {
    expect(
      excusedAbort({ ...base, frameRoute: "#/c/b", previousRoute: "#/c/a" }),
    ).toBe(false);
  });
  it("does not excuse an abort of a route two steps back", () => {
    expect(
      excusedAbort({ ...base, frameRoute: "#/c/z", previousRoute: "#/c/a" }),
    ).toBe(false);
  });
  it("does not excuse a frame the page still shows", () => {
    expect(excusedAbort({ ...base, frameDetached: false })).toBe(false);
  });
  it("does not excuse the main frame or an unknown frame route", () => {
    expect(excusedAbort({ ...base, isSubframe: false })).toBe(false);
    expect(excusedAbort({ ...base, frameRoute: undefined })).toBe(false);
  });
  it("never excuses a failure that is not an abort", () => {
    expect(
      excusedAbort({ ...base, errorText: "net::ERR_CONNECTION_REFUSED" }),
    ).toBe(false);
  });
});
