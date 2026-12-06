import Link from "next/link";
import { Toaster } from "@/components/Toast";
import { BackIcon } from "@/components/icons";

/**
 * Gabarit des pages de détail (un deck, une carte, Mon deck) : le menu principal
 * y est remplacé par le menu contextuel, posé par la page.
 */
export function DetailShell({ back, backLabel, children }: { back: string; backLabel: string; children: React.ReactNode }) {
  return (
    <div className="min-h-dvh px-8 pb-36 pt-[max(env(safe-area-inset-top),14px)] md:px-[10%]">
      <Link href={back} aria-label={backLabel} className="-ml-[14px] flex h-11 w-11 items-center justify-center text-ink-2">
        <BackIcon />
      </Link>
      {children}
      <Toaster />
    </div>
  );
}
