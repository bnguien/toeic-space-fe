import { useEffect } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";

import { examBankApi, type BankFilters } from "../api/exam-bank.api";

/** Query keys of the content APIs; one place so overview, lists and drawers share cache. */
export const bankKeys = {
  all: ["exam-bank"] as const,
  overview: () => [...bankKeys.all, "overview"] as const,
  exams: (filters: BankFilters) => [...bankKeys.all, "exams", filters] as const,
  exam: (id: string) => [...bankKeys.all, "exam", id] as const,
  questions: (filters: BankFilters) => [...bankKeys.all, "questions", filters] as const,
  question: (id: string) => [...bankKeys.all, "question", id] as const,
  passages: (filters: BankFilters) => [...bankKeys.all, "passages", filters] as const,
  passage: (id: string) => [...bankKeys.all, "passage", id] as const,
};

export const useExamCategories = () =>
  useQuery({
    queryKey: [...bankKeys.all, "categories"],
    queryFn: ({ signal }) => examBankApi.categories(signal),
    retry: false,
  });

export const usePassages = (filters: BankFilters, enabled = true) =>
  useQuery({
    queryKey: bankKeys.passages(filters),
    enabled,
    queryFn: ({ signal }) => examBankApi.passages(filters, signal),
    retry: false,
  });

export const usePassageDetail = (id?: string | null) =>
  useQuery({
    queryKey: bankKeys.passage(id ?? ""),
    queryFn: ({ signal }) => examBankApi.passage(id!, signal),
    enabled: Boolean(id),
    retry: false,
  });

export const useQuestionDetail = (id: string) =>
  useQuery({
    queryKey: bankKeys.question(id),
    queryFn: ({ signal }) => examBankApi.question(id, signal),
    enabled: Boolean(id),
    retry: false,
  });

export function useBankMutation<T, V>(
  mutationFn: (input: V) => Promise<T>,
  detailKey?: readonly string[],
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn,
    retry: false,
    onError: (error) => {
      if (isAxiosError(error) && error.response?.data?.code === "concurrency_conflict") {
        // The modal keeps its initial snapshot. Reopening it must use the latest detail.
        void client.invalidateQueries({ queryKey: bankKeys.all });
      }
    },
    onSuccess: async (result) => {
      // A question can also belong to a practice set. Leave attempts and learner answers alone.
      const scopes = [
        bankKeys.all,
        ["admin", "audit-logs", "assessment"],
        ["admin", "audit-detail", "assessment"],
        ["teacher", "bank"],
        ["practice-exam", "tests"],
        ["practice-sets"],
      ];
      await Promise.all(scopes.map((queryKey) => client.cancelQueries({ queryKey })));
      // DELETE returns 204. Evict the open detail before refetching the surrounding lists.
      if (detailKey && result === undefined)
        client.removeQueries({ queryKey: detailKey, exact: true });
      for (const queryKey of scopes) void client.invalidateQueries({ queryKey });
    },
  });
}

export const useBankOverview = () =>
  useQuery({
    queryKey: bankKeys.overview(),
    queryFn: ({ signal }) => examBankApi.overview(signal),
    staleTime: 60 * 1000,
    retry: false,
  });

export const useExams = (filters: BankFilters, enabled = true) =>
  useQuery({
    queryKey: bankKeys.exams(filters),
    enabled,
    queryFn: ({ signal }) => examBankApi.exams(filters, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });

export const useExamDetail = (id: string | null | undefined) =>
  useQuery({
    queryKey: bankKeys.exam(id ?? ""),
    queryFn: ({ signal }) => examBankApi.exam(id!, signal),
    enabled: Boolean(id),
    retry: false,
  });

export const useQuestions = (filters: BankFilters) =>
  useQuery({
    queryKey: bankKeys.questions(filters),
    queryFn: ({ signal }) => examBankApi.questions(filters, signal),
    placeholderData: keepPreviousData,
    retry: false,
  });

// A delete, move or status change can remove the last result on a filtered page.
export function useBankPage(
  page: number,
  pages: number | undefined,
  set: (key: string, value: string) => void,
) {
  useEffect(() => {
    if (pages !== undefined && page > Math.max(1, pages)) set("page", String(Math.max(1, pages)));
  }, [page, pages, set]);
}
