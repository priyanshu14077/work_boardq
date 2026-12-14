"use client";

import { useLayoutEffect, useRef } from "react";
import { ArrowUp } from "lucide-react";
import Spark from "./Spark";

export const DRAFT_EXAMPLES = [
  {
    label: "Website relaunch",
    text: "Relaunch the studio website by March. Done: repo and hosting. Still to do: pick heading type (Ana), write three case studies, point the domain at Vercel, add privacy-friendly analytics. Waiting on the client for final logo files.",
  },
  {
    label: "App beta",
    text: "Two-week mobile app beta. Fix the login crash first. Recruit 20 testers (Sam), set up TestFlight, write the feedback form. Waiting on Apple review.",
  },
  {
    label: "Hiring a designer",
    text: "Hire a product designer this quarter. Write the job post, list it on three boards, screen portfolios, two interview rounds, reference checks, offer. Budget approval from finance is pending.",
  },
];

/** The "describe it" box: free text in, a drafted board out. Used on the dashboard and the New board page. */
export default function Composer({
  value,
  onChange,
  onSubmit,
  busy = false,
  autoFocus = false,
  title = "Describe a project",
  submitLabel = "Draft board",
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  busy?: boolean;
  autoFocus?: boolean;
  title?: string;
  submitLabel?: string;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const ready = value.trim().length >= 10;

  // Grow with the text, up to a comfortable height.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 76), 320)}px`;
  }, [value]);

  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) onSubmit();
      }}
    >
      <label className="composer-head" htmlFor="describe">
        <Spark size={15} />
        {title}
      </label>
      <textarea
        id="describe"
        ref={box}
        value={value}
        disabled={busy}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            if (ready && !busy) onSubmit();
          }
        }}
        placeholder="What are you working on? Paste notes, a brief or a to-do list: what's done, what's next, who's on it, what you're waiting for."
      />
      <div className="composer-foot">
        {value.trim() ? (
          <span className="hint">⌘Enter to draft. Nothing is created until you confirm.</span>
        ) : (
          <div className="chips" aria-label="Examples">
            {DRAFT_EXAMPLES.map((x) => (
              <button type="button" key={x.label} className="chip" onClick={() => onChange(x.text)}>
                {x.label}
              </button>
            ))}
          </div>
        )}
        <span className="spacer" />
        <button className="ai" disabled={!ready || busy}>
          {submitLabel}
          <ArrowUp size={15} />
        </button>
      </div>
    </form>
  );
}
