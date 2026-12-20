import type { Metadata } from "next";
import { ResourcesClient } from "./resources-client";

export const metadata: Metadata = { title: "Resources" };

export default function ResourcesPage() {
  return <ResourcesClient />;
}