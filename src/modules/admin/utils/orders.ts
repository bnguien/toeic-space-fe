import type { Tone } from "../components/ui/Badge";

type Label = { label: string; tone: Tone };

export const ORDER_STATUS: Record<string, Label> = {
  Pending: { label: "Chờ thanh toán", tone: "pearl" },
  Paid: { label: "Đã thanh toán", tone: "green" },
  Expired: { label: "Quá hạn", tone: "neutral" },
  Cancelled: { label: "Đã hủy", tone: "neutral" },
};

export const FULFILLMENT: Record<string, Label> = {
  NotStarted: { label: "Chưa cấp", tone: "neutral" },
  Pending: { label: "Đang cấp quyền", tone: "pearl" },
  Completed: { label: "Đã cấp quyền", tone: "green" },
  NeedsReview: { label: "Cần xử lý", tone: "rose" },
};

export const TRANSACTION_STATUS: Record<string, Label> = {
  Matched: { label: "Khớp đơn", tone: "green" },
  Unmatched: { label: "Không tìm thấy đơn", tone: "rose" },
  Underpaid: { label: "Chuyển thiếu", tone: "rose" },
  Overpaid: { label: "Chuyển thừa", tone: "rose" },
  Invalid: { label: "Không hợp lệ", tone: "rose" },
  Late: { label: "Chuyển trễ", tone: "rose" },
  Ambiguous: { label: "Chưa rõ đơn", tone: "rose" },
};

export const DISCOUNT_SOURCE: Record<string, string> = {
  None: "Không giảm giá",
  Coupon: "Mã giảm giá",
  Promotion: "Khuyến mãi",
};

export const labelOf = (labels: Record<string, Label>, value: string): Label =>
  labels[value] ?? { label: value, tone: "neutral" };

export const LIST_PERIODS = [
  { value: "", label: "Tất cả" },
  { value: "1", label: "Hôm nay" },
  { value: "7", label: "7 ngày" },
  { value: "30", label: "30 ngày" },
  { value: "90", label: "90 ngày" },
];

/** Start of the viewer's day `days - 1` days ago as an instant; stable for the whole day. */
export function listFrom(days: string): string | undefined {
  if (!days || !LIST_PERIODS.some((period) => period.value === days)) return undefined;
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - Number(days) + 1);
  return date.toISOString();
}
