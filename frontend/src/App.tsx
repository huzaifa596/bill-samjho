import { lazy, Suspense, useEffect, useState } from "react";
import { confirmBill, startBill, waitForStatus, type BillRecord, type ExtractedBill } from "./api";
import { Confirm } from "./components/Confirm";
import { GuardDashboard, GuardSetupView } from "./components/Guard";
import { Home } from "./components/Home";
import { Progress, type Step } from "./components/Progress";
import { Result, type GuardPrefill } from "./components/Result";
import { GuidePage } from "./dashboard/GuidePage";
import { Shell, type Section } from "./dashboard/Shell";
import { LangContext, useT, type Lang } from "./i18n";
import { preparePhoto } from "./image";

// The landing page (GSAP, Lenis, three.js/Vanta) loads only when visited.
const Landing = lazy(() => import("./landing/Landing").then((m) => ({ default: m.Landing })));

type Route = { name: "landing" } | { name: "check" } | { name: "guard-setup" } | { name: "guard"; id: string } | { name: "guide" };

type CheckView =
  | { name: "home" }
  | { name: "working"; step: Step }
  | { name: "confirm"; bill: BillRecord }
  | { name: "result"; bill: BillRecord }
  | { name: "error"; message: string };

const LAST_GUARD = "lastGuard";

function parseRoute(hash: string): Route {
  const guard = /^#\/guard\/([0-9a-f-]{36})$/.exec(hash);
  if (guard) return { name: "guard", id: guard[1]! };
  if (hash === "#/app") return { name: "check" };
  if (hash === "#/app/guard") return { name: "guard-setup" };
  if (hash === "#/guide") return { name: "guide" };
  return { name: "landing" };
}

const go = (hash: string) => {
  if (window.location.hash !== hash) window.location.hash = hash;
};

export function App() {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem("lang") === "ur" ? "ur" : "en"));
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash));
  const [view, setView] = useState<CheckView>({ name: "home" });
  const [prefill, setPrefill] = useState<GuardPrefill | null>(null);

  useEffect(() => {
    localStorage.setItem("lang", lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "ur" ? "rtl" : "ltr";
  }, [lang]);

  useEffect(() => {
    const on = () => setRoute(parseRoute(window.location.hash));
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.body.classList.toggle("is-landing", route.name === "landing");
    if (route.name === "guard") localStorage.setItem(LAST_GUARD, route.id);
  }, [route]);

  useEffect(() => {
    if (route.name === "check") window.scrollTo({ top: 0, behavior: "smooth" });
  }, [view.name, route.name]);

  async function handlePhoto(file: Blob) {
    try {
      setView({ name: "working", step: "upload" });
      const photo = await preparePhoto(file);
      const billId = await startBill(photo);
      setView({ name: "working", step: "read" });
      setView({ name: "confirm", bill: await waitForStatus(billId, ["needs-confirmation"]) });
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

  if (route.name === "landing") {
    return (
      <Suspense fallback={<div className="lp-fallback" />}>
        <Landing lang={lang} onLang={setLang} />
      </Suspense>
    );
  }

  const section: Section = route.name === "guide" ? "guide" : route.name === "check" ? "check" : "guard";
  const navigate = (s: Section) => {
    if (s === "check") {
      if (route.name === "check") setView({ name: "home" });
      go("#/app");
    } else if (s === "guide") go("#/guide");
    else {
      const last = localStorage.getItem(LAST_GUARD);
      setPrefill(null);
      go(last ? `#/guard/${last}` : "#/app/guard");
    }
  };
  const resetCheck = () => {
    setView({ name: "home" });
    go("#/app");
  };

  return (
    <LangContext.Provider value={lang}>
      <Shell section={section} lang={lang} onLang={setLang} onNavigate={navigate}>
        {route.name === "check" && (
          <>
            {view.name === "home" && <Home onPhoto={handlePhoto} onGuard={() => go("#/app/guard")} onGuide={() => go("#/guide")} />}
            {view.name === "working" && <Progress step={view.step} />}
            {view.name === "confirm" && <Confirm bill={view.bill} onConfirm={handleConfirm} onRetry={resetCheck} />}
            {view.name === "result" && (
              <Result
                bill={view.bill}
                onAnother={resetCheck}
                onGuard={(p) => {
                  setPrefill(p);
                  go("#/app/guard");
                }}
              />
            )}
            {view.name === "error" && <ErrorView message={view.message} onRetry={resetCheck} />}
          </>
        )}
        {route.name === "guard-setup" && <GuardSetupView prefill={prefill} onCreated={(id) => go(`#/guard/${id}`)} />}
        {route.name === "guard" && <GuardDashboard guardId={route.id} onNew={() => { localStorage.removeItem(LAST_GUARD); setPrefill(null); go("#/app/guard"); }} />}
        {route.name === "guide" && <GuidePage onStart={() => go("#/app")} />}
      </Shell>
    </LangContext.Provider>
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
