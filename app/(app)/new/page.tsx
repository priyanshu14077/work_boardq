"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import ProjectForm from "@/components/ProjectForm";
import UploadJson from "@/components/UploadJson";
import DraftBoard from "@/components/DraftBoard";

export default function NewProjectPage() {
  return (
    <Suspense>
      <NewProject />
    </Suspense>
  );
}

function NewProject() {
  const initial = useSearchParams().get("tab");
  const [tab, setTab] = useState<"form" | "json" | "ai">(initial === "json" || initial === "ai" ? initial : "form");
  const [drafted, setDrafted] = useState<{ json: string; n: number } | null>(null);
  return (
    <>
      <header className="top">
        <Link href="/boards" className="crumb">
          ← Boards
        </Link>
        <h1>New project</h1>
      </header>
      <main className="page">
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={tab === "form"} onClick={() => setTab("form")}>
            Fill in a form
          </button>
          <button role="tab" aria-selected={tab === "json"} onClick={() => setTab("json")}>
            Upload JSON
          </button>
          <button role="tab" aria-selected={tab === "ai"} onClick={() => setTab("ai")}>
            Describe it
          </button>
        </div>
        {tab === "form" ? (
          <ProjectForm />
        ) : tab === "json" ? (
          // keyed so a fresh draft replaces whatever was in the box
          <UploadJson key={drafted?.n ?? 0} initialText={drafted?.json} source={drafted ? "the drafted board" : ""} />
        ) : (
          <DraftBoard
            onDraft={(json) => {
              setDrafted({ json, n: (drafted?.n ?? 0) + 1 });
              setTab("json");
            }}
          />
        )}
      </main>
    </>
  );
}
