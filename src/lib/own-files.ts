type Send = typeof fetch;

/** This site's own assistant files. Conveyancers' files are never among them. */
const OURS = /^\/(ask|reader)\/[\w/.-]+\.json$/;

/** Asks for each of this site's own assistant files once, however many steps use it. */
export function onceEach(send: Send, origin: string): Send {
  const kept = new Map<string, Promise<Response>>();
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input), origin);
    const get = (init?.method ?? (input instanceof Request ? input.method : "GET")) === "GET";
    if (!get || url.origin !== origin || !OURS.test(url.pathname)) return send(input, init);
    const reply = kept.get(url.pathname) ?? send(input, init);
    kept.set(url.pathname, reply);
    try {
      const whole = await reply;
      if (!whole.ok) kept.delete(url.pathname);
      return whole.clone();
    } catch (error) {
      kept.delete(url.pathname); // a failed try isn't kept
      throw error;
    }
  };
}

/** The three files behind each step, worked out from this site's own list of assistants. */
export const filesFor = (networks: { hocon: string }[]) =>
  networks
    .map(({ hocon }) => hocon.replace("./", "/"))
    .filter((path) => OURS.test(path))
    .flatMap((path) => {
      const folder = path.slice(0, path.lastIndexOf("/"));
      return [`${folder}/agent-manifest.json`, path, `${folder}/links.json`];
    });
