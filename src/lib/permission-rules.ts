/** Where one client's permission stands. */
export type Permission = {
  state: "needed" | "asked" | "granted" | "refused";
  /** The website that asked, so the client can see who it was. */
  asked_by?: string;
  contract_returned?: boolean;
};
export type Step = "ask" | "share" | "keep" | "return contract";

export const WITHOUT_ASKING: Permission = { state: "needed" };

/**
 * The only ways permission can change. Asking counts once: a second request, or one made after
 * a refusal, changes nothing. Everything else is the client's own choice.
 */
export function step(now: Permission, action: Step, asked_by?: string): Permission {
  switch (action) {
    case "ask":
      return now.state === "needed" ? { ...now, state: "asked", asked_by } : now;
    case "share":
      return now.state === "needed" ? now : { ...now, state: "granted" };
    case "keep":
      return now.state === "needed" ? now : { ...now, state: "refused" };
    case "return contract":
      return now.state === "granted" ? { ...now, contract_returned: true } : now;
  }
}

export const isStep = (value: unknown): value is Step =>
  value === "ask" || value === "share" || value === "keep" || value === "return contract";
