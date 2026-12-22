import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Admin", template: "%s | Pahadi Bus admin" }, robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return children;
}
