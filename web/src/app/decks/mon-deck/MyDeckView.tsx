"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { type Locale } from "@/lib/i18n";
import { useDict } from "@/components/I18nProvider";
import { MY_DECK_SIZE } from "@/lib/plans";
import { PlansSheet } from "@/components/PlansSheet";
import { Sheet } from "@/components/Sheet";
import { ShareSheet } from "@/components/ShareSheet";
import { toast } from "@/components/Toast";
import { CardCaption } from "@/components/CardCaption";
import { ContextMenu, PillToggle, Popup, RoundButton } from "@/components/ContextMenu";
import { CheckIcon, ColumnsIcon, FanIcon, ShareIcon } from "@/components/icons";

export interface Version {
  id: string;
  arcana: number;
  image: string;
  deck: string;
}

/**
 * Mon deck (specs de Sarah du 19 et du 27 novembre) : MON DECK, « 22/22 CARTES »
 * (+ « · DECK DE TIRAGE »), la description, la bascule de la grille (un seul
 * picto gris, 2 ou 4 colonnes), la grille. Toucher une carte ouvre le volet des
 * versions ; en toucher une la met dans le deck tout de suite.
 * Menu contextuel : [Tirer une carte | Tirer avec mon deck | Partager].
 */
export function MyDeckView(props: {
  locale: Locale;
  arcana: { number: number; name: string }[];
  versions: Version[];
  initial: Record<number, string>;
  active: boolean;
  canDraw: boolean;
}) {
  const t = useDict(props.locale);
  const router = useRouter();
  const [picked, setPicked] = useState(props.initial);
  const [open, setOpen] = useState<number | null>(null);
  const [columns, setColumns] = useState<2 | 4>(2);
  const [active, setActive] = useState(props.active);
  const [plans, setPlans] = useState(false);
  const [ask, setAsk] = useState(false);
  const [share, setShare] = useState(false);

  const byId = useMemo(() => new Map(props.versions.map((v) => [v.id, v])), [props.versions]);
  const count = Object.keys(picked).length;
  const current = open === null ? null : props.arcana[open];

  async function choose(version: Version) {
    const before = picked[version.arcana];
    setPicked((p) => ({ ...p, [version.arcana]: version.id }));
    setOpen(null);
    const res = await fetch("/api/my-deck", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ cardId: version.id }) });
    if (!res.ok) {
      setPicked((p) => ({ ...p, [version.arcana]: before }));
      return toast(t.conv.errorBody);
    }
    toast(t.decks.toastVersion(version.deck.toUpperCase()));
  }

  async function useMine() {
    if (active) return toast(t.decks.alreadyActive);
    if (!props.canDraw) return setPlans(true);
    const res = await fetch("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ useMyDeck: true }) });
    if (res.status === 402) return setPlans(true);
    if (!res.ok) return toast(t.conv.errorBody);
    setActive(true);
    toast(t.decks.toastMine);
    router.refresh();
  }

  return (
    <>
      <header>
        <h1 className="deck-name mt-[14px] text-[24px] leading-[30px]">{t.decks.myDeck}</h1>
        <p className="info-line mt-2 text-ink-4">
          <span className="tabnum">{t.decks.myDeckCount(count, MY_DECK_SIZE)}</span>
          {active && ` · ${t.decks.drawingDeck}`}
        </p>
        <p className="mt-[14px] text-[14px] leading-[22px] text-ink-2">{t.decks.myDeckHelp}</p>
        {!props.canDraw && <p className="mt-2 text-[13px] text-ink-2">{t.decks.mineLocked}</p>}
      </header>

      <div className="-mr-3 mt-1.5 flex justify-end">
        <button
          onClick={() => setColumns(columns === 2 ? 4 : 2)}
          aria-label={t.decks.columns(columns === 2 ? 4 : 2)}
          className="flex h-11 w-11 items-center justify-center text-ink-4"
        >
          <ColumnsIcon to={columns === 2 ? 4 : 2} />
        </button>
      </div>

      <ul className={`mt-1 grid gap-y-[22px] ${columns === 2 ? "grid-cols-2 gap-x-4 md:grid-cols-4 lg:grid-cols-6" : "grid-cols-4 gap-x-2.5 md:grid-cols-6 lg:grid-cols-8"}`}>
        {props.arcana.map((a) => {
          const version = picked[a.number] ? byId.get(picked[a.number]) : undefined;
          return (
            <li key={a.number}>
              <button onClick={() => setOpen(a.number)} aria-label={a.name} className="flex w-full flex-col gap-[10px] text-left">
                <div className="aspect-[2/3] w-full overflow-hidden rounded-[4px] border border-bronze bg-surface shadow-[0_10px_20px_-14px_rgba(60,40,20,0.4)]">
                  {version && <img src={version.image} alt="" className="h-full w-full object-cover" loading="lazy" />}
                </div>
                {columns === 2 && <CardCaption number={a.number} name={a.name} />}
              </button>
            </li>
          );
        })}
      </ul>

      <ContextMenu>
        <RoundButton label={t.decks.drawCard} onClick={() => (props.canDraw ? setAsk(true) : setPlans(true))}>
          <FanIcon />
        </RoundButton>
        <PillToggle label={t.decks.drawWithMine} on={active} onClick={useMine}>
          <CheckIcon />
        </PillToggle>
        <RoundButton label={t.decks.share} onClick={() => setShare(true)}>
          <ShareIcon />
        </RoundButton>
      </ContextMenu>

      <Sheet open={open !== null} onClose={() => setOpen(null)}>
        {current && (
          <div>
            <h2 className="flex items-baseline gap-2 font-normal">
              <span className="text-[12px] tracking-[0.12em] text-ink-2">
                <span className="tabnum font-medium text-ink">{current.number}</span> ·
              </span>
              <span className="arcana text-[22px]">{current.name}</span>
            </h2>
            <p className="mt-1.5 text-[14px] leading-[22px] text-ink-2">{t.decks.pickVersion}</p>
            <ul className="mt-5 grid grid-cols-3 gap-x-3 gap-y-4">
              {props.versions
                .filter((v) => v.arcana === current.number)
                .map((v) => {
                  const sel = picked[current.number] === v.id;
                  return (
                    <li key={v.id}>
                      <button onClick={() => choose(v)} aria-pressed={sel} aria-label={`${current.name}, ${v.deck}`} className="flex w-full flex-col gap-2 text-left">
                        <div className={`aspect-[2/3] w-full overflow-hidden rounded-[4px] border border-bronze ${sel ? "outline outline-[1.5px] outline-offset-[3px] outline-slate" : ""}`}>
                          <img src={v.image} alt="" className="h-full w-full object-cover" loading="lazy" />
                        </div>
                        <span className={`text-[9.5px] uppercase leading-[13px] tracking-[0.14em] ${sel ? "text-ink" : "text-ink-4"}`}>{v.deck}</span>
                      </button>
                    </li>
                  );
                })}
            </ul>
          </div>
        )}
      </Sheet>

      <Popup
        open={ask}
        kicker={t.decks.askKickerMine}
        question={t.decks.askMine}
        confirm={t.decks.drawCard}
        later={t.decks.later}
        onConfirm={() => router.push("/tirage?deck=mon-deck")}
        onClose={() => setAsk(false)}
      />
      <ShareSheet locale={props.locale} open={share} onClose={() => setShare(false)} image={null} fileName="morning-cards-mon-deck" text={t.share.myDeck} />
      <PlansSheet locale={props.locale} open={plans} onClose={() => setPlans(false)} />
    </>
  );
}
