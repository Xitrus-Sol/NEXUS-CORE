import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  bearing,
  distance,
  formatBearing,
  formatDistance,
  formatPosition,
  type Position,
} from "./geo";
import {
  loadMarkers,
  markerKinds,
  MARKERS_KEY,
  saveMarkers,
  type MapMarker,
  type MarkerKind,
} from "./markers";

const VIEW_KEY = "nexus-core:map-view:v1";
const TILES = "https://cyberjapandata.gsi.go.jp/xyz";
const ATTRIBUTION =
  '<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noreferrer">地理院タイル</a>';

const layers = { std: "標準", pale: "淡色", photo: "写真" } as const;
type Layer = keyof typeof layers;

const tiles = (path: string, options?: L.TileLayerOptions) =>
  L.tileLayer(`${TILES}/${path}`, {
    attribution: ATTRIBUTION,
    maxNativeZoom: 18,
    maxZoom: 20,
    ...options,
  });

function createLayers(layer: Layer): L.TileLayer[] {
  if (layer !== "photo") return [tiles(`${layer}/{z}/{x}/{y}.png`)];
  // Wider zooms of the photo layer mix in satellite images that need other credits,
  // so the photo is used from zoom 14 and the pale map below that.
  return [
    tiles("pale/{z}/{x}/{y}.png", { maxZoom: 13 }),
    tiles("seamlessphoto/{z}/{x}/{y}.jpg", { minZoom: 14 }),
  ];
}

function loadView(): { center: L.LatLngTuple; zoom: number; layer: Layer } {
  try {
    const v = JSON.parse(localStorage.getItem(VIEW_KEY) ?? "null");
    if (Number.isFinite(v?.lat) && Number.isFinite(v?.lng) && Number.isFinite(v?.zoom)) {
      return {
        center: [v.lat, v.lng],
        zoom: v.zoom,
        layer: Object.hasOwn(layers, v.layer) ? v.layer : "std",
      };
    }
  } catch {
    // Fall through to the default view.
  }
  return { center: [37, 137.5], zoom: 5, layer: "std" };
}

function markerIcon(marker: MapMarker, selected: boolean): L.DivIcon {
  // Built as elements, so names typed by people are never read as HTML.
  const el = document.createElement("div");
  const glyph = document.createElement("span");
  glyph.className = "pin-glyph";
  glyph.textContent = markerKinds[marker.kind].glyph;
  el.append(glyph);
  if (marker.name) {
    const name = document.createElement("span");
    name.className = "pin-name";
    name.textContent = marker.name;
    el.append(name);
  }
  return L.divIcon({
    html: el,
    className: `pin pin-${marker.kind}${selected ? " selected" : ""}`,
    iconSize: [36, 36],
  });
}

type Fix = Position & { accuracy: number };
type Draft = Omit<MapMarker, "id"> & { id?: string };
type Panel =
  | { type: "none" }
  | { type: "placing"; draft?: Draft }
  | { type: "form"; draft: Draft }
  | { type: "detail"; id: string; confirmDelete?: boolean };

const newDraft = (at: Position): Draft => ({
  kind: "point",
  name: "",
  note: "",
  lat: at.lat,
  lng: at.lng,
});

export function MapView() {
  const container = useRef<HTMLDivElement>(null);
  const [initialView] = useState(loadView);
  const [map, setMap] = useState<L.Map>();
  const [layer, setLayer] = useState<Layer>(initialView.layer);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [center, setCenter] = useState<Position>();

  const [markers, setMarkers] = useState(() => loadMarkers(localStorage));
  const [panel, setPanel] = useState<Panel>({ type: "none" });
  const [notice, setNotice] = useState("");

  const [locating, setLocating] = useState(false);
  const [following, setFollowing] = useState(false);
  const [fix, setFix] = useState<Fix>();
  const [fixStale, setFixStale] = useState(false);

  const selected =
    panel.type === "detail" ? markers.find((m) => m.id === panel.id) : undefined;

  useEffect(() => {
    const m = L.map(container.current!, {
      center: initialView.center,
      zoom: initialView.zoom,
      minZoom: 5,
      maxZoom: 20,
      zoomControl: false,
      attributionControl: false,
    });
    L.control.zoom({ position: "topleft", zoomInTitle: "拡大", zoomOutTitle: "縮小" }).addTo(m);
    L.control.scale({ position: "bottomleft", imperial: false }).addTo(m);
    L.control.attribution({ position: "bottomright", prefix: false }).addTo(m);

    const updateCenter = () => {
      const c = m.getCenter().wrap();
      setCenter({ lat: c.lat, lng: c.lng });
    };
    updateCenter();
    m.on("move", updateCenter);
    m.on("dragstart", () => setFollowing(false));
    // Long press on a phone, right click on a computer.
    m.on("contextmenu", (e) => {
      const at = e.latlng.wrap();
      setPanel((p) => (p.type === "none" || p.type === "detail" ? { type: "form", draft: newDraft(at) } : p));
    });

    const resize = new ResizeObserver(() => m.invalidateSize({ animate: false }));
    resize.observe(container.current!);
    setMap(m);
    return () => {
      resize.disconnect();
      m.remove();
      setMap(undefined);
    };
  }, [initialView]);

  useEffect(() => {
    if (!map) return;
    const added = createLayers(layer);
    for (const tileLayer of added) {
      let loaded = 0;
      let failed = 0;
      tileLayer.on("loading", () => {
        loaded = 0;
        failed = 0;
      });
      tileLayer.on("tileload", () => {
        loaded++;
        setTilesFailed(false);
      });
      tileLayer.on("tileerror", () => failed++);
      // Single missing tiles are normal outside Japan; report only when none arrive.
      tileLayer.on("load", () => {
        if (failed > 0 && loaded === 0) setTilesFailed(true);
      });
      tileLayer.addTo(map);
    }
    const saveView = () => {
      const c = map.getCenter().wrap();
      try {
        localStorage.setItem(
          VIEW_KEY,
          JSON.stringify({ lat: c.lat, lng: c.lng, zoom: map.getZoom(), layer }),
        );
      } catch {
        // The view is a convenience, so a refused save is not worth a message.
      }
    };
    saveView();
    map.on("moveend", saveView);
    return () => {
      map.off("moveend", saveView);
      for (const tileLayer of added) tileLayer.remove();
    };
  }, [map, layer]);

  useEffect(() => {
    if (!map) return;
    const group = L.layerGroup().addTo(map);
    for (const m of markers) {
      L.marker([m.lat, m.lng], {
        icon: markerIcon(m, m.id === selected?.id),
        title: m.name || markerKinds[m.kind].label,
        zIndexOffset: m.id === selected?.id ? 1000 : 0,
      })
        .on("click", () =>
          setPanel((p) =>
            p.type === "none" || p.type === "detail" ? { type: "detail", id: m.id } : p,
          ),
        )
        .addTo(group);
    }
    return () => void group.remove();
  }, [map, markers, selected?.id]);

  // Keep the selected marker in view after the panel takes part of the screen.
  useEffect(() => {
    if (!map || !selected) return;
    map.invalidateSize({ animate: false });
    map.panInside([selected.lat, selected.lng], { padding: [48, 48] });
  }, [map, selected]);

  // Another tab of the app may change the markers.
  useEffect(() => {
    const reload = (e: StorageEvent) => {
      if (e.key === MARKERS_KEY) setMarkers(loadMarkers(localStorage));
    };
    window.addEventListener("storage", reload);
    return () => window.removeEventListener("storage", reload);
  }, []);

  useEffect(() => {
    if (!locating) return;
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        setFix({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy });
        setFixStale(false);
        setNotice("");
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setLocating(false);
          setFollowing(false);
          setFix(undefined);
          setNotice("位置情報が許可されていません。端末の設定でこのサイトの位置情報を許可してください。");
        } else {
          setFixStale(true);
          setNotice("現在地を取得できません。空の開けた場所で試してください。");
        }
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [locating]);

  useEffect(() => {
    if (!map || !fix) return;
    const group = L.layerGroup([
      L.circle([fix.lat, fix.lng], {
        radius: fix.accuracy,
        className: "me-accuracy",
        interactive: false,
      }),
      L.circleMarker([fix.lat, fix.lng], {
        radius: 8,
        className: fixStale ? "me stale" : "me",
        interactive: false,
      }),
    ]).addTo(map);
    return () => void group.remove();
  }, [map, fix, fixStale]);

  useEffect(() => {
    if (map && fix && following) {
      map.setView([fix.lat, fix.lng], Math.max(map.getZoom(), 16));
    }
  }, [map, fix, following]);

  const toggleLocation = () => {
    setNotice("");
    if (!locating) {
      if (!("geolocation" in navigator)) {
        setNotice("この端末では現在地を使えません。");
        return;
      }
      setLocating(true);
      setFollowing(true);
    } else if (!following) {
      setFollowing(true);
    } else {
      setLocating(false);
      setFollowing(false);
      setFix(undefined);
    }
  };

  const store = (next: MapMarker[]): boolean => {
    if (!saveMarkers(localStorage, next)) {
      setNotice("保存できませんでした。端末の空き容量とブラウザの設定を確認してください。");
      return false;
    }
    setMarkers(next);
    setNotice("");
    return true;
  };

  const saveDraft = (draft: Draft) => {
    const saved: MapMarker = { ...draft, id: draft.id ?? crypto.randomUUID() };
    // Read again first, so markers added in another tab are not lost.
    const current = loadMarkers(localStorage);
    const exists = current.some((m) => m.id === saved.id);
    const next = exists
      ? current.map((m) => (m.id === saved.id ? saved : m))
      : [...current, saved];
    if (store(next)) {
      setPanel({ type: "detail", id: saved.id });
      // Ask the browser not to clear the data when the device runs low on space.
      void navigator.storage?.persist?.().catch(() => false);
    }
  };

  const remove = (id: string) => {
    if (store(loadMarkers(localStorage).filter((m) => m.id !== id))) setPanel({ type: "none" });
  };

  const startPlacing = (draft?: Draft) => {
    setFollowing(false);
    if (draft) map?.setView([draft.lat, draft.lng], undefined, { animate: false });
    setPanel({ type: "placing", draft });
  };

  const place = () => {
    if (!map || panel.type !== "placing") return;
    const c = map.getCenter().wrap();
    const at = { lat: c.lat, lng: c.lng };
    setPanel({ type: "form", draft: panel.draft ? { ...panel.draft, ...at } : newDraft(at) });
  };

  const copy = async (at: Position) => {
    try {
      await navigator.clipboard.writeText(formatPosition(at));
      setNotice("座標をコピーしました。");
    } catch {
      setNotice("コピーできませんでした。");
    }
  };

  const locationLabel = !locating ? "現在地を表示" : following ? "現在地を消す" : "現在地へ移動";

  return (
    <>
      <div className="map-area">
        <div ref={container} className="map" />
        {panel.type === "placing" && <div className="crosshair" aria-hidden="true" />}

        <div className="map-top">
          {tilesFailed && <p role="status">地図を読み込めません。通信状態を確認してください。</p>}
          {notice && (
            <p role="status">
              {notice}
              <button type="button" className="text" onClick={() => setNotice("")}>
                閉じる
              </button>
            </p>
          )}
        </div>

        <div className="map-buttons">
          <label>
            <span className="visually-hidden">地図の種類</span>
            <select value={layer} onChange={(e) => setLayer(e.target.value as Layer)}>
              {Object.entries(layers).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button type="button" aria-label={locationLabel} aria-pressed={locating} onClick={toggleLocation}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="6" />
              {following && <circle cx="12" cy="12" r="2" className="fill" />}
              <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
            </svg>
          </button>
          {(panel.type === "none" || panel.type === "detail") && (
            <button type="button" className="primary" aria-label="マーカーを追加" onClick={() => startPlacing()}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {panel.type === "none" && locating && (
        <div className="panel compact">
          {fix ? (
            <p>
              現在地 {formatPosition(fix)}
              <small>
                {fixStale ? "更新が止まっています" : `誤差 約${formatDistance(fix.accuracy)}`}
              </small>
            </p>
          ) : (
            <p>現在地を取得しています</p>
          )}
        </div>
      )}

      {panel.type === "placing" && (
        <div className="panel">
          <p>
            地図を動かして、中央の印を置きたい場所に合わせます。
            {center && <small>{formatPosition(center)}</small>}
          </p>
          <div className="actions">
            <button type="button" onClick={place}>
              ここに置く
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() =>
                setPanel(panel.draft ? { type: "form", draft: panel.draft } : { type: "none" })
              }
            >
              やめる
            </button>
          </div>
        </div>
      )}

      {panel.type === "form" && (
        <MarkerForm
          key={panel.draft.id ?? "new"}
          draft={panel.draft}
          onSave={saveDraft}
          onMove={startPlacing}
          onCancel={(id) => setPanel(id ? { type: "detail", id } : { type: "none" })}
        />
      )}

      {panel.type === "detail" && selected && (
        <section className="panel" aria-label="マーカーの詳細">
          <h2>{selected.name || markerKinds[selected.kind].label}</h2>
          {selected.note && <p className="note">{selected.note}</p>}
          <p>
            {markerKinds[selected.kind].label} {formatPosition(selected)}
            {fix && (
              <small>
                現在地から {formatDistance(distance(fix, selected))}、
                {formatBearing(bearing(fix, selected))}（真北基準）
              </small>
            )}
          </p>
          {panel.confirmDelete ? (
            <div className="actions">
              <button type="button" className="danger" onClick={() => remove(selected.id)}>
                削除する
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setPanel({ type: "detail", id: selected.id })}
              >
                やめる
              </button>
            </div>
          ) : (
            <div className="actions">
              <button type="button" onClick={() => setPanel({ type: "form", draft: selected })}>
                編集
              </button>
              <button type="button" className="secondary" onClick={() => void copy(selected)}>
                座標をコピー
              </button>
              <button
                type="button"
                className="secondary"
                onClick={() => setPanel({ type: "detail", id: selected.id, confirmDelete: true })}
              >
                削除
              </button>
              <button type="button" className="secondary" onClick={() => setPanel({ type: "none" })}>
                閉じる
              </button>
            </div>
          )}
        </section>
      )}
    </>
  );
}

function MarkerForm({
  draft: initial,
  onSave,
  onMove,
  onCancel,
}: {
  draft: Draft;
  onSave: (draft: Draft) => void;
  onMove: (draft: Draft) => void;
  onCancel: (id?: string) => void;
}) {
  const [draft, setDraft] = useState(initial);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSave({ ...draft, name: draft.name.trim(), note: draft.note.trim() });
  };

  return (
    <form className="panel" onSubmit={submit}>
      <fieldset>
        <legend>種類</legend>
        <div className="kinds">
          {(Object.keys(markerKinds) as MarkerKind[]).map((kind) => (
            <label key={kind}>
              <input
                type="radio"
                name="kind"
                checked={draft.kind === kind}
                onChange={() => setDraft({ ...draft, kind })}
              />
              {markerKinds[kind].label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        名前（任意）
        <input
          type="text"
          maxLength={40}
          autoComplete="off"
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
      </label>
      <label className="field">
        メモ（任意）
        <textarea
          rows={2}
          maxLength={500}
          value={draft.note}
          onChange={(e) => setDraft({ ...draft, note: e.target.value })}
        />
      </label>
      <p>
        <small>{formatPosition(draft)}</small>
      </p>
      <div className="actions">
        <button type="submit">保存</button>
        <button type="button" className="secondary" onClick={() => onMove(draft)}>
          位置を変える
        </button>
        <button type="button" className="secondary" onClick={() => onCancel(draft.id)}>
          やめる
        </button>
      </div>
    </form>
  );
}
