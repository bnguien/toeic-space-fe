/** Facts shown in both legal pages. Change a value here and every place shows it. */
export const LEGAL_INFO = {
  effectiveDate: "10.10.2026",
  supportEmail: "support@toeicspace.vn",
  /** Date after which the personal data of a deleted account is gone. */
  deletedDataRetention: "10.10.2027",
  /** Date until which order details are kept. */
  orderRetention: "10.10.2027",
} as const;

export type LegalInfoKey = keyof typeof LEGAL_INFO;
