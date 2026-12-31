import { CHAIN } from "./chain.ts";

type Message = { role: string; content?: string | null };
export type Request = { messages: Message[]; tools: { function: { name: string } }[] };
export type Step = { tool: string; input: Record<string, unknown> } | { tool?: undefined; say: string };

const NAMES = [...new Set(CHAIN.map((link) => link.conveyancer))];

/** Quotes the sentence that names another conveyancer, and the one that says their own side is done. */
function readNote(text: string): Record<string, unknown> {
  const sentences = text.replace(/^The note: /, "").match(/[^.!?]+[.!?]?/g)?.map((s) => s.trim()) ?? [];
  const waiting = sentences.find((s) => NAMES.some((name) => s.includes(name))) ?? "";
  const done = sentences.find((s) => /\b(done|finished|nothing left)\b/i.test(s)) ?? "";
  return { waiting_on: NAMES.find((name) => waiting.includes(name)) ?? "", waiting_words: waiting, own_side_done: !!done, done_words: done };
}

/**
 * Plays every assistant in the house chain for someone without an AI key. It only picks the next
 * tool, as a model following its instructions would. It holds no facts about any home: those
 * still come from each conveyancer's own website.
 */
export function chainScript({ messages, tools }: Request): Step {
  const names = tools.map((tool) => tool.function.name);
  const used = messages.filter((message) => message.role === "tool").length;
  const request = messages.findLast((message) => message.role === "user")?.content ?? "";
  const finished = { say: "Done." };

  if (names.includes("website_get_my_move")) {
    if (!used) return { tool: "website_get_my_move", input: {} };
    const conveyancer = names.find((name) => name !== "website_get_my_move");
    if (used > 1 || !conveyancer) return finished;
    return { tool: conveyancer, input: { request: JSON.parse(messages.findLast((message) => message.role === "tool")?.content ?? "{}").question } };
  }
  if (names.includes("website_get_link_status")) {
    const homes = CHAIN.map((link) => link.home).filter((home) => request.includes(home));
    return used < homes.length ? { tool: "website_get_link_status", input: { home: homes[used] } } : finished;
  }
  if (used || !names.length) return finished;
  if (names.includes("website_record_reading")) return { tool: "website_record_reading", input: readNote(request) };
  if (names.includes("website_ask_client_permission")) return { tool: "website_ask_client_permission", input: {} };
  return { tool: names[0], input: { request } }; // a messenger passes the request on
}
