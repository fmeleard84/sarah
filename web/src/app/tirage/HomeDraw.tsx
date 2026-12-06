"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { type Locale } from "@/lib/i18n";
import { archMix } from "@/lib/arch";
import { useDict } from "@/components/I18nProvider";
import { toast } from "@/components/Toast";
import { Nav } from "@/components/Nav";
import { PlansSheet } from "@/components/PlansSheet";
import { CardFan } from "@/components/CardFan";

interface DrawnCard {
  card: { arcana: number; image_path: string; arch_color: string | null; arch_intensity: number };
}

/** Durée de l'apparition (specs de Sarah du 9 novembre). */
const DUR = 1.6;

/**
 * Accueil de tirage (DA de Sarah du 9 novembre, handoff « Home + chat », et
 * maquette « Pile 18 » du 26 novembre). Une arche faux blanc derrière le titre
 * et le paquet en éventail : on fait glisser, on choisit une carte. Elle
 * remonte à la place de la grande carte et apparaît comme une épreuve qui se
 * développe ; l'arche prend sa couleur, puis viennent le nom et « Révéler le
 * message. ». Une seule carte : les suivantes se tirent dans le chat.
 */
export function HomeDraw({
  locale,
  firstName,
  isAnonymous,
  trial,
  quota,
  deck,
}: {
  locale: Locale;
  firstName: string | null;
  isAnonymous: boolean;
  trial: { plan: "exploration" | "early"; days: number } | null;
  quota: "day" | "week" | null;
  /** Tirage ponctuel avec un autre deck (« Tirer une carte avec CUT. »), sans changer le deck de tirage. */
  deck?: { slug: string; name: string } | null;
}) {
  const t = useDict(locale);
  const router = useRouter();
  const [convId, setConvId] = useState<string | null>(null);
  const [drawn, setDrawn] = useState<DrawnCard["card"] | null>(null);
  const [blocked, setBlocked] = useState<null | { period: "day" | "week" }>(quota ? { period: quota } : null);
  const [plansOpen, setPlansOpen] = useState(false);
  const [names, setNames] = useState<Record<number, string>>({});
  /** Carte choisie dans le paquet : elle remonte pendant que le tirage part. */
  const [picked, setPicked] = useState<number | null>(null);
  /** Largeur des cartes du paquet : 180 px, moins sur les petits écrans. */
  const [fanWidth, setFanWidth] = useState(180);
  // Le menu reste invisible à l'arrivée (specs) ; il revient au bout de
  // quelques secondes, pour ne jamais enfermer la personne. Au tirage, il
  // disparaît et ne revient que par un geste vers le haut (voir plus bas).
  const [navShown, setNavShown] = useState(false);
  const busy = useRef(false);
  const navTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    navTimer.current = setTimeout(() => setNavShown(true), 4000);
    return () => clearTimeout(navTimer.current);
  }, []);

  // Demande de Sarah du 16 novembre : le menu disparaît au tirage, puis suit
  // le sens du geste. Remonter (doigt vers le bas, molette vers le haut) le
  // montre, descendre le masque. La home tient souvent dans l'écran sans
  // défiler : on lit donc le geste lui-même, pas seulement le défilement.
  useEffect(() => {
    const STEP = 24;
    let startY: number | null = null;
    let lastScroll = window.scrollY;
    const onTouchStart = (e: TouchEvent) => {
      startY = e.touches[0]?.clientY ?? null;
    };
    const onTouchMove = (e: TouchEvent) => {
      const y = e.touches[0]?.clientY;
      if (startY === null || y === undefined) return;
      const dy = y - startY;
      if (Math.abs(dy) < STEP) return;
      setNavShown(dy > 0);
      startY = y;
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 4) return;
      setNavShown(e.deltaY < 0);
    };
    const onScroll = () => {
      const dy = window.scrollY - lastScroll;
      if (Math.abs(dy) < STEP) return;
      setNavShown(dy < 0);
      lastScroll = window.scrollY;
    };
    // Sans cela, le geste « remonter » en haut de page déclenche le
    // rechargement de Chrome Android au lieu de montrer le menu.
    const html = document.documentElement;
    const prevOverscroll = html.style.overscrollBehaviorY;
    html.style.overscrollBehaviorY = "contain";
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      html.style.overscrollBehaviorY = prevOverscroll;
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    const fit = () => setFanWidth(Math.min(180, Math.round(window.innerWidth * 0.46), Math.round((window.innerHeight - 330) * 0.66)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    fetch(`/api/arcana?locale=${locale}`)
      .then((r) => r.json())
      .then((list: { number: number; name: string }[]) => setNames(Object.fromEntries(list.map((a) => [a.number, a.name]))))
      .catch(() => {});
  }, [locale]);

  async function draw(index: number) {
    if (busy.current || drawn || blocked) return;
    busy.current = true;
    setPicked(index);
    clearTimeout(navTimer.current);
    setNavShown(false);
    // La carte met 0,8 s à remonter : l'apparition attend qu'elle soit en place.
    const risen = new Promise((r) => setTimeout(r, 800));
    try {
      const res = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ spread: 1, deck: deck?.slug }),
      });
      if (res.status === 402) {
        const body = await res.json();
        if (body.reason === "quota") setBlocked({ period: body.period });
        else toast(t.conv.errorBody);
        setPicked(null);
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const { id } = await res.json();
      const state = await fetch(`/api/conversations/${id}`).then((r) => r.json());
      const card = (state.cards as DrawnCard[])[0]?.card;
      if (!card) throw new Error("no card");
      // L'image est chargée avant l'apparition, pour que l'effet se voie en entier.
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = img.onerror = () => resolve();
        img.src = `${card.image_path}.webp`;
      });
      await risen;
      setConvId(id);
      setDrawn(card);
      navigator.vibrate?.(12);
    } catch {
      toast(t.conv.errorBody);
      setPicked(null);
    } finally {
      busy.current = false;
    }
  }

  const isDrawn = drawn !== null;
  const ease = "cubic-bezier(.22,.61,.36,1)";
  const name = drawn ? names[drawn.arcana] : "";

  return (
    <div className="relative min-h-dvh overflow-hidden">
      {trial && (
        <Link
          href="/offres"
          className="relative z-10 flex h-[34px] items-center justify-center bg-canvas pt-[env(safe-area-inset-top)] text-[12px] text-ink-2"
        >
          {trial.plan === "early" ? t.home.early(trial.days) : t.home.exploration(trial.days)}
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="absolute right-[18px]">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </Link>
      )}

      {/* L'arche : fixe, du haut de l'écran jusqu'à 32 px du bas, le bandeau passe par-dessus. */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 top-0 w-[calc(100%-32px)] max-w-[720px] -translate-x-1/2 rounded-b-[146px]"
        style={{
          height: "max(560px, calc(100dvh - 32px))",
          background: isDrawn ? archMix(drawn.arch_color, drawn.arch_intensity) : "var(--color-arch-idle)",
          transition: `background-color ${DUR}s cubic-bezier(.4,0,.2,1) .15s`,
        }}
      />

      <div className="relative px-8 md:px-[10%]" style={{ paddingTop: trial ? 30 : "max(44px, env(safe-area-inset-top))" }}>
        <p className="font-serif text-[16px] font-medium tracking-[0.06em]">MORNING · CARDS</p>
        <h1 className="page-title mt-[10px]">{t.home.hello(firstName)}</h1>
      </div>

      {/* Le paquet, puis la carte choisie qui remonte à la place de la grande carte. */}
      <div className="relative mt-6" style={{ height: "max(var(--fan-h), var(--card-h))", ["--fan-h" as string]: `${Math.round((fanWidth * 271) / 180) + Math.round((125 * fanWidth) / 180)}px`, ["--card-h" as string]: "calc(min(249px, 64vw, calc((100dvh - 300px) * 0.662)) * 376 / 249)" }}>
        {picked === null ? (
          <div className="relative mx-4 md:mx-auto md:max-w-[720px]">
            <CardFan width={fanWidth} onPick={draw} disabled={Boolean(blocked)} label={t.home.fanAria} cardLabel={t.home.cardAria} />
          </div>
        ) : (
          <div className="flex justify-center">
            <div className="mc-rise" style={{ width: "min(249px, 64vw, calc((100dvh - 300px) * 0.662))", aspectRatio: "249 / 376" }}>
              <div
                role="img"
                aria-label={isDrawn ? name : t.home.drawAria}
                className="relative block h-full w-full overflow-hidden rounded-[6px] border-[1.5px] border-bronze bg-surface shadow-[0_1px_2px_rgba(60,40,20,0.1),0_20px_36px_-14px_rgba(60,40,20,0.35)]"
              >
                <img
                  src="/brand/card-back.webp"
                  alt=""
                  draggable={false}
                  className="absolute inset-0 h-full w-full object-cover"
                  style={{
                    opacity: isDrawn ? 0 : 1,
                    filter: isDrawn ? "blur(3px) brightness(1.15)" : "none",
                    transition: `opacity .6s cubic-bezier(.4,0,.2,1), filter .6s cubic-bezier(.4,0,.2,1)`,
                  }}
                />
                {drawn && (
                  <img
                    key={drawn.image_path}
                    src={`${drawn.image_path}.webp`}
                    alt=""
                    draggable={false}
                    className="mc-develop absolute inset-0 h-full w-full object-cover"
                  />
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="relative mt-[18px] min-h-16 px-8 text-center">
        {blocked ? (
          <div className="fade-up">
            <p className="text-[16px] leading-5 text-ink-2">{blocked.period === "week" ? t.plans.quotaReachedWeek : t.plans.quotaReached}</p>
            {isAnonymous ? (
              <Link href="/inscription" className="cta-text mt-1">
                <span>{t.wall.cta}</span>
              </Link>
            ) : (
              <button onClick={() => setPlansOpen(true)} className="cta-text mt-1">
                <span>{t.decks.seePlans}</span>
              </button>
            )}
          </div>
        ) : isDrawn ? (
          <div className="flex flex-col items-center" style={{ animation: `mc-fade .7s ${ease} ${(DUR * 0.8).toFixed(2)}s both` }}>
            <p className="arcana pl-[0.1em] text-[20px] leading-5 tracking-[0.1em]">{name}</p>
            <button onClick={() => convId && router.push(`/c/${convId}`)} className="cta-text">
              <span>{t.home.reveal}</span>
            </button>
          </div>
        ) : (
          picked === null && <p className="invite">{t.home.hold}</p>
        )}
      </div>

      {!isAnonymous && (
        <div className={`transition-opacity duration-700 ${navShown ? "opacity-100" : "pointer-events-none opacity-0"}`}>
          <Nav locale={locale} initials={(firstName?.trim()[0] ?? "·").toUpperCase()} />
        </div>
      )}
      <PlansSheet locale={locale} open={plansOpen} onClose={() => setPlansOpen(false)} />
    </div>
  );
}
