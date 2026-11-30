/**
 * "Markdown for agents": every component page has a plain-Markdown
 * twin, `c/<slug>.md`, that kit-gen writes from the same facts. This row opens
 * it or copies it, so a person can hand a language model exactly what the page
 * says without a scraper or a screenshot. The row is a link and one button:
 * nothing loads until the button is pressed.
 *
 * A Start or Foundations page has no component facts, so its twin is the page's
 * own prose, `p/<slug>.md`; it names itself with `title` (the title its
 * `<Meta>` carries): `<KitAgentLinks title="Foundations/Color" />`.
 */
import React, { useEffect, useRef, useState } from "react";
import { announce, ensureAnnouncer } from "@aurora/svelte/a11y";
import { kebab, pageSlug } from "../../src/lib/kit/slug";
import { STRINGS } from "../../src/lib/kit/handbuch/strings";
import { useKitPage } from "./use-kit";
import "./example.css";

const T = STRINGS.agentLinks;

export function KitAgentLinks({ title }: { title?: string }) {
  return title ? (
    <AgentLinksRow href={`./p/${pageSlug(title)}.md`} />
  ) : (
    <ComponentAgentLinks />
  );
}

function ComponentAgentLinks() {
  const { kit, name } = useKitPage();
  return <AgentLinksRow href={`./c/${kit.slug ?? kebab(name)}.md`} />;
}

function AgentLinksRow({ href }: { href: string }) {
  const button = useRef<HTMLButtonElement>(null);
  const [phase, setPhase] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    ensureAnnouncer();
    return () => clearTimeout(timer.current);
  }, []);

  /** The page's Markdown as text; a failed request rejects, so the copy fails with it. */
  async function markdown(): Promise<string> {
    const res = await fetch(href);
    if (!res.ok) throw new Error(String(res.status));
    return res.text();
  }

  async function copy() {
    clearTimeout(timer.current);
    let next: "copied" | "failed" = "copied";
    try {
      // Safari only writes to the clipboard inside the press that asked, and
      // an awaited fetch ends it. Handing `write` the pending Blob keeps the
      // gesture: the browser resolves it while the write is already granted.
      if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
        const blob = markdown().then(
          (text) => new Blob([text], { type: "text/plain" }),
        );
        await navigator.clipboard.write([
          new ClipboardItem({ "text/plain": blob }),
        ]);
      } else await navigator.clipboard.writeText(await markdown());
      announce(T.copiedAnnouncement, { from: button.current });
    } catch {
      next = "failed";
      announce(T.failedAnnouncement, { from: button.current });
    }
    setPhase(next);
    timer.current = setTimeout(() => setPhase("idle"), 3000);
  }

  return (
    <div className="kit-agent-links" data-kit-block="agent-links">
      <span className="kit-agent-label">{T.label}</span>
      <span className="kit-agent-actions">
        <button ref={button} type="button" onClick={copy}>
          {phase === "copied"
            ? T.copied
            : phase === "failed"
              ? T.failed
              : T.copy}
        </button>
        <a href={href} target="_blank" rel="noreferrer">
          {T.open}
        </a>
      </span>
    </div>
  );
}
