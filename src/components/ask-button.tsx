"use client";

/** Puts a question to the assistant on this page. */
export function AskButton({ question, children }: { question: string; children: React.ReactNode }) {
  return (
    <button type="button" className="ask" onClick={() => dispatchEvent(new CustomEvent("ask", { detail: question }))}>
      {children}
    </button>
  );
}
