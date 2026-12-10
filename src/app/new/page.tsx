import type { Metadata } from "next";
import { NewHome } from "@/components/new-home";

// #3602: a candidate homepage beside `/`; not indexed until the owner picks it.
export const metadata: Metadata = { title: "AdBrain", robots: { index: false, follow: false } };

export default function NewPage() {
  return <NewHome />;
}
