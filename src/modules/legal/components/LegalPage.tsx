import { useEffect, useMemo, type ReactNode } from "react";
import { Link, useLocation, useNavigationType } from "react-router-dom";
import { Check, ChevronDown } from "lucide-react";

import { Footer } from "@/modules/landing";
import { isOpenedFromApp } from "@/shared/utils/app-origin";

import { useActiveSection } from "../utils/useActiveSection";
import { LegalValue } from "./LegalValue";
import styles from "./LegalPage.module.css";

export interface LegalSection {
  id: string;
  title: string;
  body: ReactNode;
}

interface LegalPageProps {
  title: string;
  description: string;
  mascot: string;
  /** "Đọc nhanh": the page in three lines. */
  summary: readonly string[];
  /** Keep this array outside the component: its identity drives the scroll tracking. */
  sections: readonly LegalSection[];
}

const LEGAL_TABS = [
  { to: "/terms", label: "Điều khoản" },
  { to: "/privacy", label: "Bảo mật" },
];

export function LegalPage({ title, description, mascot, summary, sections }: LegalPageProps) {
  const { pathname, search, hash } = useLocation();
  const navigationType = useNavigationType();
  const fromApp = isOpenedFromApp(search);
  const ids = useMemo(() => sections.map((section) => section.id), [sections]);
  const activeId = useActiveSection(ids);

  useEffect(() => {
    document.title = `${title} | TOEICSpace`;
  }, [title]);

  // The router keeps the scroll position: a link from a footer would open this page at its end.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    else if (navigationType !== "POP") window.scrollTo({ top: 0, behavior: "instant" });
    // Only when the page changes; in-page links scroll by themselves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const contents = (
    <ol className={styles.tocList}>
      {sections.map((section, index) => (
        <li key={section.id}>
          <a
            href={`#${section.id}`}
            className={styles.tocLink}
            aria-current={section.id === activeId ? "location" : undefined}
          >
            <span className={styles.tocNumber}>{index + 1}</span>
            {section.title}
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <div className={`${styles.page} ${fromApp ? styles.inApp : ""}`}>
      <section className={styles.hero}>
        <div className={styles.rings} aria-hidden="true" />
        <div className={styles.heroInner}>
          <div className={styles.heroText}>
            {!fromApp && (
              <nav className={styles.breadcrumb} aria-label="Đường dẫn trang">
                <Link to="/">Trang chủ</Link>
                <span aria-hidden="true">›</span>
                <span aria-current="page">{title}</span>
              </nav>
            )}
            <h1>{title}</h1>
            <p>{description}</p>
            {!fromApp && (
              <nav className={styles.tabs} aria-label="Trang pháp lý">
                {LEGAL_TABS.map((tab) => (
                  <Link
                    key={tab.to}
                    to={tab.to}
                    aria-current={tab.to === pathname ? "page" : undefined}
                  >
                    {tab.label}
                  </Link>
                ))}
              </nav>
            )}
          </div>
          <div className={styles.illustration} aria-hidden="true">
            <div className={styles.burst} />
            <div className={styles.mascotFrame}>
              <img src={mascot} alt="" width={170} height={170} />
            </div>
          </div>
        </div>
      </section>

      <main className={styles.main}>
        <aside className={styles.sidebar}>
          <nav className={styles.toc} aria-label="Mục lục">
            <h2>Trong trang này</h2>
            {contents}
          </nav>
        </aside>

        <div className={styles.content}>
          <section className={styles.summary}>
            <h2>Đọc nhanh</h2>
            <ul>
              {summary.map((line) => (
                <li key={line}>
                  <Check size={20} strokeWidth={2.2} aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </section>

          <p className={styles.effective}>
            Có hiệu lực từ <LegalValue name="effectiveDate" />
          </p>

          <details className={styles.mobileToc}>
            <summary>
              Mục lục, {sections.length} mục
              <ChevronDown size={20} strokeWidth={2.2} aria-hidden="true" />
            </summary>
            {contents}
          </details>

          {sections.map((section, index) => (
            <section key={section.id} id={section.id} className={styles.section}>
              <h2>
                {index + 1}. {section.title}
              </h2>
              {section.body}
            </section>
          ))}
        </div>
      </main>

      {!fromApp && <Footer />}
    </div>
  );
}
