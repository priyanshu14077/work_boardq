import { notFound } from "next/navigation";
import { readBoard } from "@/lib/store";
import BoardView from "@/components/BoardView";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const board = await readBoard((await params).slug).catch(() => null);
  if (!board) notFound();
  return <BoardView initial={board} />;
}
