import { changes } from "../../utils/audit";
import styles from "./audit.module.css";

export function AuditChanges({
  previousValue,
  newValue,
  bank = false,
}: {
  previousValue?: string | null;
  newValue?: string | null;
  bank?: boolean;
}) {
  const rows = changes(previousValue, newValue, bank);
  if (!rows.length) return <p>Không có trường thay đổi để hiển thị.</p>;
  return (
    <div className={styles.scroll}>
      <table className={styles.changes} aria-label="Dữ liệu thay đổi">
        <thead>
          <tr>
            <th>Trường</th>
            <th>Trước</th>
            <th>Sau</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>{row.before}</td>
              <td>{row.after}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
