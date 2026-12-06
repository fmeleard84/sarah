"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type Locale } from "@/lib/i18n";
import { useDict } from "@/components/I18nProvider";
import { BubbleIcon, FanIcon, GridIcon } from "@/components/icons";

/**
 * Menu principal : pilule noire 240 × 56, quatre onglets (Tirer · Journal ·
 * Decks · Moi). Pictos de Sarah du 26 novembre, validés le 27 : l'éventail de
 * 3 cartes pour Tirer, une grille 2 × 2 pour Decks, contour seul, trait 1,8 px.
 * L'onglet actif passe en faux blanc, les autres restent gris clair.
 */
export function Nav({ locale, initials }: { locale: Locale; initials: string }) {
  const t = useDict(locale).nav;
  const path = usePathname();
  const items = [
    { href: "/tirage", label: t.draw, icon: <FanIcon strokeWidth={1.8} fill="var(--color-ink)" /> },
    { href: "/journal", label: t.journal, icon: <BubbleIcon /> },
    { href: "/decks", label: t.decks, icon: <GridIcon /> },
  ];
  const meActive = path.startsWith("/moi");

  return (
    <>
      {/* Voile discret sous la pilule, pour la détacher du contenu sans trait. */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 h-28 bg-gradient-to-t from-canvas via-canvas/80 to-transparent" />
      <nav aria-label="Navigation" className="fixed inset-x-0 bottom-0 z-40 flex justify-center pb-[max(env(safe-area-inset-bottom),20px)]">
        <div className="grid h-14 w-60 grid-cols-4 items-center rounded-full bg-ink shadow-[0_10px_24px_-12px_rgba(30,20,10,0.45)]">
          {items.map(({ href, label, icon }) => {
            const active = path.startsWith(href) || (href === "/tirage" && path === "/");
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={`flex h-11 items-center justify-center ${active ? "text-canvas" : "text-canvas/75"}`}
              >
                {icon}
              </Link>
            );
          })}
          <Link
            href="/moi"
            aria-label={t.me}
            aria-current={meActive ? "page" : undefined}
            className={`flex h-11 items-center justify-center ${meActive ? "text-canvas" : "text-canvas/75"}`}
          >
            <span className="flex h-[29px] w-[29px] items-center justify-center rounded-full border-[1.8px] border-current text-[12px] uppercase">{initials}</span>
          </Link>
        </div>
      </nav>
    </>
  );
}
