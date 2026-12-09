import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="text-center">
        <p className="font-display text-3xl text-ink">Page not found</p>
        <Link href="/" className="mt-4 inline-block text-[13px] font-semibold text-moss">Back to the inbox</Link>
      </div>
    </main>
  );
}
