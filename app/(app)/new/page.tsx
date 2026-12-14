"use client";

import Link from "next/link";
import { useState } from "react";
import ProjectForm from "@/components/ProjectForm";
import UploadJson from "@/components/UploadJson";

export default function NewProject() {
  const [tab, setTab] = useState<"form" | "json">("form");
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
        </div>
        {tab === "form" ? <ProjectForm /> : <UploadJson />}
      </main>
    </>
  );
}
