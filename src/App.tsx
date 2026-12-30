import { useEffect, useState } from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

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

  return (
    <main>
      <h1>NEXUS CORE</h1>
      <p>開発中です。機能はこれから追加します。</p>

      <p role="status" className={`connection ${connection}`}>
        {connectionLabel[connection]}
      </p>

      {!installed && (
        <section>
          <h2>ホーム画面に追加</h2>
          <p>iPhone: Safariの共有メニューから「ホーム画面に追加」を選びます。</p>
          <p>Android: Chromeのメニューから「ホーム画面に追加」を選びます。</p>
        </section>
      )}

      {needRefresh && (
        <section role="alert">
          <p>新しいバージョンがあります。</p>
          <button type="button" onClick={() => void updateServiceWorker(true)}>
            更新する
          </button>
        </section>
      )}
    </main>
  );
}
