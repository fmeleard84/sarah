import { requireSession } from "@/lib/session";
import { trialLeft } from "@/lib/plans";
import { quotaReached } from "@/lib/conversation";
import { Toaster } from "@/components/Toast";
import { getDeck } from "@/lib/decks";
import { HomeDraw } from "./HomeDraw";

/** Accueil : le lieu unique pour lancer un tirage. Pleine page : l'arche va d'un bord à l'autre. */
export default async function DrawHome({ searchParams }: { searchParams: Promise<{ deck?: string }> }) {
  const { profile, isAnonymous } = await requireSession();
  // « Tirer une carte avec CUT. » depuis la page d'un deck : ce tirage seulement.
  const { deck: slug } = await searchParams;
  const deck =
    slug === "mon-deck" && !isAnonymous
      ? { slug, name: "MON DECK" }
      : slug && !isAnonymous
        ? await getDeck(slug)
        : null;
  const quota = await quotaReached(profile, isAnonymous);

  return (
    <main>
      <HomeDraw
        locale={profile.locale}
        firstName={profile.first_name}
        isAnonymous={isAnonymous}
        quota={quota}
        trial={isAnonymous ? null : trialLeft(profile)}
        deck={deck ? { slug: deck.slug, name: deck.name } : null}
      />
      <Toaster />
    </main>
  );
}
