"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ProjectForm from "@/components/ProjectForm";
import UploadJson from "@/components/UploadJson";
import DraftBoard from "@/components/DraftBoard";

type Tab = "ai" | "form" | "json";
const TABS: { id: Tab; label: string }[] = [
  { id: "ai", label: "Describe it" },
  { id: "form", label: "Blank board" },
  { id: "json", label: "Import JSON" },
];

export default function NewProjectPage() {
  return (
    <Suspense>
      <NewProject />
    </Suspense>
  );
}

function NewProject() {
  const asked = useSearchParams().get("tab");
  const [tab, setTab] = useState<Tab>(asked === "json" || asked === "form" ? asked : "ai");
  const [handed, setHanded] = useState<{ json: string; n: number } | null>(null);

  return (
    <div className={`wrap${tab === "ai" ? "" : " narrow"}`}>
      <header className="ph" style={{ paddingBottom: 0 }}>
        <div>
          <h1>New board</h1>
          <p>
            {tab === "ai"
              ? "Describe the project in your own words. Lanes drafts the columns and cards; you review it before anything is saved."
              : tab === "form"
                ? "Start empty and set the columns and labels yourself."
                : "Bring a board exported from Lanes, or any JSON in the template's shape."}
          </p>
        </div>
      </header>
      <div className="seg" role="tablist" aria-label="How to start">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      {/* Kept mounted while hidden, so a draft under review survives a look at the other tabs. */}
      <div hidden={tab !== "ai"}>
        <DraftBoard
          onEditJson={(json) => {
            setHanded({ json, n: (handed?.n ?? 0) + 1 });
            setTab("json");
          }}
        />
      </div>
      {tab === "ai" ? null : tab === "form" ? (
        <ProjectForm />
      ) : (
        // keyed so a fresh hand-off replaces whatever was in the box
        <UploadJson key={handed?.n ?? 0} initialText={handed?.json} source={handed ? "the drafted board" : ""} />
      )}
    </div>
  );
}
