import { z } from "zod";

import { httpClient } from "@/services/http";
import { parseResponse } from "./schemas";

const base = "/payment/api/v1/admin";

const order = z.object({
  id: z.string(),
  orderCode: z.string(),
  paymentReference: z.string(),
  userId: z.string(),
  courseId: z.string(),
  courseTitle: z.string().nullish(),
  originalAmount: z.number(),
  discountAmount: z.number(),
  finalAmount: z.number(),
  currency: z.string(),
  couponCode: z.string().nullish(),
  discountSource: z.string(),
  promotionName: z.string().nullish(),
  status: z.string(),
  fulfillment: z.string(),
  createdAt: z.string(),
  expiresAt: z.string(),
  paidAt: z.string().nullish(),
});

const transaction = z.object({
  id: z.string(),
  sePayId: z.number(),
  orderId: z.string().nullish(),
  orderCode: z.string().nullish(),
  paymentReference: z.string().nullish(),
  bankReferenceCode: z.string().nullish(),
  transferMemo: z.string().nullish(),
  /** Masked by the API: only the last characters are readable. */
  accountNumber: z.string(),
  amount: z.number(),
  transactionAt: z.string(),
  receivedAt: z.string(),
  status: z.string(),
});

const count = z.number().int().nonnegative();
const page = <T extends z.ZodTypeAny, S extends z.ZodTypeAny>(item: T, summary: S) =>
  z.object({
    page: z.number().int(),
    pageSize: z.number().int(),
    totalCount: count,
    items: z.array(item),
    /** Counts over the same search and dates, whatever the selected status. */
    summary,
  });

const orderPage = page(
  order,
  z.object({
    total: count,
    pending: count,
    paid: count,
    expired: count,
    cancelled: count,
    needsReview: count,
    revenue: z.number(),
  }),
);
const transactionPage = page(
  transaction,
  z.object({ total: count, matched: count, needsReview: count, amount: z.number() }),
);
const orderDetail = z.object({ order, transactions: z.array(transaction) });

export type AdminOrder = z.output<typeof order>;
export type AdminTransaction = z.output<typeof transaction>;

interface ListFilters {
  page: number;
  pageSize: number;
  search?: string;
  status?: string;
  /** UTC instants: `from` included, `to` excluded. */
  from?: string;
  to?: string;
}
export interface OrderFilters extends ListFilters {
  fulfillment?: string;
  courseId?: string;
}
export interface TransactionFilters extends ListFilters {
  needsReview?: boolean;
}

export const ordersApi = {
  list: async (params: OrderFilters, signal?: AbortSignal) =>
    parseResponse(
      orderPage,
      (await httpClient.get(`${base}/orders`, { params, signal })).data,
      "payment admin/orders",
    ),
  detail: async (id: string, signal?: AbortSignal) =>
    parseResponse(
      orderDetail,
      (await httpClient.get(`${base}/orders/${id}`, { signal })).data,
      "payment admin/orders/{id}",
    ),
  transactions: async (params: TransactionFilters, signal?: AbortSignal) =>
    parseResponse(
      transactionPage,
      (await httpClient.get(`${base}/transactions`, { params, signal })).data,
      "payment admin/transactions",
    ),
};
