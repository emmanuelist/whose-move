type Send = typeof fetch;

/**
 * Before each message, the chat checks the chosen model against the provider's whole list,
 * which can be a megabyte. This asks for it once, and won't let a slow one hold up a message:
 * without a list the chat carries on, and the provider itself says if a model doesn't exist.
 */
export function quickModelList(send: Send, limit = 2000): Send {
  const lists = new Map<string, Promise<Response>>();
  return async (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.endsWith("/models") || (init?.method ?? "GET") !== "GET") return send(input, init);
    let list = lists.get(url);
    if (!list) {
      // Read to the end here, so the limit covers the download and not just its start.
      list = send(input, init).then(async (reply) => new Response(await reply.arrayBuffer(), { status: reply.status, headers: reply.headers }));
      lists.set(url, list);
      list.then((reply) => reply.ok || lists.delete(url), () => lists.delete(url));
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error("The model list is taking too long.")), limit);
    });
    try {
      return (await Promise.race([list, late])).clone();
    } finally {
      clearTimeout(timer);
    }
  };
}
