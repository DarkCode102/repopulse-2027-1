"use client";

import React from "react";

interface RepoScannerBarProps {
  repoUrl: string;
  onRepoUrlChange: (val: string) => void;
  preferredStack: string;
  onPreferredStackChange: (val: string) => void;
  githubToken: string;
  onGithubTokenChange: (val: string) => void;
  loading: boolean;
  onScan: (e: React.FormEvent) => void;
  onOpenConnector: () => void;
}

const SAMPLE_REPOS = [
  "https://github.com/vercel/next.js",
  "https://github.com/pallets/flask",
  "https://github.com/facebook/react",
];

export default function RepoScannerBar({
  repoUrl,
  onRepoUrlChange,
  preferredStack,
  onPreferredStackChange,
  githubToken,
  onGithubTokenChange,
  loading,
  onScan,
  onOpenConnector,
}: RepoScannerBarProps) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5 shadow-xl backdrop-blur-md transition duration-300 hover:border-cyan-500/40">
      <form onSubmit={onScan} className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row">
          <input
            type="text"
            value={repoUrl}
            onChange={(e) => onRepoUrlChange(e.target.value)}
            placeholder="GitHub Repo URL paste karein (e.g. https://github.com/owner/repo)"
            required
            className="flex-1 rounded-xl border border-slate-700 bg-slate-950/90 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-cyan-400"
          />
          <input
            type="text"
            value={preferredStack}
            onChange={(e) => onPreferredStackChange(e.target.value)}
            placeholder="Aapka Stack (e.g. TypeScript, Python, React)"
            className="rounded-xl border border-slate-700 bg-slate-950/90 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-cyan-400 lg:w-64"
          />
          <input
            type="password"
            value={githubToken}
            onChange={(e) => onGithubTokenChange(e.target.value)}
            placeholder="GitHub Token (optional)"
            className="rounded-xl border border-slate-700 bg-slate-950/90 px-4 py-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition focus:border-cyan-400 lg:w-52"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-cyan-500/20 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50"
          >
            {loading ? "Scanning..." : "Scan Repo"}
          </button>
          <button
            type="button"
            onClick={onOpenConnector}
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            LLM Connector
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
          <span>Quick Sample Links:</span>
          {SAMPLE_REPOS.map((sample) => (
            <button
              key={sample}
              type="button"
              onClick={() => onRepoUrlChange(sample)}
              className="rounded-full border border-slate-800 bg-slate-950 px-3 py-1 text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
            >
              {sample.replace("https://github.com/", "")}
            </button>
          ))}
        </div>
      </form>
    </section>
  );
}
