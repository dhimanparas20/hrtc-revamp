import Link from "next/link";
import { SEARCH_OPEN } from "@/lib/search-open";
import { T } from "@/components/language";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-3xl font-bold"><T>This page does not exist</T></h1>
      <p className="mt-2 text-muted"><T>The link may be old or mistyped.</T></p>
      <Link href="/" className="btn btn-primary mt-6"><T>{SEARCH_OPEN ? "Search buses" : "Go to the home page"}</T></Link>
    </div>
  );
}
