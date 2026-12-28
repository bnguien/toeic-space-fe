export interface LegalInfoItem {
  /** Shown in a dashed box while the value is not decided yet. */
  label: string;
  value: string | null;
}

/**
 * Facts the team still has to decide. Fill in `value` here and every place in both pages shows it
 * instead of the dashed "[label]" box.
 */
export const LEGAL_INFO = {
  effectiveDate: { label: "ngày áp dụng", value: null },
  supportEmail: { label: "email hỗ trợ", value: null },
  refundPolicy: { label: "chính sách hoàn tiền", value: null },
  deletedDataRetention: { label: "thời hạn", value: null },
  orderRetention: { label: "thời hạn", value: null },
} satisfies Record<string, LegalInfoItem>;

export type LegalInfoKey = keyof typeof LEGAL_INFO;
