"use client";

import React, { useState } from "react";
import DamagedFilesAuditor from "@/components/DamagedFilesAuditor";

const SAMPLES = [
  { label: "vercel/next.js", repo: "https://github.com/vercel/next.js", stack: "TypeScript, React" },
  { label: "pallets/flask", repo: "https://github.com/pallets/flask", stack: "Python" },
  { label: "facebook/react", repo: "https://github.com/facebook/react", stack: "JavaScript, TypeScript" },
];

export default function HomePage() {
  const [repoUrl, setRepoUrl] = useState("");
  const [stack, setStack] = useState("");
  const [token, setToken] = useState("");
  const [scanTrigger, setScanTrigger] = useState(0);
  const [llmModalOpen, setLlmModalOpen] = useState(false);

  const handleScan = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!repoUrl.trim()) return;
    setScanTrigger((n) => n + 1);
  };

  return (
    <main className="min-h-screen bg-[#070b14] text-slate-100">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-4 inline-flex items-center rounded-full border border-emerald-500/30 bg-emerald-950/40 px-3 py-1 text-xs font-medium text-emerald-300">
          RepoPulse 2027.1 | Public Static Ready
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          RepoPulse 2027.1
        </h1>
        <p className="mt-1.5 text-sm text-slate-300">
          GitHub repo link paste karein — usefulness, system fit, flagged files, commits/releases, aur LLM copilot sab ek jagah.
        </p>

        <form
          onSubmit={handleScan}
          className="mt-6 rounded-2xl border border-slate-800/90 bg-[#0d1526]/90 p-5 shadow-xl"
        >
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-12">
            <div className="md:col-span-4">
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Repository URL or Slug
              </label>
              <input
                type="text"
                value={repoUrl}
                onChange={(e) => setRepoUrl(e.target.value)}
                placeholder="Enter GitHub repo URL or owner/repo..."
                className="w-full rounded-xl border border-slate-700/80 bg-[#070c17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
            </div>

            <div className="md:col-span-3">
              <label className="mb-1 block text-xs font-medium text-slate-400">
                Your Tech Stack
              </label>
              <input
                type="text"
                value={stack}
                onChange={(e) => setStack(e.target.value)}
                placeholder="Enter your stack (e.g. React, Python)..."
                className="w-full rounded-xl border border-slate-700/80 bg-[#070c17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
            </div>

            <div className="md:col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-400">
                GitHub Token
              </label>
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Enter token (optional)..."
                className="w-full rounded-xl border border-slate-700/80 bg-[#070c17] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-400"
              />
            </div>

            <div className="flex items-end md:col-span-1">
              <button
                type="submit"
                className="w-full rounded-xl bg-sky-400 px-4 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-sky-300"
              >
                Scan
              </button>
            </div>

            <div className="flex items-end md:col-span-2">
              <button
                type="button"
                onClick={() => setLlmModalOpen(true)}
                className="w-full rounded-xl border border-slate-700 bg-slate-800/90 px-3.5 py-2.5 text-xs font-semibold text-white transition hover:border-sky-400"
              >
                LLM Connector
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Quick Sample Links:</span>
            {SAMPLES.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setRepoUrl(s.repo);
                  setStack(s.stack);
                  setScanTrigger((n) => n + 1);
                }}
                className="rounded-lg border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-slate-200 hover:border-sky-400"
              >
                {s.label}
              </button>
            ))}
          </div>
        </form>

        <div className="mt-6">
          <DamagedFilesAuditor
            initialRepo={repoUrl}
            initialStack={stack}
            initialToken={token}
            scanTrigger={scanTrigger}
            llmModalOpen={llmModalOpen}
            onCloseLlmModal={() => setLlmModalOpen(false)}
            onSelectHistory={(repo) => {
              setRepoUrl(repo);
              setScanTrigger((n) => n + 1);
            }}
          />
        </div>
      </div>
    </main>
  );
}
