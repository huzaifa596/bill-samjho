import { useEffect, useState } from "react";
import { confirmBill, startBill, waitForStatus, type BillRecord, type ExtractedBill } from "./api";
import { Confirm } from "./components/Confirm";
import { Home } from "./components/Home";
import { Progress, type Step } from "./components/Progress";
import { Result } from "./components/Result";
import { LangContext, useT, type Lang } from "./i18n";
import { preparePhoto } from "./image";

type View =
  | { name: "home" }
  | { name: "working"; step: Step }
  | { name: "confirm"; bill: BillRecord }
  | { name: "result"; bill: BillRecord }
  | { name: "error"; message: string };

export function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("lang") === "ur" ? "ur" : "en"));
  const [view, setView] = useState<View>({ name: "home" });

  useEffect(() => {
    localStorage.setItem("lang", lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [view.name]);

  async function handlePhoto(file: Blob) {
    try {
      setView({ name: "working", step: "upload" });
      const photo = await preparePhoto(file);
      const billId = await startBill(photo);
      setView({ name: "working", step: "read" });
      const bill = await waitForStatus(billId, ["needs-confirmation"]);
      setView({ name: "confirm", bill });
    } catch (err) {
      setView({ name: "error", message: (err as Error).message });
    }
  }

  async function handleConfirm(billId: string, bill: ExtractedBill) {
    try {
      setView({ name: "working", step: "audit" });
      await confirmBill(billId, bill);
      const done = await waitForStatus(billId, ["done"], (b) => {
        if (b.audit) setView({ name: "working", step: "explain" });
      });
      setView({ name: "result", bill: done });
    } catch (err) {
      setView({ name: "error", message: (err as Error).message });
    }
  }

  return (
    <LangContext.Provider value={lang}>
      <Header lang={lang} onLang={setLang} onHome={() => setView({ name: "home" })} />
      <main className="page">
        {view.name === "home" && <Home onPhoto={handlePhoto} />}
        {view.name === "working" && <Progress step={view.step} />}
        {view.name === "confirm" && (
          <Confirm bill={view.bill} onConfirm={handleConfirm} onRetry={() => setView({ name: "home" })} />
        )}
        {view.name === "result" && <Result bill={view.bill} onAnother={() => setView({ name: "home" })} />}
        {view.name === "error" && <ErrorView message={view.message} onRetry={() => setView({ name: "home" })} />}
      </main>
      <Footer />
    </LangContext.Provider>
  );
}

function Header({ lang, onLang, onHome }: { lang: Lang; onLang: (l: Lang) => void; onHome: () => void }) {
  const t = useT();
  return (
    <header className="topbar">
      <button className="brand" onClick={onHome} aria-label={t("appName")}>
        <span className="brand-mark" aria-hidden>
          ⚡
        </span>
        <span className="brand-name">{t("appName")}</span>
      </button>
      <div className="lang-toggle" role="group" aria-label="Language">
        <button aria-pressed={lang === "en"} onClick={() => onLang("en")}>
          English
        </button>
        <button aria-pressed={lang === "ur"} onClick={() => onLang("ur")} className="ur">
          اردو
        </button>
      </div>
    </header>
  );
}

function ErrorView({ message, onRetry }: { message: string; onRetry: () => void }) {
  const t = useT();
  return (
    <section className="card center">
      <p className="error-text">{message}</p>
      <button className="btn primary" onClick={onRetry}>
        {t("tryAgain")}
      </button>
    </section>
  );
}

function Footer() {
  const t = useT();
  return (
    <footer className="footer">
      <p>{t("disclaimer")}</p>
    </footer>
  );
}
