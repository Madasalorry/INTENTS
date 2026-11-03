import { Link } from "@tanstack/react-router";
import { t } from "./copy";

export function NotFoundComponent() {
  return (
    <main
      className={
        "flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center " +
        "bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50"
      }
    >
      <h1 className="text-lg font-semibold">{t("notFoundTitle")}</h1>
      <p className="max-w-md text-sm text-zinc-500 dark:text-zinc-400">{t("notFoundBody")}</p>
      <Link to="/" className="text-sm underline">
        {t("notFoundHome")}
      </Link>
    </main>
  );
}
