import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { MapView } from "./MapView";

type Connection = "checking" | "ok" | "error" | "offline";

const connectionLabel: Record<Connection, string> = {
  checking: "確認中",
  ok: "接続済み",
  error: "サーバーに接続できません",
  offline: "オフライン",
};

function useConnection(): Connection {
  const [connection, setConnection] = useState<Connection>("checking");

  useEffect(() => {
    let current: AbortController | undefined;

    const check = async () => {
      current?.abort();
      if (!navigator.onLine) {
        setConnection("offline");
        return;
      }
      const controller = new AbortController();
      current = controller;
      setConnection("checking");
      try {
        const res = await fetch("/api/health", { signal: controller.signal });
        if (!controller.signal.aborted) setConnection(res.ok ? "ok" : "error");
      } catch {
        if (!controller.signal.aborted) setConnection("error");
      }
    };

    void check();
    window.addEventListener("online", check);
    window.addEventListener("offline", check);
    return () => {
      current?.abort();
      window.removeEventListener("online", check);
      window.removeEventListener("offline", check);
    };
  }, []);

  return connection;
}

export function App() {
  const connection = useConnection();
  const installed = window.matchMedia("(display-mode: standalone)").matches;
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  const [infoOpen, setInfoOpen] = useState(false);

  return (
    <div className="app">
      <header>
        <h1>NEXUS CORE</h1>
        <p role="status" className={`connection ${connection}`}>
          {connectionLabel[connection]}
        </p>
        <button
          type="button"
          className="text"
          aria-expanded={infoOpen}
          onClick={() => setInfoOpen(!infoOpen)}
        >
          {infoOpen ? "閉じる" : "使い方"}
        </button>
      </header>

      {needRefresh && (
        <div className="update" role="alert">
          <p>新しいバージョンがあります。</p>
          <button type="button" onClick={() => void updateServiceWorker(true)}>
            更新する
          </button>
        </div>
      )}

      {/* The map stays mounted behind the guide, so unsaved input is kept. */}
      <main hidden={infoOpen}>
        <MapView />
      </main>
      {infoOpen && <Guide installed={installed} />}
    </div>
  );
}

function Guide({ installed }: { installed: boolean }) {
  return (
    <div className="guide">
      <section>
        <h2>マーカーを置く</h2>
        <p>右の「＋」を押すか、地図を長押しします。</p>
      </section>
      <section>
        <h2>データの扱い</h2>
        <p>現在地とマーカーはこの端末だけで使い、NEXUS COREのサーバーには送りません。</p>
        <p>ブラウザのサイトデータを消すと、マーカーも消えます。</p>
        <p>
          地図の画像は国土地理院から直接読み込みます。そのため、表示した範囲とIPアドレスは国土地理院に伝わります。
        </p>
      </section>
      {!installed && (
        <section>
          <h2>ホーム画面に追加</h2>
          <p>iPhone: Safariの共有メニューから「ホーム画面に追加」を選びます。</p>
          <p>Android: Chromeのメニューから「ホーム画面に追加」を選びます。</p>
          <p>
            iPhoneでは、ブラウザで置いたマーカーはホーム画面のアプリに引き継がれません。先に追加してから使ってください。
          </p>
        </section>
      )}
    </div>
  );
}
