import { useEffect, useState } from "react";
import { confirmBill, startBill, waitForStatus, type BillRecord, type ExtractedBill } from "./api";
import { Confirm } from "./components/Confirm";
import { GuardDashboard, GuardSetupView } from "./components/Guard";
import { Home } from "./components/Home";
import { Progress, type Step } from "./components/Progress";
import { Result, type GuardPrefill } from "./components/Result";
import { LangContext, useT, type Lang } from "./i18n";
import { preparePhoto } from "./image";

type View =
  | { name: "home" }
  | { name: "working"; step: Step }
  | { name: "confirm"; bill: BillRecord }
  | { name: "result"; bill: BillRecord }
  | { name: "guard-setup"; prefill: GuardPrefill | null }
  | { name: "guard"; guardId: string }
  | { name: "error"; message: string };

const GUARD_HASH = /^#\/guard\/([0-9a-f-]{36})$/;
const initialView = (): View => {
  const m = GUARD_HASH.exec(window.location.hash);
  return m ? { name: "guard", guardId: m[1]! } : { name: "home" };
};

export function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("lang") === "ur" ? "ur" : "en"));
  const [view, setView] = useState<View>(initialView);

  useEffect(() => {
    localStorage.setItem("lang", lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Guards get a shareable/bookmarkable URL; everything else lives at the root.
    const hash = view.name === "guard" ? `#/guard/${view.guardId}` : "";
    if (window.location.hash !== hash) history.replaceState(null, "", hash || window.location.pathname);
  }, [view]);

  useEffect(() => {
    const onHash = () => setView(initialView());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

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

  const home = () => setView({ name: "home" });
  return (
    <LangContext.Provider value={lang}>
      <Header lang={lang} onLang={setLang} onHome={home} />
      <main className="page">
        {view.name === "home" && <Home onPhoto={handlePhoto} onGuard={() => setView({ name: "guard-setup", prefill: null })} />}
        {view.name === "working" && <Progress step={view.step} />}
        {view.name === "confirm" && <Confirm bill={view.bill} onConfirm={handleConfirm} onRetry={home} />}
        {view.name === "result" && (
          <Result bill={view.bill} onAnother={home} onGuard={(prefill) => setView({ name: "guard-setup", prefill })} />
        )}
        {view.name === "guard-setup" && (
          <GuardSetupView prefill={view.prefill} onCreated={(guardId) => setView({ name: "guard", guardId })} />
        )}
        {view.name === "guard" && <GuardDashboard guardId={view.guardId} />}
        {view.name === "error" && <ErrorView message={view.message} onRetry={home} />}
      </main>
      <Footer />
    </LangContext.Provider>
  );
}

function Header({ lang, onLang, onHome }: { lang: Lang; onLang: (l: Lang) => void; onHome: () => void }) {
  const t = useT();
  return (
    <header className="topbar no-print">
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
    <footer className="footer no-print">
      <p>{t("disclaimer")}</p>
    </footer>
  );
}
