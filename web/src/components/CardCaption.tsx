/** Légende d'une carte dans une grille : « 12 · LE PENDU » (chiffre DM Sans, nom Cormorant). */
export function CardCaption({ number, name }: { number: number; name: string }) {
  return (
    <span className="flex items-baseline gap-1.5 overflow-hidden whitespace-nowrap">
      <span className="text-[10px] tracking-[0.12em] text-ink-2">
        <span className="tabnum font-medium text-ink">{number}</span> ·
      </span>
      <span className="arcana truncate text-[14px]">{name}</span>
    </span>
  );
}
