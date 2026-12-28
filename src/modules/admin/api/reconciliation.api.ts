import { z } from "zod";

import { httpClient } from "@/services/http";
import { parseResponse } from "./schemas";

const base = "/payment/api/v1/admin/payment-reconciliation";

/** The API writes enums by name; the numeric form of the C# enum is accepted as well. */
const enumName = (names: Record<number, string>) =>
  z.union([z.string(), z.number()]).transform((value) => names[Number(value)] ?? String(value));

const transactionStatus = enumName({
  1: "Matched",
  2: "Unmatched",
  3: "Underpaid",
  4: "Overpaid",
  5: "Invalid",
  6: "Late",
  7: "Ambiguous",
});
const fulfillmentStatus = enumName({
  0: "NotStarted",
  1: "Pending",
  2: "Completed",
  3: "NeedsReview",
});

const page = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ total: z.number().int().nonnegative(), items: z.array(item) });

// The response also carries the receiving account number; it is dropped here on purpose.
const transaction = z.object({
  id: z.string(),
  sePayId: z.number(),
  orderId: z.string().nullish(),
  paymentReference: z.string().nullish(),
  bankReferenceCode: z.string().nullish(),
  transferMemo: z.string().nullish(),
  amount: z.number(),
  transactionAt: z.string(),
  receivedAt: z.string(),
  status: transactionStatus,
});
const order = z.object({
  id: z.string(),
  orderCode: z.string(),
  paymentReference: z.string(),
  finalAmount: z.number(),
  paidAt: z.string().nullish(),
  fulfillment: fulfillmentStatus,
  attemptCount: z.number().int(),
});

export type UnmatchedTransaction = z.output<typeof transaction>;
export type UngrantedOrder = z.output<typeof order>;

/** pageSize: 1 to 100. */
type Paging = { page: number; pageSize: number };

export const reconciliationApi = {
  /** Bank transactions that did not match an order, newest first. */
  async transactions(params: Paging, signal?: AbortSignal) {
    const url = `${base}/transactions`;
    const { data } = await httpClient.get(url, { params, signal });
    return parseResponse(page(transaction), data, url);
  },
  /** Paid orders whose course could not be granted automatically, oldest first. */
  async orders(params: Paging, signal?: AbortSignal) {
    const url = `${base}/orders`;
    const { data } = await httpClient.get(url, { params, signal });
    return parseResponse(page(order), data, url);
  },
};
