import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="min-h-screen grid place-content-center gap-4 bg-sand-canvas text-ink text-center">
      <h1 className="text-page-title font-archivo">Page not found</h1>
      <Link className="text-rust underline" href="/dashboard">Go to dashboard</Link>
    </main>
  );
}
