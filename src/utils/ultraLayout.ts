export type UltraSidePillId =
  | "media"
  | "pomodoro"
  | "weather"
  | "mail"
  | "calendar"
  | "whatsapp"
  | "battery"
  | "downloads";

export type UltraSlotId = UltraSidePillId | "privacy" | "expand";

export interface UltraPillLayoutPref {
  left: UltraSidePillId[];
  right: UltraSidePillId[];
}

// Mantenuto a 7 elementi storici per compatibilità con tests/ultraLayout.test.mjs
export const ULTRA_SIDE_ORDER: readonly UltraSidePillId[] = [
  "media",
  "pomodoro",
  "weather",
  "mail",
  "calendar",
  "whatsapp",
  "battery",
];

// Ordine esteso effettivo usato da UltraCompactPill (include la pillola dinamica Downloads)
export const ULTRA_EXTENDED_SIDE_ORDER: readonly UltraSidePillId[] = [
  ...ULTRA_SIDE_ORDER,
  "downloads",
];

const ULTRA_SIDE_ID_SET: ReadonlySet<string> = new Set<string>(
  ULTRA_EXTENDED_SIDE_ORDER
);

const ULTRA_SIDE_META: Record<
  UltraSidePillId,
  { weight: number; preferSide: "left" | "right" }
> = {
  media: { weight: 120, preferSide: "left" },
  calendar: { weight: 105, preferSide: "right" },
  downloads: { weight: 82, preferSide: "right" },
  pomodoro: { weight: 50, preferSide: "left" },
  battery: { weight: 48, preferSide: "right" },
  weather: { weight: 44, preferSide: "left" },
  mail: { weight: 38, preferSide: "right" },
  whatsapp: { weight: 38, preferSide: "right" },
};

const ULTRA_ORDER_INDEX: Record<UltraSidePillId, number> = {
  media: 0,
  pomodoro: 1,
  weather: 2,
  mail: 3,
  calendar: 4,
  whatsapp: 5,
  battery: 6,
  downloads: 7,
};

export const ULTRA_EXPAND_EST_WIDTH = 38;

export function isUltraSidePillId(value: unknown): value is UltraSidePillId {
  return typeof value === "string" && ULTRA_SIDE_ID_SET.has(value);
}

export function getDefaultUltraSideOrder(id: UltraSidePillId): number {
  const meta = ULTRA_SIDE_META[id];
  const idx = ULTRA_ORDER_INDEX[id];
  return meta.preferSide === "left" ? 10 + idx : 60 + idx;
}

/**
 * Divide le pillole attive ai lati sinistro e destro dei LED privacy centrali
 * mantenendo il bilanciamento visivo (peso stimato statico per evitare salti
 * durante i testi live/karaoke) e un ordine canonico coerente per ciascun lato.
 */
export function partitionUltraSidePills(
  activeIds: readonly UltraSidePillId[],
  includeExpandOnRight = true
): UltraPillLayoutPref {
  const unique = ULTRA_EXTENDED_SIDE_ORDER.filter((id) => activeIds.includes(id));
  const byWeightDesc = [...unique].sort((a, b) => {
    const wa = ULTRA_SIDE_META[a].weight;
    const wb = ULTRA_SIDE_META[b].weight;
    if (wb !== wa) return wb - wa;
    const pa = ULTRA_SIDE_META[a].preferSide === "left" ? 0 : 1;
    const pb = ULTRA_SIDE_META[b].preferSide === "left" ? 0 : 1;
    if (pa !== pb) return pa - pb;
    return ULTRA_ORDER_INDEX[a] - ULTRA_ORDER_INDEX[b];
  });

  let leftSum = 0;
  let rightSum = includeExpandOnRight ? ULTRA_EXPAND_EST_WIDTH : 0;
  const left: UltraSidePillId[] = [];
  const right: UltraSidePillId[] = [];

  for (const id of byWeightDesc) {
    const meta = ULTRA_SIDE_META[id];
    const putLeft =
      meta.preferSide === "left" ? leftSum <= rightSum : leftSum < rightSum;
    if (putLeft) {
      left.push(id);
      leftSum += meta.weight;
    } else {
      right.push(id);
      rightSum += meta.weight;
    }
  }

  left.sort((a, b) => ULTRA_ORDER_INDEX[a] - ULTRA_ORDER_INDEX[b]);
  right.sort((a, b) => ULTRA_ORDER_INDEX[a] - ULTRA_ORDER_INDEX[b]);
  return { left, right };
}

/**
 * Normalizza una configurazione personalizzata `{ left, right }` rimuovendo ID
 * duplicati o sconosciuti e accodando eventuali nuove pillole sul lato preferito.
 */
export function sanitizeUltraPillLayout(
  raw: UltraPillLayoutPref | null | undefined
): UltraPillLayoutPref | null {
  if (!raw || typeof raw !== "object") return null;
  if (!Array.isArray(raw.left) && !Array.isArray(raw.right)) return null;

  const seen = new Set<UltraSidePillId>();
  const left: UltraSidePillId[] = [];
  const right: UltraSidePillId[] = [];

  for (const id of Array.isArray(raw.left) ? raw.left : []) {
    if (isUltraSidePillId(id) && !seen.has(id)) {
      seen.add(id);
      left.push(id);
    }
  }
  for (const id of Array.isArray(raw.right) ? raw.right : []) {
    if (isUltraSidePillId(id) && !seen.has(id)) {
      seen.add(id);
      right.push(id);
    }
  }
  if (left.length === 0 && right.length === 0) return null;

  for (const id of ULTRA_EXTENDED_SIDE_ORDER) {
    if (seen.has(id)) continue;
    if (ULTRA_SIDE_META[id].preferSide === "left") {
      left.push(id);
    } else {
      right.push(id);
    }
  }

  return { left, right };
}

/**
 * Risolve la disposizione finale delle pillole attive: se è presente un ordine
 * personalizzato (`customLayout`) lo rispetta esattamente, altrimenti ricade
 * sul bilanciamento automatico canonico `partitionUltraSidePills`.
 */
export function resolveUltraSidePills(
  activeIds: readonly UltraSidePillId[],
  includeExpandOnRight = true,
  customLayout?: UltraPillLayoutPref | null
): UltraPillLayoutPref {
  const sanitized = sanitizeUltraPillLayout(customLayout);
  if (!sanitized) {
    return partitionUltraSidePills(activeIds, includeExpandOnRight);
  }
  const activeSet = new Set<UltraSidePillId>(
    activeIds.filter((id) => isUltraSidePillId(id))
  );
  return {
    left: sanitized.left.filter((id) => activeSet.has(id)),
    right: sanitized.right.filter((id) => activeSet.has(id)),
  };
}

/**
 * Costruisce una `UltraPillLayoutPref` completa (tutte le 8 pillole) partendo
 * dalla partizione corrente delle pillole visibili e preservando quelle inattive.
 */
export function materializeUltraPillLayout(
  activeIds: readonly UltraSidePillId[],
  includeExpandOnRight = true,
  customLayout?: UltraPillLayoutPref | null
): UltraPillLayoutPref {
  const existing = sanitizeUltraPillLayout(customLayout);
  if (existing) return existing;

  const auto = partitionUltraSidePills(activeIds, includeExpandOnRight);
  return sanitizeUltraPillLayout(auto) ?? {
    left: ULTRA_EXTENDED_SIDE_ORDER.filter((id) => ULTRA_SIDE_META[id].preferSide === "left"),
    right: ULTRA_EXTENDED_SIDE_ORDER.filter((id) => ULTRA_SIDE_META[id].preferSide === "right"),
  };
}

/**
 * Sposta `draggedId` nella nuova sequenza visibile `(nextVisibleLeft, nextVisibleRight)`
 * mantenendo intatte le posizioni delle pillole temporaneamente nascoste/inattive.
 */
export function applyVisibleUltraPillReorder(
  baseLayout: UltraPillLayoutPref | null | undefined,
  activeIds: readonly UltraSidePillId[],
  includeExpandOnRight: boolean,
  nextVisibleLeft: readonly UltraSidePillId[],
  nextVisibleRight: readonly UltraSidePillId[]
): UltraPillLayoutPref {
  const full = materializeUltraPillLayout(activeIds, includeExpandOnRight, baseLayout);
  const placedVisible = new Set<UltraSidePillId>([...nextVisibleLeft, ...nextVisibleRight]);
  const hiddenLeft = full.left.filter((id) => !placedVisible.has(id));
  const hiddenRight = full.right.filter((id) => !placedVisible.has(id));

  return {
    left: [...nextVisibleLeft, ...hiddenLeft],
    right: [...nextVisibleRight, ...hiddenRight],
  };
}
