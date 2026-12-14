import { notFound } from "next/navigation";
import { readBoard } from "@/lib/store";
import ProjectForm from "@/components/ProjectForm";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ params }: { params: Promise<{ slug: string }> }) {
  const board = await readBoard((await params).slug).catch(() => null);
  if (!board) notFound();
  return <ProjectForm existing={board} />;
}
