import { LEGAL_INFO, type LegalInfoItem, type LegalInfoKey } from "../utils/legalInfo";
import styles from "./LegalPage.module.css";

/** A fact from LEGAL_INFO, or a dashed "[label]" box while the team has not decided it. */
export function LegalValue({ name }: { name: LegalInfoKey }) {
  const { label, value }: LegalInfoItem = LEGAL_INFO[name];
  if (value === null) return <span className={styles.pending}>[{label}]</span>;
  if (name === "supportEmail")
    return (
      <a className={styles.textLink} href={`mailto:${value}`}>
        {value}
      </a>
    );
  return <>{value}</>;
}
