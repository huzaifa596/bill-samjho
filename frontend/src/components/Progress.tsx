import { useT, type StringKey } from "../i18n";

export type Step = "upload" | "read" | "audit" | "explain";

const STEPS: { id: Step; label: StringKey }[] = [
  { id: "upload", label: "stepUpload" },
  { id: "read", label: "stepRead" },
  { id: "audit", label: "stepAudit" },
  { id: "explain", label: "stepExplain" },
];

export function Progress({ step }: { step: Step }) {
  const t = useT();
  const current = STEPS.findIndex((s) => s.id === step);
  return (
    <section className="card progress" aria-live="polite">
      <div className="spinner" aria-hidden />
      <ol>
        {STEPS.map((s, i) => (
          <li key={s.id} className={i < current ? "done" : i === current ? "active" : ""}>
            <span className="dot" aria-hidden>
              {i < current ? "✓" : i + 1}
            </span>
            {t(s.label)}
          </li>
        ))}
      </ol>
    </section>
  );
}
