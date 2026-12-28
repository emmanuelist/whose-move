const CHAT = "https://openrouter.ai/api/v1/chat/completions";

/** Free models that call tools well. The first one that isn't busy answers. */
const BACKUPS = ["nvidia/nemotron-3.5-lightning:free", "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free"];

/** Sent on the window with `true` when a free plan's limit makes us wait, and `false` when we carry on. */
export const WAITING = "free-limit-waiting";

/** What to tell the visitor when a day's free allowance is gone. The runtime's error keeps the provider's reply in `body`. */
export function dayUsedUp(error: unknown) {
  const reply = String((error as { body?: string } | null)?.body);
  const next = "To carry on now, use another provider’s key.";
  if (reply.includes("free-models-per-day")) return `You’ve used up today’s free requests at OpenRouter. They start again at midnight UTC. ${next}`;
  if (reply.includes("per day")) return `You’ve reached your AI provider’s limit for the day. ${next}`;
}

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

/** How long to wait when a limit for this minute is reached. Nothing for a longer limit, or any other refusal. */
function waitFor(refusal: string) {
  if (refusal.includes("free-models-per-min")) return 20_000;
  const seconds = Number(refusal.match(/try again in ([\d.]+)s/)?.[1]);
  return seconds <= 60 && !refusal.includes("per day") ? seconds * 1000 + 500 : undefined;
}

/** Free plans allow only so many requests a minute, so a full minute is waited out. A used-up day is passed on. */
export function withWaiting(send: Send, { onWait, pause = sleep }: Options = {}): Send {
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    for (let waits = 0; ; waits++) {
      const reply = await send(input, init);
      if (reply.status !== 429 || waits === 3 || !url.endsWith("/chat/completions") || typeof init?.body !== "string") return reply;
      const ms = waitFor(await reply.clone().text());
      if (!ms) return reply;
      onWait?.(true);
      try {
        await pause(ms, init.signal);
      } finally {
        onWait?.(false);
      }
    }
  };
}

/**
 * Free models on OpenRouter are shared by everyone and are often busy. A request for one also
 * names other free models to try, and skips the long thinking these short jobs don't need.
 * A busy model still uses up the visitor's requests, so whichever answered last is asked first.
 * Requests for a paid model, or to any other provider, are sent exactly as they were.
 */
export function withBackups(send: Send): Send {
  let answered: string | undefined;
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (url !== CHAT || typeof init?.body !== "string") return send(input, init);
    const body = JSON.parse(init.body);
    if (!String(body.model).endsWith(":free")) return send(input, init);

    const listed = [body.model, ...BACKUPS.filter((model) => model !== body.model)];
    const models = answered && listed.includes(answered) ? [answered, ...listed.filter((model) => model !== answered)] : listed;
    const reply = await send(input, { ...init, body: JSON.stringify({ ...body, model: models[0], models, reasoning: { enabled: false } }) });
    // Some models can't skip thinking and refuse the request, so send it as it was.
    if (reply.status === 400) return send(input, init);
    if (reply.ok) whoAnswered(reply.clone()).then((model) => (answered = model ?? answered), () => {});
    return reply;
  };
}

let ready = false;
/** Lets this page make the most of a free plan. */
export function handleFreeLimits() {
  if (ready) return;
  ready = true;
  const onWait = (waiting: boolean) => dispatchEvent(new CustomEvent(WAITING, { detail: waiting }));
  window.fetch = withBackups(withWaiting(window.fetch.bind(window), { onWait }));
}
