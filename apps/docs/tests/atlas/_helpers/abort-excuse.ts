/** The sweep's one excuse for a failed request (sweep.spec.ts). */

export interface FailedRequest {
  errorText: string | undefined;
  /** False for the page's own document and for a service worker's request. */
  isSubframe: boolean;
  /** The route the sweep was on when the request's frame was attached. */
  frameRoute: string | undefined;
  /** The route the sweep is on now. */
  currentRoute: string;
  /** The route the sweep left to reach the current one. */
  previousRoute: string | undefined;
  /** The page has discarded the frame by the time the problems are read. */
  frameDetached: boolean;
}

/**
 * A stage frame the page replaced while it was still loading has its loads
 * aborted by the browser: the frame being discarded, not a broken request.
 * That excuse covers exactly one case: the frame was attached on the route the
 * sweep just left and is gone. An abort on the current route, or of a frame
 * from any route before the previous one, stays a problem, as does any failure
 * that is not an abort.
 */
export function excusedAbort(r: FailedRequest): boolean {
  return (
    r.isSubframe &&
    r.errorText === "net::ERR_ABORTED" &&
    r.frameDetached &&
    r.frameRoute !== undefined &&
    r.frameRoute === r.previousRoute &&
    r.frameRoute !== r.currentRoute
  );
}
