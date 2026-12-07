"use client";

import React, { useState } from "react";
import { ChangedFileItem, CommitSummaryItem } from "@/types/repopulse";

interface FileUpdatesDiffViewerProps {
  commits: CommitSummaryItem[];
  changedFiles: ChangedFileItem[];
}

export default function FileUpdatesDiffViewer({
  commits,
  changedFiles,
}: FileUpdatesDiffViewerProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const activeFile = changedFiles[selectedIndex] || null;

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
            File Updates & Diff Tracker
          </p>
          <h3 className="mt-0.5 text-lg font-bold text-white">
            Updated Files ({changedFiles.length}) & Recent Commits
          </h3>
        </div>
      </div>

      {commits.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {commits.map((c) => (
            <a
              key={c.sha}
              href={c.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-xs transition hover:border-cyan-500/40"
            >
              <span className="font-mono text-cyan-400">{c.shortSha}</span>{" "}
              <span className="text-slate-200">{c.message}</span>
            </a>
          ))}
        </div>
      )}

      {changedFiles.length === 0 ? (
        <p className="mt-4 text-sm text-slate-400">
          Latest commit diff files available nahi hain.
        </p>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="space-y-1.5 lg:col-span-5">
            {changedFiles.map((file, idx) => (
              <button
                key={`${file.filename}-${idx}`}
                type="button"
                onClick={() => setSelectedIndex(idx)}
                className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                  idx === selectedIndex
                    ? "border-cyan-400 bg-cyan-500/15 text-white"
                    : "border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700"
                }`}
              >
                <span className="truncate pr-2 font-mono">{file.filename}</span>
                <span className="shrink-0 text-[11px]">
                  <span className="uppercase text-amber-300">{file.status}</span>{" "}
                  <span className="text-emerald-400">+{file.additions}</span>{" "}
                  <span className="text-rose-400">-{file.deletions}</span>
                </span>
              </button>
            ))}
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                <span className="font-mono text-slate-200">
                  {activeFile ? activeFile.filename : "Select a file"}
                </span>
                {activeFile && (
                  <span>
                    +{activeFile.additions} / -{activeFile.deletions}
                  </span>
                )}
              </div>
              <pre className="max-h-80 overflow-auto text-xs leading-relaxed text-slate-200">
                {activeFile?.patch || "Is file ke liye raw patch diff API ne return nahi kiya."}
              </pre>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
