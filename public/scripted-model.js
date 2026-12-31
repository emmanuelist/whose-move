// Plays the AI model with a short script, so an agentic website can be tried or tested without a key.
// One file, no dependencies, Apache 2.0. It speaks the streaming "chat completions" format that the
// Open Agentic Web runtime uses. The runtime, the websites and their tools all run as they normally do.
//
// Your script gets each request and returns the next step: a tool call, or some words.
//
//   import { playModel, SCRIPTED_MODEL } from "./scripted-model.js";
//   playModel(({ messages, tools }) =>
//     messages.at(-1).role === "tool" ? { say: "Done." } : { tool: "website_get_status", input: { id: "42" } });
//   new Engine({ ..., byokKey: "script", routerOverride: SCRIPTED_MODEL, modelOverride: "script" });
//
// Tell people when a script is playing the AI. In a browser test, send `answerAs(script, body)` from
// your own route handler instead; tests/whole-chain.mjs does that.

/** Use this as the provider's address. The name can never exist, so nothing sent to it leaves the browser. */
export const SCRIPTED_MODEL = "https://scripted-model.invalid/v1";

/** The streamed reply a provider would send for the script's next step. `body` is the request, parsed. */
export function answerAs(script, body) {
  const step = script({ messages: body.messages ?? [], tools: body.tools ?? [] });
  const chunk = (delta, finish_reason) =>
    `data: ${JSON.stringify({ id: "script", object: "chat.completion.chunk", created: 0, model: "script", choices: [{ index: 0, delta, finish_reason }] })}\n\n`;
  if (!step.tool) return `${chunk({ role: "assistant", content: step.say }, null)}${chunk({}, "stop")}data: [DONE]\n\n`;
  const call = { index: 0, id: `call_${body.messages?.length ?? 0}`, type: "function", function: { name: step.tool, arguments: JSON.stringify(step.input ?? {}) } };
  return `${chunk({ role: "assistant", content: "", tool_calls: [call] }, null)}${chunk({}, "tool_calls")}data: [DONE]\n\n`;
}

/** Answers requests to SCRIPTED_MODEL's address with the script. Every other request goes through `send` untouched. */
export const withScript = (send, script) => async (input, init) => {
  const url = input instanceof Request ? input.url : String(input);
  if (!url.startsWith(`${new URL(SCRIPTED_MODEL).origin}/`)) return send(input, init);
  if (!url.endsWith("/chat/completions")) return new Response("Not found", { status: 404 }); // the runtime also looks for a manifest here
  init?.signal?.throwIfAborted();
  const body = JSON.parse(init?.body ?? (await input.text()));
  return new Response(answerAs(script, body), { headers: { "content-type": "text/event-stream" } });
};

let playing = false;
/** Starts answering for this page. Calling it again changes nothing. */
export function playModel(script) {
  if (playing) return;
  playing = true;
  window.fetch = withScript(window.fetch.bind(window), script);
}
