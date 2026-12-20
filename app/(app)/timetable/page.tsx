import type { Metadata } from "next";
import { TimetableClient } from "./timetable-client";

export const metadata: Metadata = { title: "Smart Timetable" };

export default function TimetablePage() {
  return <TimetableClient />;
}
