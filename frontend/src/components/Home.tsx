import { useRef } from "react";
import { useT } from "../i18n";

export function Home({ onPhoto, onGuard }: { onPhoto: (file: Blob) => void; onGuard: () => void }) {
  const t = useT();
  const camera = useRef<HTMLInputElement>(null);
  const upload = useRef<HTMLInputElement>(null);

  async function useSample() {
    const res = await fetch("/sample-bill.png");
    onPhoto(await res.blob());
  }

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onPhoto(file);
    e.target.value = "";
  };

  return (
    <section className="home">
      <div className="hero">
        <p className="eyebrow">{t("tagline")}</p>
        <h1>{t("heroTitle")}</h1>
        <p className="lead">{t("heroBody")}</p>
        <div className="actions">
          <button className="btn primary big" onClick={() => camera.current?.click()}>
            📷 {t("takePhoto")}
          </button>
          <button className="btn ghost" onClick={() => upload.current?.click()}>
            📄 {t("uploadFile")}
          </button>
          <button className="btn link" onClick={useSample}>
            {t("trySample")}
          </button>
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
          <input ref={upload} type="file" accept="image/*,application/pdf" hidden onChange={pick} />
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
      <button className="card guard-promo" onClick={onGuard}>
        <span className="guard-icon" aria-hidden>
          🛡️
        </span>
        <span>
          <b>{t("guardTitle")}</b>
          <span className="muted-line">{t("guardPromo")}</span>
        </span>
      </button>
    </section>
  );
}
