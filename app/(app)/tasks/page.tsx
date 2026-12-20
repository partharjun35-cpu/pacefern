import type { Metadata } from "next";
import { TasksClient } from "./tasks-client";

export const metadata: Metadata = { title: "Task Manager" };

export default function TasksPage() {
  return <TasksClient />;
}
