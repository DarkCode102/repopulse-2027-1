"use client";

import React, { useState } from "react";
import { IssueCategory, RepoFileIssue } from "@/types/repopulse";

interface DamagedFilesAuditorProps {
  issues: RepoFileIssue[];
}

export default function DamagedFilesAuditor({ issues }: DamagedFilesAuditorProps) {
  const [filter, setFilter] = useState<"all" | IssueCategory>("all");

  const filtered =
    filter === "all" ? issues : issues.filter((item) => item.category === filter);

  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-rose-400">
            Error & Damaged File Audit
          </p>
          <h3 className="mt-0.5 text-lg font-bold text-white">
            Detected Issues ({filtered.length})
          </h3>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          {(["all", "damaged", "syntax", "security", "hygiene"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`rounded-lg px-3 py-1.5 font-medium capitalize transition ${
                filter === tab
                  ? "bg-cyan-500 text-slate-950"
                  : "bg-slate-800 text-slate-300 hover:bg-slate-700"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-300">
          Is category mein koi damaged file ya error detect nahi hua.
        </div>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-4">File Path</th>
                <th className="py-2.5 pr-4">Category</th>
                <th className="py-2.5 pr-4">Issue</th>
                <th className="py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-200">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-800/40">
                  <td className="py-2.5 pr-4 font-mono text-cyan-300">{item.path}</td>
                  <td className="py-2.5 pr-4 capitalize">{item.category}</td>
                  <td className="py-2.5 pr-4 font-semibold">{item.title}</td>
                  <td className="py-2.5 text-slate-300">{item.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
