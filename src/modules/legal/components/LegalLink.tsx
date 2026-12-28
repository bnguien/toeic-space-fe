import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

import { isOpenedFromApp, withAppOrigin } from "@/shared/utils/app-origin";

import styles from "./LegalPage.module.css";

interface LegalLinkProps {
  to: string;
  /** Plain text inside the app, which has its own screen for this page. */
  webOnly?: boolean;
  children: ReactNode;
}

/** Text link to another page; keeps `?from=app` so the app never shows the site chrome. */
export function LegalLink({ to, webOnly = false, children }: LegalLinkProps) {
  const { search } = useLocation();
  const fromApp = isOpenedFromApp(search);
  if (webOnly && fromApp) return <>{children}</>;
  return (
    <Link className={styles.textLink} to={withAppOrigin(to, fromApp)}>
      {children}
    </Link>
  );
}
