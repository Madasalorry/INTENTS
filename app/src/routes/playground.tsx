import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { PlaygroundPage } from "@/components/playground/page";
import { t } from "@/lib/copy";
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
      {state === "checking" ? (
        <p>{t("playgroundChecking")}</p>
      ) : (
        <div className="grid gap-3">
          <p>{t("playgroundOwnerOnly")}</p>
          {/* 2026-11-16: this used to be a dead end — no link out, just this sentence. */}
          <Link to="/login" className="min-h-11 rounded-full border border-line px-4 py-2 text-sm">
            {t("playgroundSignIn")}
          </Link>
        </div>
      )}
    </main>
  );
}

export const Route = createFileRoute("/playground")({ component: OwnerOnly });
