import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useCurrentUser } from "@/modules/auth";
import { ordersApi, type OrderFilters, type TransactionFilters } from "../api/orders.api";

const key = ["admin", "payment"] as const;

function useAdminId() {
  const user = useCurrentUser();
  return user?.role === "Admin" ? user.id : undefined;
}

export function useAdminOrders(filters: OrderFilters) {
  const adminId = useAdminId();
  return useQuery({
    queryKey: [...key, "orders", adminId, filters],
    queryFn: ({ signal }) => ordersApi.list(filters, signal),
    enabled: Boolean(adminId),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export function useAdminOrder(id: string | null) {
  const adminId = useAdminId();
  return useQuery({
    queryKey: [...key, "order", adminId, id],
    queryFn: ({ signal }) => ordersApi.detail(id ?? "", signal),
    enabled: Boolean(adminId && id),
    retry: false,
  });
}

export function useAdminTransactions(filters: TransactionFilters) {
  const adminId = useAdminId();
  return useQuery({
    queryKey: [...key, "transactions", adminId, filters],
    queryFn: ({ signal }) => ordersApi.transactions(filters, signal),
    enabled: Boolean(adminId),
    placeholderData: keepPreviousData,
    retry: false,
  });
}
