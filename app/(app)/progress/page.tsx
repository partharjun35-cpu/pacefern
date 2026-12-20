import type { Metadata } from "next";
import { ProgressClient } from "./progress-client";

export const metadata: Metadata = { title: "Progress Tracker" };

export default function ProgressPage() {
  return <ProgressClient />;
}
