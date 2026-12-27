import type { z } from "zod";

import type {
  assistantActionResultSchema,
  assistantReplySchema,
  assistantSpecialistSchema,
  assistantTaskSchema,
} from "../../api/schemas";

export type AssistantReply = z.output<typeof assistantReplySchema>;
export type AssistantTask = z.output<typeof assistantTaskSchema>;
export type AssistantSpecialist = z.output<typeof assistantSpecialistSchema>;
export type AssistantActionResult = z.output<typeof assistantActionResultSchema>;

/** An earlier turn of the chat, sent along so a follow-up question is understood. */
export interface AssistantTurn {
  role: "user" | "assistant";
  text: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  /** What the assistant reads. */
  text: string;
  /** What the person sees, when it differs (a picked choice carries an id in `text`). */
  shown?: string;
  at: number;
  /** pending: still working; clarify: the assistant asks back with options. */
  status: "pending" | "done" | "clarify" | "error";
  options?: string[];
  /** The specialist who took the question, when the assistant handed it on. */
  specialist?: AssistantSpecialist | null;
}

/** Where a prepared change stands. "ready": waiting for a decision (also the state without an entry). */
export interface ActionState {
  status: "ready" | "running" | "done" | "cancelled" | "expired" | "undoing" | "undone";
  result?: AssistantActionResult;
  /** Why the last attempt did not go through. */
  error?: string;
}

export type DepartmentKey =
  | "assessment"
  | "growth"
  | "classroom"
  | "content"
  | "marketing"
  | "analytics"
  | "commerce"
  | "actions";
