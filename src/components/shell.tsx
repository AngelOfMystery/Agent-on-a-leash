import Link from "next/link";
import type { ReactNode } from "react";
import { AutoRefresh, LogoutButton } from "@/components/owner-login";

const NAV = [
  { href: "/", label: "Inbox", id: "inbox" },
  { href: "/bookings", label: "Bookings", id: "bookings" },
  { href: "/marketing", label: "Marketing", id: "marketing" },
  { href: "/dashboard", label: "Dashboard", id: "dashboard" },
] as const;

/** App chrome for the owner's pages. Refreshes data every 15 s, in step with the agent loop. */
export function Shell({ active, business, children }: { active: (typeof NAV)[number]["id"]; business: string; children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <AutoRefresh seconds={15} />
      <header className="sticky top-0 z-30 border-b border-line bg-shell/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center gap-4 px-4 py-3">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-moss">Review desk</p>
            <p className="truncate text-[13px] font-semibold text-ink">{business}</p>
          </div>
          <nav className="ml-auto flex gap-1">
            {NAV.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${
                  active === item.id ? "bg-moss text-shell" : "text-muted hover:bg-card hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <LogoutButton />
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">{children}</main>
      <DemoQrCodes />
    </div>
  );
}

/** For live demos: scan to open this app, or the public form to send a comment. Wide screens only, beside the content. */
const QR_CODES = [
  { src: "/qr/platform.jpg", alt: "QR code: open the platform (this app)" },
  { src: "/qr/sender.jpg", alt: "QR code: open the public form to send a comment, review or message" },
];

function DemoQrCodes() {
  return (
    <aside className="fixed right-4 top-1/2 z-20 hidden w-36 -translate-y-1/2 flex-col gap-4 xl:flex" aria-label="Demo QR codes">
      {QR_CODES.map((q) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={q.src} src={q.src} alt={q.alt} width={495} height={640} className="h-auto w-full rounded-xl bg-white shadow-sm" />
      ))}
    </aside>
  );
}
