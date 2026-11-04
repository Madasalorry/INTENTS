import { Link } from "@tanstack/react-router";
import { t } from "./copy";

export function NotFoundComponent() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-black py-8 text-center text-white">
      <h1 className="px-6 text-xl font-semibold sm:text-2xl">{t("notFoundTitle")}</h1>
      <div className="aspect-[21/9] max-h-[482px] w-full overflow-hidden">
        <img
          src="/not-found.jpg"
          alt={t("notFoundImageAlt")}
          className="size-full object-none object-center"
        />
      </div>
      <Link
        to="/"
        className="inline-flex min-h-11 items-center justify-center rounded-full bg-white px-8 py-3 text-base font-semibold text-black"
      >
        {t("notFoundHome")}
      </Link>
    </main>
  );
}
