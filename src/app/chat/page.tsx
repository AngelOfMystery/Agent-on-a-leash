import { AppShell } from "@/components/app-shell";
import { AgentChat } from "@/components/agent-chat";
import { OwnerLogin } from "@/components/owner-login";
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
        <OwnerLogin />
      )}
    </AppShell>
  );
}
