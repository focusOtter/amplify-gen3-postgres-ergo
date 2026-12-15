"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSessionStore } from "@aws-amplifygen3/auth-js/react";
import { backend } from "@/lib/backend";

type Observation = {
  id: number;
  otter_name: string;
  river: string;
  behavior: string;
  notes: string;
  observed_at: string;
};

type ErgoBrief = {
  id: number;
  title: string;
  prompt: string;
  response: string;
  model_id: string;
  created_at: string;
};

const BEHAVIORS = ["foraging", "rafting", "playing", "denning", "traveling"];

export default function RiverOpsApp() {
  const session = useSessionStore(backend.auth.$store, backend.auth.refetch);
  const email = session.data?.user?.email ?? null;
  const refresh = () => {
    void session.refetch();
  };

  if (session.isPending) return <p className="text-center text-zinc-500">Loading…</p>;
  return email ? (
    <Workspace email={email} onSignOut={refresh} />
  ) : (
    <div className="flex justify-center">
      <AuthForm onSignedIn={refresh} />
    </div>
  );
}

function AuthForm({ onSignedIn }: { onSignedIn: () => void }) {
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(formData: FormData) {
    setError(null);
    setPending(true);
    const email = String(formData.get("email"));
    const password = String(formData.get("password"));
    const { error } =
      mode === "signUp"
        ? await backend.auth.signUp.email({
            email,
            password,
            name: String(formData.get("name") || email),
          })
        : await backend.auth.signIn.email({ email, password });
    setPending(false);
    if (error) setError(error.message);
    else onSignedIn();
  }

  return (
    <form action={submit} className="card flex w-full max-w-sm flex-col gap-3">
      <h2 className="text-xl font-semibold">
        {mode === "signIn" ? "Sign in" : "Create an account"}
      </h2>
      <p className="text-sm text-zinc-500">
        Uses Amplify Gen 3 built-in Better Auth.
      </p>
      {mode === "signUp" && (
        <input name="name" placeholder="Your name" className="input" />
      )}
      <input name="email" type="email" required placeholder="Email" className="input" />
      <input
        name="password"
        type="password"
        required
        minLength={8}
        placeholder="Password"
        className="input"
      />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <button type="submit" className="btn" disabled={pending}>
        {pending ? "Working…" : mode === "signIn" ? "Sign in" : "Sign up"}
      </button>
      <button
        type="button"
        className="text-sm text-teal-700 underline"
        onClick={() => setMode(mode === "signIn" ? "signUp" : "signIn")}
      >
        {mode === "signIn" ? "New here? Create an account" : "Have an account? Sign in"}
      </button>
    </form>
  );
}

function Workspace({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const [observations, setObservations] = useState<Observation[]>([]);
  const [briefs, setBriefs] = useState<ErgoBrief[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ergoError, setErgoError] = useState<string | null>(null);
  const [latestBrief, setLatestBrief] = useState<ErgoBrief | null>(null);
  const [askingErgo, setAskingErgo] = useState(false);
  const observationFormRef = useRef<HTMLFormElement>(null);

  const load = useCallback(() => {
    Promise.all([
      backend
        .from("otter_observations")
        .select("id, otter_name, river, behavior, notes, observed_at")
        .order("observed_at", { ascending: false }),
      backend
        .from("ergo_briefs")
        .select("id, title, prompt, response, model_id, created_at")
        .order("created_at", { ascending: false }),
    ]).then(([observationResult, briefResult]) => {
      if (observationResult.error) setError(observationResult.error.message);
      else setObservations(observationResult.data ?? []);
      if (briefResult.error) setError(briefResult.error.message);
      else setBriefs(briefResult.data ?? []);
    });
  }, []);

  useEffect(load, [load]);

  async function addObservation(formData: FormData) {
    setError(null);
    const { error } = await backend.from("otter_observations").insert({
      otter_name: String(formData.get("otter_name")),
      river: String(formData.get("river")),
      behavior: String(formData.get("behavior")),
      notes: String(formData.get("notes") || ""),
      observed_at: new Date(String(formData.get("observed_at"))).toISOString(),
    });
    if (error) setError(error.message);
    else {
      observationFormRef.current?.reset();
      load();
    }
  }

  async function deleteObservation(id: number) {
    const { error } = await backend.from("otter_observations").delete().eq("id", id);
    if (error) setError(error.message);
    else load();
  }

  async function askErgo(formData: FormData) {
    setErgoError(null);
    setAskingErgo(true);
    const prompt = String(formData.get("prompt"));
    try {
      const response = await fetch("/api/ergo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, observations }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Ergo request failed");

      const promptCharacters = Array.from(prompt);
      const title =
        promptCharacters.length > 70 ? `${promptCharacters.slice(0, 70).join("")}…` : prompt;
      const { data, error } = await backend
        .from("ergo_briefs")
        .insert({
          title,
          prompt,
          response: payload.text,
          model_id: payload.modelId,
        })
        .select("id, title, prompt, response, model_id, created_at")
        .single();
      if (error) throw new Error(error.message);
      setLatestBrief(data);
      load();
    } catch (err) {
      setErgoError(err instanceof Error ? err.message : "Ergo request failed");
    } finally {
      setAskingErgo(false);
    }
  }

  async function signOut() {
    await backend.auth.signOut();
    onSignOut();
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="card flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p>
            Signed in as <strong>{email}</strong>
          </p>
          <p className="text-sm text-zinc-500">
            Observations and Ergo briefs are owner-scoped with Postgres row-level security.
          </p>
        </div>
        <button onClick={signOut} className="text-sm font-medium text-teal-700 underline">
          Sign out
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="flex flex-col gap-5">
          <form
            ref={observationFormRef}
            onSubmit={(event) => {
              event.preventDefault();
              void addObservation(new FormData(event.currentTarget));
            }}
            className="card flex flex-col gap-3"
          >
            <div>
              <h2 className="text-lg font-semibold">Log an otter observation</h2>
              <p className="text-sm text-zinc-500">Managed Postgres write path</p>
            </div>
            <input name="otter_name" required placeholder="Otter name" className="input" />
            <input name="river" required placeholder="River or watershed" className="input" />
            <select name="behavior" className="input">
              {BEHAVIORS.map((behavior) => (
                <option key={behavior}>{behavior}</option>
              ))}
            </select>
            <input name="observed_at" type="datetime-local" required className="input" />
            <textarea
              name="notes"
              placeholder="Field notes: group size, prey, water conditions, den signs…"
              className="input min-h-24"
            />
            <button type="submit" className="btn">
              Save to Postgres
            </button>
          </form>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <section className="card">
            <h2 className="mb-3 text-lg font-semibold">Your observations</h2>
            {observations.length === 0 ? (
              <p className="text-sm text-zinc-500">No observations yet.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {observations.map((observation) => (
                  <li key={observation.id} className="rounded-xl border border-teal-950/10 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold">
                          {observation.otter_name} · {observation.river}
                        </p>
                        <p className="text-sm text-zinc-500">
                          {observation.behavior} · {new Date(observation.observed_at).toLocaleString()}
                        </p>
                      </div>
                      <button
                        onClick={() => deleteObservation(observation.id)}
                        className="text-sm text-red-600 underline"
                      >
                        Delete
                      </button>
                    </div>
                    {observation.notes && <p className="mt-2 text-sm">{observation.notes}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>

        <section className="flex flex-col gap-5">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void askErgo(new FormData(event.currentTarget));
            }}
            className="card flex flex-col gap-3"
          >
            <div>
              <h2 className="text-lg font-semibold">Ask Amazon Ergo</h2>
              <p className="text-sm text-zinc-500">
                Sends your saved observations to Bedrock through `us.amazon.ergo-1.0`.
              </p>
            </div>
            <textarea
              name="prompt"
              required
              className="input min-h-32"
              defaultValue="Create a conservation operations brief from these observations. Call out patterns, risks, and the next three agentic workflows we should automate."
            />
            <button type="submit" className="btn" disabled={askingErgo || observations.length === 0}>
              {askingErgo ? "Ergo is reasoning…" : "Generate brief with Ergo"}
            </button>
            {observations.length === 0 && (
              <p className="text-sm text-zinc-500">Add at least one observation first.</p>
            )}
          </form>

          {ergoError && <p className="text-sm text-red-600">{ergoError}</p>}

          {latestBrief && (
            <article className="card border-teal-600/40">
              <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">
                Latest Ergo brief · {latestBrief.model_id}
              </p>
              <h3 className="mt-1 text-lg font-semibold">{latestBrief.title}</h3>
              <pre className="mt-3 whitespace-pre-wrap font-sans text-sm leading-6">
                {latestBrief.response}
              </pre>
            </article>
          )}

          <section className="card">
            <h2 className="mb-3 text-lg font-semibold">Saved Ergo briefs</h2>
            {briefs.length === 0 ? (
              <p className="text-sm text-zinc-500">Generated briefs will be saved here in Postgres.</p>
            ) : (
              <ul className="flex flex-col gap-3">
                {briefs.map((brief) => (
                  <li key={brief.id} className="rounded-xl border border-teal-950/10 p-3">
                    <p className="font-semibold">{brief.title}</p>
                    <p className="text-sm text-zinc-500">
                      {brief.model_id} · {new Date(brief.created_at).toLocaleString()}
                    </p>
                    <details className="mt-2">
                      <summary className="cursor-pointer text-sm font-medium text-teal-700">
                        Read brief
                      </summary>
                      <pre className="mt-2 whitespace-pre-wrap font-sans text-sm leading-6">
                        {brief.response}
                      </pre>
                    </details>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>
      </div>
    </div>
  );
}
