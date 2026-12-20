import type { Metadata } from "next";
import { ExamsClient } from "./exams-client";

export const metadata: Metadata = { title: "Exam Preparation" };

export default function ExamsPage() {
  return <ExamsClient />;
}
