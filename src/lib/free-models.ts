const CHAT = "https://openrouter.ai/api/v1/chat/completions";

/** Free models that call tools well. The first one that isn't busy answers. */
const BACKUPS = ["nvidia/nemotron-3.5-lightning:free", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free"];

/** Sent on the window with `true` when a free model's limit makes us wait, and `false` when we carry on. */
export const WAITING = "free-model-waiting";

/** The runtime's error keeps the provider's own reply in `body`. */
export const isDayUsedUp = (error: unknown) => String((error as { body?: string } | null)?.body).includes("free-models-per-day");

type Send = typeof fetch;
type Options = { onWait?: (waiting: boolean) => void; pause?: (ms: number, signal?: AbortSignal | null) => Promise<void> };

const sleep = (ms: number, signal?: AbortSignal | null) =>
  new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer);
      reject(signal!.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", stop);
      resolve();
    }, ms);
    if (signal?.aborted) stop();
    else signal?.addEventListener("abort", stop, { once: true });
  });

/** Reads only as far as the name of the model that is answering. */
async function whoAnswered(reply: Response) {
  const reader = reply.body?.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  for (let part = await reader?.read(); part && !part.done; part = await reader?.read()) {
    text += part.value;
    const model = text.match(/"model":\s*"([^"]+)"/)?.[1];
    if (model) {
      reader?.cancel().catch(() => {});
      return model;
    }
  }
}

/**
 * Free models on OpenRouter are shared by everyone and are often busy. A request for one also
 * names other free models to try, and skips the long thinking these short jobs don't need.
 * A busy model still uses up the visitor's 20 requests a minute, so whichever answered last is
 * asked first, and a full minute is waited out. A used-up day is not: that is passed on.
 * Requests for a paid model, or to any other provider, are sent exactly as they were.
 */
export function withBackups(send: Send, { onWait, pause = sleep }: Options = {}): Send {
  let answered: string | undefined;
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url !== CHAT || typeof init?.body !== "string") return send(input, init);
    const body = JSON.parse(init.body);
    if (!String(body.model).endsWith(":free")) return send(input, init);

    for (let waits = 0; ; waits++) {
      const listed = [body.model, ...BACKUPS.filter((model) => model !== body.model)];
      const models = answered && listed.includes(answered) ? [answered, ...listed.filter((model) => model !== answered)] : listed;
      const reply = await send(input, { ...init, body: JSON.stringify({ ...body, model: models[0], models, reasoning: { enabled: false } }) });
      // Some models can't skip thinking and refuse the request, so send it as it was.
      if (reply.status === 400) return send(input, init);
      if (reply.ok) {
        whoAnswered(reply.clone()).then((model) => (answered = model ?? answered), () => {});
        return reply;
      }
      if (reply.status !== 429 || waits === 3 || !(await reply.clone().text()).includes("free-models-per-min")) return reply;
      onWait?.(true);
      try {
        await pause(20_000, init.signal);
      } finally {
        onWait?.(false);
      }
    }
  };
}

let ready = false;
export function enableFreeBackups() {
  if (ready) return;
  ready = true;
  const onWait = (waiting: boolean) => dispatchEvent(new CustomEvent(WAITING, { detail: waiting }));
  window.fetch = withBackups(window.fetch.bind(window), { onWait });
}
