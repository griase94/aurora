/**
 * The small parts the data blocks share: a keyboard-reachable scroll region,
 * breakable code, `code` spans in a sentence and the one Copy button.
 *
 * They are the React twins of the Svelte parts of the same names in
 * `apps/docs/src/lib/kit/handbuch/`, and they break text by the same rules
 * (`breakable.ts`, `inline.ts` are plain TypeScript and shared).
 */
import React, { useEffect, useRef, useState } from "react";
import { Unstyled } from "@storybook/addon-docs/blocks";
import { announce, ensureAnnouncer } from "@aurora/svelte/a11y";
import { codePieces } from "../../src/lib/kit/handbuch/breakable";
import { inlineParts } from "../../src/lib/kit/handbuch/inline";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import "./blocks.css";

/**
 * The root of every data block: Storybook's `Unstyled` (so the page's prose
 * rules do not reach in) and the `kit-block` hook the stylesheet hangs on.
 * `data-kit-block` names the chapter for tests and for a reader's devtools.
 */
export function Block({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  return (
    <Unstyled>
      <div className="kit-block not-prose" data-kit-block={name}>
        {children}
      </div>
    </Unstyled>
  );
}

/** A path, an import line or a code token, breaking only after `/` and at its spaces. */
export function CodeText({ text }: { text: string }) {
  return (
    <>
      {codePieces(text).map((p, i) => (
        <React.Fragment key={i}>
          {p.nowrap ? <span className="kit-nowrap">{p.text}</span> : p.text}
          {p.breakAfter ? <wbr /> : null}
        </React.Fragment>
      ))}
    </>
  );
}

/** One line of page text with `code` spans rendered as code. */
export function InlineText({ text }: { text: string }) {
  return (
    <>
      {inlineParts(text).map((p, i) =>
        p.code ? (
          <code key={i} className="kit-code">
            <CodeText text={p.text} />
          </code>
        ) : (
          <React.Fragment key={i}>{p.text}</React.Fragment>
        ),
      )}
    </>
  );
}

/**
 * A horizontal scroll region a keyboard can reach. While the content
 * overflows it is a named tab stop (axe `scrollable-region-focusable`); when
 * everything fits it is a plain box. `data-kit-more` fades the cut edge
 * (preview.css).
 */
export function ScrollRegion({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);
  const [more, setMore] = useState(false);

  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const sync = () => {
      const wide = node.scrollWidth > node.clientWidth;
      setOverflows(wide);
      setMore(
        wide && node.scrollLeft + node.clientWidth < node.scrollWidth - 1,
      );
    };
    sync();
    node.addEventListener("scroll", sync, { passive: true });
    const watch =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(sync);
    watch?.observe(node);
    if (node.firstElementChild) watch?.observe(node.firstElementChild);
    return () => {
      node.removeEventListener("scroll", sync);
      watch?.disconnect();
    };
  }, []);

  return (
    <div
      ref={el}
      className="kit-scroll"
      role={overflows ? "region" : undefined}
      aria-label={overflows ? label : undefined}
      tabIndex={overflows ? 0 : undefined}
      data-kit-more={more ? "" : undefined}
    >
      {children}
    </div>
  );
}

/**
 * Holds a heavy block back by one task. The argstables are the page's biggest
 * React subtree and sit far below the fold (chapters 09 and 10); mounting them
 * in the page's own first task made that task the longest of the load. The
 * block mounts from a zero timeout after the first commit and holds its height
 * meanwhile, so nothing below it moves.
 */
export function Deferred({
  minHeight,
  children,
}: {
  minHeight: string;
  children: React.ReactNode;
}) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 0);
    return () => clearTimeout(timer);
  }, []);
  if (!ready)
    return <div aria-busy="true" style={{ minHeight }} data-kit-deferred="" />;
  return <>{children}</>;
}

/** The Handbuch's one Copy button: it speaks through the page's polite region. */
export function CopyButton({
  text,
  label,
  onFail,
}: {
  text: string;
  label: string;
  onFail?: () => void;
}) {
  const T = STRINGS.copy;
  const button = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    ensureAnnouncer();
    return () => clearTimeout(timer.current);
  }, []);

  async function copy() {
    clearTimeout(timer.current);
    let next: "copied" | "failed" = "copied";
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(text);
      announce(T.copiedAnnouncement, { from: button.current });
    } catch {
      next = "failed";
      announce(T.failedAnnouncement, { from: button.current });
      onFail?.();
    }
    setPhase(next);
    timer.current = setTimeout(
      () => setPhase("idle"),
      next === "failed" ? 4000 : 1600,
    );
  }

  return (
    <button
      ref={button}
      type="button"
      className="kit-copy"
      aria-label={label}
      onClick={copy}
    >
      <svg
        viewBox="0 0 24 24"
        width="16"
        height="16"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        data-copied={phase === "copied" ? "" : undefined}
      >
        {phase === "copied" ? (
          <path d="M20 6 9 17l-5-5" />
        ) : (
          <>
            <rect width="14" height="14" x="8" y="8" rx="2" />
            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
          </>
        )}
      </svg>
      <span>
        {phase === "copied" ? T.copied : phase === "failed" ? T.failed : T.copy}
      </span>
    </button>
  );
}
