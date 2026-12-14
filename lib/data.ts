import "server-only";
import { cache } from "react";
import { listBoards } from "./store";

/** One board listing per request, shared by the sidebar (layout) and the dashboard (page). */
export const boardList = cache(listBoards);
