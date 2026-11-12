import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PlaygroundPage } from "@/components/playground/page";
import { playgroundAccess } from "@/lib/playground-publish.functions";

// Owner only: the server checks the owner (`requireOwner`) before the page shows. Mock data only.
function OwnerOnly() {
  const [state, setState] = useState<"checking" | "ok" | "no">("checking");
  useEffect(() => {
    playgroundAccess()
      .then(() => setState("ok"))
      .catch(() => setState("no"));
  }, []);
  if (state === "ok") return <PlaygroundPage />;
  return (
    <main className="grid min-h-dvh place-items-center bg-bg p-6 text-center text-ink">
      <p>
        {state === "checking"
          ? "Checking access…"
          : "The design playground is for the owner only. Sign in as the owner."}
      </p>
    </main>
  );
}

export const Route = createFileRoute("/playground")({ component: OwnerOnly });
