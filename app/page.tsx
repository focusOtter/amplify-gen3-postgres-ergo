import RiverOpsApp from "./river-ops-app";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-6 py-10">
      <header className="flex flex-col gap-3 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.3em] text-teal-700">
          Amplify Gen 3 · Managed Postgres · Amazon Ergo
        </p>
        <h1 className="text-4xl font-bold tracking-tight">Otter River Ops</h1>
        <p className="mx-auto max-w-2xl text-zinc-600 dark:text-zinc-400">
          Record otter field observations in Postgres, then ask Amazon Ergo to turn them
          into an agentic conservation brief.
        </p>
      </header>
      <RiverOpsApp />
    </main>
  );
}
