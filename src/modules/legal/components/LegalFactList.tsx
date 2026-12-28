import type { LucideIcon } from "lucide-react";

import styles from "./LegalPage.module.css";

export interface LegalFact {
  icon: LucideIcon;
  title: string;
  text: string;
  note?: string;
}

/** Card with one row per kind of data or outside service. */
export function LegalFactList({ facts }: { facts: readonly LegalFact[] }) {
  return (
    <div className={styles.facts}>
      {facts.map(({ icon: Icon, title, text, note }) => (
        <div key={title} className={styles.fact}>
          <span className={styles.factIcon} aria-hidden="true">
            <Icon size={21} strokeWidth={2.2} />
          </span>
          <div className={styles.factBody}>
            <h3>{title}</h3>
            <p>{text}</p>
            {note && <p className={styles.factNote}>{note}</p>}
          </div>
        </div>
      ))}
    </div>
  );
}
