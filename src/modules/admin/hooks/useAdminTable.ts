import { useCallback, useEffect } from "react";
import { useCurrentUser } from "@/modules/auth";
import { useListParams } from "../components/ui";

export function useAdminTable() {
  const viewer = useCurrentUser();
  const list = useListParams();
  const { set } = list;
  const page = Math.min(1_000_000, Math.floor(list.page));
  const pageSize = 20;
  const search = list.get("search").trim().slice(0, 100);
  const onSearch = useCallback(
    (value: string) => {
      const next = value.trim().slice(0, 100);
      if (next !== search) set("search", next);
    },
    [search, set],
  );
  const onChange = useCallback((value: number) => set("page", String(value)), [set]);
  return {
    ...list,
    viewerId: viewer?.id,
    enabled: viewer?.role === "Admin",
    filters: { page, pageSize, search: search || undefined },
    toolbar: { search, onSearch },
    pagination: (total = 0) => ({
      page,
      pageSize,
      total,
      pages: Math.ceil(total / pageSize),
      onChange,
    }),
  };
}

// Return to the last existing page after a review or reassignment removed its only row.
export function useLastPage(
  { page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void },
  loaded: boolean,
) {
  useEffect(() => {
    if (loaded && page > Math.max(1, pages)) onChange(Math.max(1, pages));
  }, [loaded, page, pages, onChange]);
}
