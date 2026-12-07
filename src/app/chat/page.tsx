import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { AgentChat } from "@/components/agent-chat";
import { OWNER_HANDLE } from "@/lib/owner";
import { getShellData } from "@/lib/page-data";

export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const shell = await getShellData();
  const isOwner = shell.viewer.handle === OWNER_HANDLE;
  return (
    <AppShell {...shell} showRail={false}>
      {isOwner ? (
        <AgentChat />
      ) : (
        <div className="px-6 py-16 text-center">
          <p className="font-display text-2xl text-ink">Shop owner dashboard</p>
          <p className="mt-3 text-sm text-muted">
            Log in as the shop owner from the account switcher to manage the agent.
          </p>
          <Link href="/" className="mt-6 inline-block rounded-full bg-moss px-5 py-2 text-sm font-semibold text-white">
            Back to feed
          </Link>
        </div>
      )}
    </AppShell>
  );
}
