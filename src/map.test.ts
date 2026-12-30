import { expect, test } from "vitest";
import { bearing, distance, formatBearing, formatDistance } from "./geo";
import { loadMarkers, MARKERS_KEY, saveMarkers, type MapMarker } from "./markers";

function memoryStore(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(MARKERS_KEY, initial);
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const marker: MapMarker = { id: "a", kind: "rally", name: "駐車場", note: "", lat: 35, lng: 139 };

test("distance and bearing", () => {
  const tokyo = { lat: 35.681236, lng: 139.767125 };
  const osaka = { lat: 34.702485, lng: 135.495951 };
  expect(distance(tokyo, osaka) / 1000).toBeCloseTo(403, -1);
  expect(distance(tokyo, tokyo)).toBe(0);
  expect(bearing({ lat: 0, lng: 0 }, { lat: 0, lng: 1 })).toBeCloseTo(90);
  expect(bearing({ lat: 0, lng: 0 }, { lat: 0, lng: -1 })).toBeCloseTo(270);
});

test("formatting at the rounding edges", () => {
  expect(formatBearing(359.8)).toBe("北 0°");
  expect(formatBearing(225)).toBe("南西 225°");
  expect(formatDistance(999.4)).toBe("999m");
  expect(formatDistance(999.6)).toBe("1.0km");
  expect(formatDistance(12_345)).toBe("12km");
});

test("markers survive a save and load", () => {
  const store = memoryStore();
  expect(loadMarkers(store)).toEqual([]);
  expect(saveMarkers(store, [marker])).toBe(true);
  expect(loadMarkers(store)).toEqual([marker]);
});

test("unreadable data is set aside and valid markers are kept", () => {
  const raw = JSON.stringify([marker, { ...marker, kind: "toString" }, { ...marker, lat: null }]);
  const store = memoryStore(raw);
  expect(loadMarkers(store)).toEqual([marker]);
  expect(store.data.get(`${MARKERS_KEY}:unreadable`)).toBe(raw);
  expect(loadMarkers(memoryStore("{broken"))).toEqual([]);
});

test("a refused save is reported", () => {
  const store = {
    getItem: () => null,
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };
  expect(saveMarkers(store, [marker])).toBe(false);
});
