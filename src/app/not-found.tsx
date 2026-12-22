import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-6 py-24 text-center">
      <h1 className="text-3xl font-bold">This page does not exist</h1>
      <p className="mt-2 text-muted">The link may be old or mistyped.</p>
      <Link href="/" className="btn btn-primary mt-6">Search buses</Link>
    </div>
  );
}
