/**
 * Pictos de l'app (specs de Sarah du 19 au 27 novembre). Un symbole = un sens :
 * éventail de 3 cartes = tirer ; grille 2 × 2 = decks ; coche seule = deck de
 * tirage ; carte cochée = cette carte est dans mon deck ; + = mettre dans mon
 * deck ; flèche = partager ; coins = agrandir ; cœur = favori.
 * Contour seul, 24 px, couleur héritée (currentColor).
 */

type P = { size?: number; strokeWidth?: number; className?: string };

/** Éventail de 3 cartes : le picto de toute action « tirer ». `fill` = couleur du fond derrière. */
export function FanIcon({ size = 24, strokeWidth = 1.6, fill = "var(--color-canvas)", className }: P & { fill?: string }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className={className}>
      <rect fill={fill} x="7.5" y="5" width="9" height="14" rx="1.6" transform="rotate(-20 12 20)" />
      <rect fill={fill} x="7.5" y="5" width="9" height="14" rx="1.6" />
      <rect fill={fill} x="7.5" y="5" width="9" height="14" rx="1.6" transform="rotate(20 12 20)" />
    </svg>
  );
}

/** Grille de 4 cartes portrait, 2 × 2 : l'onglet Decks. */
export function GridIcon({ size = 24, strokeWidth = 1.8, className }: P) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className={className}>
      <rect x="5" y="2.5" width="6.2" height="9" rx="1.2" />
      <rect x="12.8" y="2.5" width="6.2" height="9" rx="1.2" />
      <rect x="5" y="12.5" width="6.2" height="9" rx="1.2" />
      <rect x="12.8" y="12.5" width="6.2" height="9" rx="1.2" />
    </svg>
  );
}

export function BubbleIcon({ size = 24, strokeWidth = 1.8, className }: P) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} className={className}>
      <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5h-9l-4.5 3.5v-3.5H5A1.5 1.5 0 0 1 3.5 15V7A1.5 1.5 0 0 1 5 5.5z" strokeLinejoin="round" />
    </svg>
  );
}

export function HeartIcon({ size = 22, filled = false, className }: P & { filled?: boolean }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" strokeLinejoin="round" />
    </svg>
  );
}

export function ShareIcon({ size = 22, className }: P) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M12 3v12M8 7l4-4 4 4M5 13v6h14v-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ExpandIcon({ size = 22, className }: P) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className={className}>
      <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PlusIcon({ size = 24, className }: P) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <path d="M12 6v12M6 12h12" strokeLinecap="round" />
    </svg>
  );
}

/** Carte cochée : cette version est dans mon deck. */
export function CardTickIcon({ size = 24, className }: P) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className}>
      <rect x="6.5" y="3" width="11" height="18" rx="2.2" />
      <path d="M9.5 12.3l1.8 1.8 3.3-3.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Coche seule : deck de tirage. */
export function CheckIcon({ size = 24, className }: P) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BackIcon({ size = 18 }: P) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

/** Bascule de la grille : en 2 colonnes, 4 cartes en ligne (passer à 4) ; en 4, 2 cartes (revenir à 2). */
export function ColumnsIcon({ to }: { to: 2 | 4 }) {
  return to === 4 ? (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3">
      <rect x="1.5" y="7" width="4" height="10" rx="0.8" />
      <rect x="7.33" y="7" width="4" height="10" rx="0.8" />
      <rect x="13.17" y="7" width="4" height="10" rx="0.8" />
      <rect x="19" y="7" width="4" height="10" rx="0.8" />
    </svg>
  ) : (
    <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3">
      <rect x="3" y="4" width="8" height="16" rx="1.2" />
      <rect x="13" y="4" width="8" height="16" rx="1.2" />
    </svg>
  );
}
