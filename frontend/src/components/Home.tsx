import { useRef } from "react";
import { useT } from "../i18n";

export function Home({ onPhoto }: { onPhoto: (file: Blob) => void }) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);

  async function useSample() {
    const res = await fetch("/sample-bill.png");
    onPhoto(await res.blob());
  }

  return (
    <section className="home">
      <div className="hero">
        <p className="eyebrow">{t("tagline")}</p>
        <h1>{t("heroTitle")}</h1>
        <p className="lead">{t("heroBody")}</p>
        <div className="actions">
          <button className="btn primary big" onClick={() => input.current?.click()}>
            📷 {t("takePhoto")}
          </button>
          <button className="btn ghost" onClick={useSample}>
            {t("trySample")}
          </button>
          <input
            ref={input}
            type="file"
            accept="image/*"
            capture="environment"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onPhoto(file);
              e.target.value = "";
            }}
          />
        </div>
        <p className="privacy">🔒 {t("privacy")}</p>
      </div>
      <ol className="how">
        <li>
          <span className="how-num">1</span>
          {t("how1")}
        </li>
        <li>
          <span className="how-num">2</span>
          {t("how2")}
        </li>
        <li>
          <span className="how-num">3</span>
          {t("how3")}
        </li>
      </ol>
    </section>
  );
}
