import { httpClient } from "@/services/http";
import type {
  ContentStatus,
  ExamInput,
  PassageInput,
  QuestionInput,
} from "../types/exam-bank.types";
import {
  bankOverviewSchema,
  examCategoriesSchema,
  examDetailSchema,
  examSchema,
  InvalidResponseError,
  pageSchema,
  parseResponse,
  passageItemSchema,
  passageSchema,
  questionDetailSchema,
  questionSchema,
} from "./schemas";

export type BankFilters = Record<string, string | number | undefined>;
const base = "/assessment/api/v1";

const examPage = pageSchema(examSchema);
const questionPage = pageSchema(questionSchema);
const passagePage = pageSchema(passageItemSchema);

async function remove(path: string) {
  const response = await httpClient.delete(`${base}/${path}`);
  if (response.status !== 204) throw new InvalidResponseError(path, []);
}

/** Content endpoints require an Admin or Teacher session (ContentManager policy). */
export const examBankApi = {
  categories: async (signal?: AbortSignal) =>
    parseResponse(
      examCategoriesSchema,
      (await httpClient.get(`${base}/tests/categories`, { signal })).data,
      "tests/categories",
    ),
  passages: async (params: BankFilters, signal?: AbortSignal) =>
    parseResponse(
      passagePage,
      (await httpClient.get(`${base}/passages`, { params, signal })).data,
      "passages",
    ),
  overview: async (signal?: AbortSignal) =>
    parseResponse(
      bankOverviewSchema,
      (await httpClient.get(`${base}/bank/overview`, { signal })).data,
      "bank/overview",
    ),
  exams: async (params: BankFilters, signal?: AbortSignal) =>
    parseResponse(
      examPage,
      (await httpClient.get(`${base}/tests`, { params, signal })).data,
      "tests",
    ),
  questions: async (params: BankFilters, signal?: AbortSignal) =>
    parseResponse(
      questionPage,
      (await httpClient.get(`${base}/questions`, { params, signal })).data,
      "questions",
    ),
  question: async (id: string, signal?: AbortSignal) =>
    parseResponse(
      questionDetailSchema,
      (await httpClient.get(`${base}/questions/${id}`, { signal })).data,
      "questions/{id}",
    ),
  passage: async (id: string, signal?: AbortSignal) =>
    parseResponse(
      passageSchema,
      (await httpClient.get(`${base}/passages/${id}`, { signal })).data,
      "passages/{id}",
    ),
  exam: async (id: string, signal?: AbortSignal) =>
    parseResponse(
      examDetailSchema,
      (await httpClient.get(`${base}/tests/${id}`, { signal })).data,
      "tests/{id}",
    ),
  createExam: async (input: ExamInput) =>
    parseResponse(examDetailSchema, (await httpClient.post(`${base}/tests`, input)).data, "tests"),
  updateExam: async (id: string, input: ExamInput) =>
    parseResponse(
      examDetailSchema,
      (await httpClient.put(`${base}/tests/${id}`, input)).data,
      "tests/{id}",
    ),
  setExamStatus: async (id: string, status: ContentStatus) =>
    parseResponse(
      examDetailSchema,
      (await httpClient.patch(`${base}/tests/${id}/status`, { status })).data,
      "tests/{id}/status",
    ),
  deleteExam: (id: string) => remove(`tests/${id}`),
  createPassage: async (input: PassageInput) =>
    parseResponse(
      passageItemSchema,
      (await httpClient.post(`${base}/passages`, input)).data,
      "passages",
    ),
  updatePassage: async (id: string, input: PassageInput) =>
    parseResponse(
      passageItemSchema,
      (await httpClient.put(`${base}/passages/${id}`, input)).data,
      "passages/{id}",
    ),
  deletePassage: (id: string) => remove(`passages/${id}`),
  createQuestion: async (input: QuestionInput) =>
    parseResponse(
      questionDetailSchema,
      (await httpClient.post(`${base}/questions`, input)).data,
      "questions",
    ),
  updateQuestion: async (id: string, input: QuestionInput, expectedVersion: number) =>
    parseResponse(
      questionDetailSchema,
      (await httpClient.put(`${base}/questions/${id}`, { ...input, expectedVersion })).data,
      "questions/{id}",
    ),
  setQuestionStatus: async (id: string, status: ContentStatus) =>
    parseResponse(
      questionSchema,
      (await httpClient.patch(`${base}/questions/${id}/status`, { status })).data,
      "questions/{id}/status",
    ),
  deleteQuestion: (id: string) => remove(`questions/${id}`),
};
