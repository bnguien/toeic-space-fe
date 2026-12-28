import { LEGAL_INFO, type LegalInfoKey } from "../utils/legalInfo";
import styles from "./LegalPage.module.css";

/** A fact from LEGAL_INFO; the support email is a mail link. */
export function LegalValue({ name }: { name: LegalInfoKey }) {
  const value = LEGAL_INFO[name];
  if (name === "supportEmail")
    return (
      <a className={styles.textLink} href={`mailto:${value}`}>
        {value}
      </a>
    );
  return <>{value}</>;
}
