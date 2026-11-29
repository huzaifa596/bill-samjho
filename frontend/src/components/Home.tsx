import { useRef, useState } from "react";
import { useT } from "../i18n";

/** Dashboard start: drop zone for a photo or PDF bill, plus tips and shortcuts. */
export function Home({ onPhoto, onGuard, onGuide }: { onPhoto: (file: Blob) => void; onGuard: () => void; onGuide: () => void }) {
  const t = useT();
  const camera = useRef<HTMLInputElement>(null);
  const upload = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);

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
    <section className="dash-home">
      <div className="page-hero">
        <span className="pill">{t("navCheck")}</span>
        <h1>{t("heroTitle")}</h1>
        <p>{t("heroBody")}</p>
      </div>

      <div className="dash-grid">
        <div
          className={`dropzone${drag ? " over" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDrag(true);
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDrag(false);
            const file = e.dataTransfer.files?.[0];
            if (file) onPhoto(file);
          }}
        >
          <div className="drop-icon" aria-hidden>
            <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 16V4M7 9l5-5 5 5" />
              <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
            </svg>
          </div>
          <h2>{t("dropTitle")}</h2>
          <p>{t("dropBody")}</p>
          <div className="drop-actions">
            <button className="btn primary" onClick={() => camera.current?.click()}>
              📷 {t("takePhoto")}
            </button>
            <button className="btn ghost" onClick={() => upload.current?.click()}>
              📄 {t("uploadFile")}
            </button>
          </div>
          <button className="btn link" onClick={useSample}>
            {t("trySample")} →
          </button>
          <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
          <input ref={upload} type="file" accept="image/*,application/pdf" hidden onChange={pick} />
          <p className="privacy-line">🔒 {t("privacy")}</p>
        </div>

        <aside className="dash-aside">
          <div className="card tips">
            <h3>{t("tipsTitle")}</h3>
            <ul className="check-list">
              <li>{t("tip1")}</li>
              <li>{t("tip2")}</li>
              <li>{t("tip3")}</li>
            </ul>
            <button className="btn link small" onClick={onGuide}>
              {t("navGuide")} →
            </button>
          </div>
          <button className="card guard-promo" onClick={onGuard}>
            <span className="guard-icon" aria-hidden>
              <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z" />
              <path d="m13 8-3 5h4l-2 4" />
            </svg>
            </span>
            <span>
              <b>{t("guardTitle")}</b>
              <span className="muted-line">{t("guardPromo")}</span>
            </span>
          </button>
        </aside>
      </div>

      <ol className="steps-row">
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
