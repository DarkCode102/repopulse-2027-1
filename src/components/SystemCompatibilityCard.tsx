"use client";

import React from "react";
import { RepoAnalysisResult, SystemProfile } from "@/types/repopulse";
import { evaluateSystemCompatibility } from "@/lib/githubAnalyzer";

interface SystemCompatibilityCardProps {
  result: RepoAnalysisResult;
  systemProfile: SystemProfile;
  onSystemProfileChange: (profile: SystemProfile) => void;
}

export default function SystemCompatibilityCard({
  result,
  systemProfile,
  onSystemProfileChange,
}: SystemCompatibilityCardProps) {
  const fit = evaluateSystemCompatibility(result, systemProfile);

  const badgeStyle =
    fit.status === "optimal"
      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
      : fit.status === "caution"
      ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
      : "border-rose-500/40 bg-rose-500/15 text-rose-300";

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 transition duration-300 hover:border-slate-700">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-400">
              Usefulness & Purpose
            </p>
            <h2 className="mt-1 text-xl font-bold text-white">{result.fullName}</h2>
          </div>
          <span className="rounded-full border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-300">
            Score: {result.usefulnessScore}/100
          </span>
        </div>

        <p className="mt-2 text-sm text-slate-300">{result.description}</p>
        <p className="mt-2 text-xs text-slate-400">{result.readmeExcerpt}</p>

        <div className="mt-4 flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-200">
            {result.usefulnessVerdict}
          </span>
          <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-200">
            Stars: {result.stars.toLocaleString()}
          </span>
          <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-200">
            License: {result.licenseName}
          </span>
          <span className="rounded-lg bg-slate-800 px-2.5 py-1 text-slate-200">
            Stack Match: {result.matchedStack.length ? result.matchedStack.join(", ") : "General"}
          </span>
        </div>

        {result.languages.length > 0 && (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-medium text-slate-400">Languages Breakdown</p>
            {result.languages.map((lang) => (
              <div key={lang.name}>
                <div className="flex justify-between text-xs text-slate-300">
                  <span>{lang.name}</span>
                  <span>{lang.percent}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-indigo-500"
                    style={{ width: `${Math.min(100, lang.percent)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-5 transition duration-300 hover:border-slate-700">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
              System Compatibility Check
            </p>
            <h3 className="mt-1 text-lg font-bold text-white">{fit.headline}</h3>
          </div>
          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${badgeStyle}`}>
            {fit.status.toUpperCase()}
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-slate-300 sm:grid-cols-4">
          <div className="rounded-xl bg-slate-950/80 p-2.5">
            <div className="text-slate-400">Repo Size</div>
            <div className="mt-0.5 font-semibold text-white">{result.repoSizeMb} MB</div>
          </div>
          <div className="rounded-xl bg-slate-950/80 p-2.5">
            <div className="text-slate-400">Est. Footprint</div>
            <div className="mt-0.5 font-semibold text-white">{result.estimatedCloneFootprintMb} MB</div>
          </div>
          <div className="rounded-xl bg-slate-950/80 p-2.5">
            <div className="text-slate-400">OS</div>
            <div className="mt-0.5 font-semibold text-white">{systemProfile.osLabel}</div>
          </div>
          <div className="rounded-xl bg-slate-950/80 p-2.5">
            <div className="text-slate-400">CPU Cores</div>
            <div className="mt-0.5 font-semibold text-white">{systemProfile.cpuCores}</div>
          </div>
        </div>

        <div className="mt-4 space-y-3 text-xs">
          <div>
            <div className="flex justify-between text-slate-300">
              <span>System RAM</span>
              <span>{systemProfile.ramGb} GB</span>
            </div>
            <input
              type="range"
              min={2}
              max={64}
              step={2}
              value={systemProfile.ramGb}
              onChange={(e) =>
                onSystemProfileChange({ ...systemProfile, ramGb: Number(e.target.value) })
              }
              className="mt-1 w-full accent-cyan-400"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-300">
              <span>Available Disk Space</span>
              <span>{systemProfile.freeDiskGb} GB</span>
            </div>
            <input
              type="range"
              min={1}
              max={250}
              step={1}
              value={systemProfile.freeDiskGb}
              onChange={(e) =>
                onSystemProfileChange({ ...systemProfile, freeDiskGb: Number(e.target.value) })
              }
              className="mt-1 w-full accent-indigo-400"
            />
          </div>
        </div>

        <ul className="mt-4 space-y-1.5 text-xs text-slate-300">
          {fit.reasons.map((r, i) => (
            <li key={i} className="rounded-lg bg-slate-950/60 px-3 py-2">
              {r}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
