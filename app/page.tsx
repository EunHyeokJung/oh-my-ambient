import type { Metadata } from "next";
import { Dashboard } from "../components/Dashboard";

export const metadata: Metadata = {
  title: "Oh My Ambient",
  description: "A customizable ambient display for macOS.",
};

export default function Home() {
  return <Dashboard />;
}
