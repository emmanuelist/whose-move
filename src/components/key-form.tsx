"use client";

import { useEffect, useRef, useState } from "react";
import { connectOpenRouter, type Provider, providers, saveSetup } from "@/lib/ask";

/** Takes the visitor's own AI key. `quiet` is for when the page's main button is above it. It is saved in this browser and never sent to our server. */
export function KeyForm({ quiet, onSaved, onBack }: { quiet: boolean; onSaved: () => void; onBack: () => void }) {
  const [list, setList] = useState<Provider[]>([]);
  const [chosen, setChosen] = useState("OpenRouter");
  const [note, setNote] = useState("");
  const keyField = useRef<HTMLInputElement>(null);
  const provider = list.find((p) => p.name === chosen);

  useEffect(() => {
    providers().then(setList, () => setNote("The list of AI providers couldn’t load. Refresh the page to try again."));
  }, []);

  const save = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "").trim();
    if (!text("key")) {
      setNote("Paste your key first.");
      keyField.current?.focus();
      return;
    }
    await saveSetup({
      key: text("key"),
      router: text("router") || provider?.router || "",
      model: text("model") || provider?.model || "",
      name: chosen,
    });
    onSaved();
  };

  return (
    <form className="body" onSubmit={save}>
      <label className="field">
        AI provider
        <select value={chosen} onChange={(e) => setChosen(e.target.value)}>
          {list.length === 0 && <option>OpenRouter</option>}
          {list.map((p) => (
            <option key={p.name} value={p.name}>
              {p.accessNote === "Free tier" ? `${p.name} (free tier)` : p.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        API key
        <input ref={keyField} name="key" type="password" autoComplete="off" data-agent-check="key" />
      </label>
      {provider && (
        <a href={provider.keyUrl} target="_blank" rel="noopener noreferrer">
          Get a key from {provider.name} (opens a new tab)
        </a>
      )}
      <details>
        <summary>Use a different model</summary>
        <label className="field">
          Model
          <input name="model" placeholder={provider?.model} autoComplete="off" />
        </label>
        <label className="field">
          Provider address
          <input name="router" type="url" placeholder={provider?.router} autoComplete="off" />
        </label>
      </details>
      <p className="warn" role="status">{note}</p>
      <div className="acts">
        <button type="submit" className={quiet ? "no" : "go"} data-agent-check="key-save">Save key</button>
        <button type="button" className="no" onClick={onBack}>Back</button>
      </div>
      <button type="button" className="link" onClick={() => connectOpenRouter(setNote)}>
        Or sign in to OpenRouter instead of pasting a key
      </button>
    </form>
  );
}
