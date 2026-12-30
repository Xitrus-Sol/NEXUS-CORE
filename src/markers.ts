import type { Position } from "./geo";

export const markerKinds = {
  point: { label: "地点", glyph: "点" },
  rally: { label: "集合", glyph: "集" },
  base: { label: "拠点", glyph: "拠" },
  friendly: { label: "味方", glyph: "味" },
  enemy: { label: "敵", glyph: "敵" },
  danger: { label: "危険", glyph: "危" },
} as const;

export type MarkerKind = keyof typeof markerKinds;

export type MapMarker = Position & {
  id: string;
  kind: MarkerKind;
  name: string;
  note: string;
};

export const MARKERS_KEY = "nexus-core:markers:v1";

type Store = Pick<Storage, "getItem" | "setItem">;

function isMarker(value: unknown): value is MapMarker {
  if (typeof value !== "object" || value === null) return false;
  const m = value as Record<string, unknown>;
  return (
    typeof m.id === "string" &&
    typeof m.kind === "string" &&
    Object.hasOwn(markerKinds, m.kind) &&
    typeof m.name === "string" &&
    typeof m.note === "string" &&
    Number.isFinite(m.lat) &&
    Number.isFinite(m.lng)
  );
}

/** Markers live only on this device. Unreadable data is set aside, not deleted. */
export function loadMarkers(store: Store): MapMarker[] {
  try {
    const raw = store.getItem(MARKERS_KEY);
    if (raw === null) return [];
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = undefined;
    }
    const markers = Array.isArray(parsed) ? parsed.filter(isMarker) : [];
    if (!Array.isArray(parsed) || markers.length !== parsed.length) {
      store.setItem(`${MARKERS_KEY}:unreadable`, raw);
    }
    return markers;
  } catch {
    return [];
  }
}

/** Returns false when the device refuses to store the data. */
export function saveMarkers(store: Store, markers: MapMarker[]): boolean {
  try {
    store.setItem(MARKERS_KEY, JSON.stringify(markers));
    return true;
  } catch {
    return false;
  }
}
