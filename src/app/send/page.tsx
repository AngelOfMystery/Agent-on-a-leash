import type { Metadata } from "next";
import { SendForm } from "@/components/send-form";

export const metadata: Metadata = { title: "Message Maya King" };

/** Public page (no login): the audience picks a platform and writes a comment, review or message, as if on that platform. */
export default function SendPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-12">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-moss">Live demo</p>
      <h1 className="mt-1 font-display text-3xl tracking-tight">Write to Maya King</h1>
      <p className="mt-1 text-[13px] text-muted">
        Pick a platform and write as a customer would: a review, a comment or a private message. It reaches the clinic&apos;s inbox within seconds.
      </p>
      <SendForm />
    </main>
  );
}
