import { useT, type Lang } from "../i18n";

export type Section = "check" | "guard" | "guide";

const ICONS: Record<Section | "home", React.ReactNode> = {
  check: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 3h7l5 5v13H7z" />
      <path d="M14 3v5h5M10 13h6M10 17h4" />
    </svg>
  ),
  guard: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3 4.5 6v6c0 4.5 3.2 7.8 7.5 9 4.3-1.2 7.5-4.5 7.5-9V6z" />
      <path d="m13 8-3 5h4l-2 4" />
    </svg>
  ),
  guide: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 20.5A2.5 2.5 0 0 1 6.5 18H20v3H6.5" />
    </svg>
  ),
  home: (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 11 12 4l9 7M5.5 9.5V20h13V9.5" />
    </svg>
  ),
};

export function Shell({
  section,
  lang,
  onLang,
  onNavigate,
  children,
}: {
  section: Section;
  lang: Lang;
  onLang: (l: Lang) => void;
  onNavigate: (s: Section) => void;
  children: React.ReactNode;
}) {
  const t = useT();
  const items: { id: Section; label: string }[] = [
    { id: "check", label: t("navCheck") },
    { id: "guard", label: t("guardTitle") },
    { id: "guide", label: t("navGuide") },
  ];
  return (
    <div className="shell">
      <aside className="side no-print">
        <a className="side-logo" href="#/" aria-label={t("appName")}>
          <span className="logo-mark" aria-hidden>
            <svg viewBox="0 0 24 24" width="17" height="17">
              <path d="M13.5 2 5 13.5h5.5L9 22l9-12h-5.5z" fill="currentColor" />
            </svg>
          </span>
          <span>{t("appName")}</span>
        </a>
        <nav className="side-nav" aria-label="Dashboard">
          {items.map((it) => (
            <button key={it.id} className={section === it.id ? "on" : ""} aria-current={section === it.id ? "page" : undefined} onClick={() => onNavigate(it.id)}>
              {ICONS[it.id]}
              <span>{it.label}</span>
            </button>
          ))}
          <a href="#/">
            {ICONS.home}
            <span>{t("navHome")}</span>
          </a>
        </nav>
        <div className="side-card">
          <b>{t("sideTipTitle")}</b>
          <p>{t("sideTip")}</p>
        </div>
        <div className="lang-toggle side-lang" role="group" aria-label="Language">
          <button aria-pressed={lang === "en"} onClick={() => onLang("en")}>
            English
          </button>
          <button aria-pressed={lang === "ur"} onClick={() => onLang("ur")} className="ur">
            اردو
          </button>
        </div>
      </aside>

      <div className="main-col">
        <header className="mobile-top no-print">
          <a className="side-logo" href="#/">
            <span className="logo-mark" aria-hidden>
              <svg viewBox="0 0 24 24" width="16" height="16">
                <path d="M13.5 2 5 13.5h5.5L9 22l9-12h-5.5z" fill="currentColor" />
              </svg>
            </span>
            <span>{t("appName")}</span>
          </a>
          <div className="lang-toggle" role="group" aria-label="Language">
            <button aria-pressed={lang === "en"} onClick={() => onLang("en")}>
              EN
            </button>
            <button aria-pressed={lang === "ur"} onClick={() => onLang("ur")} className="ur">
              اردو
            </button>
          </div>
        </header>
        <main className="page">{children}</main>
        <footer className="footer no-print">
          <p>{t("disclaimer")}</p>
        </footer>
      </div>

      <nav className="tabbar no-print" aria-label="Dashboard">
        {items.map((it) => (
          <button key={it.id} className={section === it.id ? "on" : ""} onClick={() => onNavigate(it.id)}>
            {ICONS[it.id]}
            <span>{it.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
