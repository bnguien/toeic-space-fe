import { ChevronRight, FileText, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

import styles from "./PrivacyLinksCard.module.css";

const LINKS = [
  {
    to: "/terms",
    icon: FileText,
    title: "Điều khoản sử dụng",
    description: "Quy định khi học trên TOEICSpace",
  },
  {
    to: "/privacy",
    icon: ShieldCheck,
    title: "Chính sách bảo mật",
    description: "Dữ liệu được lưu và cách dùng",
  },
];

export function PrivacyLinksCard() {
  return (
    <section className={styles.card} aria-labelledby="privacy-links-title">
      <h2 id="privacy-links-title">Quyền riêng tư và tài khoản</h2>
      <div className={styles.links}>
        {LINKS.map(({ to, icon: Icon, title, description }) => (
          <Link key={to} to={to} className={styles.link}>
            <span className={styles.icon} aria-hidden="true">
              <Icon size={21} strokeWidth={2.2} />
            </span>
            <span className={styles.text}>
              <strong>{title}</strong>
              <span>{description}</span>
            </span>
            <ChevronRight size={19} strokeWidth={2.2} aria-hidden="true" />
          </Link>
        ))}
      </div>
    </section>
  );
}
