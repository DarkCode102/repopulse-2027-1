"use client";

import React, { useEffect, useMemo, useState } from "react";
import { buildRepoPrompt, RepoScanResult, scanRepository } from "@/lib/repoPulseAnalyzer";

interface Props {
  initialRepo?: string;
  initialStack?: string;
  initialToken?: string;
  scanTrigger?: number;
  llmModalOpen?: boolean;
  onCloseLlmModal?: () => void;
}

const HISTORY_KEY = "repopulse_2027_1_history_v1";

export default function DamagedFilesAuditor({
  initialRepo = "vercel/next.js",
  initialStack = "TypeScript, React",
  initialToken = "",
  scanTrigger = 0,
  llmModalOpen = false,
  onCloseLlmModal,
}: Props) {
  const [repoInput, setRepoInput] = useState(initialRepo);
  const [stackInput, setStackInput] = useState(initialStack);
  const [tokenInput, setTokenInput] = useState(initialToken);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RepoScanResult | null>(null);
  const [activeTab, setActiveTab] = useState<"audit" | "updates" | "llm">("audit");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");
  const [fileSearch, setFileSearch] = useState("");
  const [history, setHistory] = useState<string[]>([]);

  const [provider, setProvider] = useState<"gemini" | "openai">("gemini");
  const [apiKey, setApiKey] = useState("");
  const [modelName, setModelName] = useState("gemini-2.5-flash");
  const [promptTemplate, setPromptTemplate] = useState<"summary" | "bugs" | "quickstart">("summary");
  const [llmOutput, setLlmOutput] = useState("");
  const [llmLoading, setLlmLoading] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => setRepoInput(initialRepo), [initialRepo]);
  useEffect(() => setStackInput(initialStack), [initialStack]);
  useEffect(() => setTokenInput(initialToken), [initialToken]);

  useEffect(() => {
    try {
      const s = localStorage.getItem(HISTORY_KEY);
      if (s) {
        const p = JSON.parse(s);
        if (Array.isArray(p)) setHistory(p.slice(0, 8));
      }
    } catch {}
  }, []);

  const saveToHistory = (fullName: string) => {
    setHistory((prev) => {
      const next = [fullName, ...prev.filter((x) => x !== fullName)].slice(0, 8);
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const runScan = async (r = repoInput, st = stackInput, tk = tokenInput) => {
    setLoading(true);
    setError(null);
    try {
      const data = await scanRepository({ repoUrlOrSlug: r, targetStack: st, githubToken: tk });
      setResult(data);
      saveToHistory(data.fullName);
    } catch (e: any) {
      setError(e?.message || "Scan failed.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (scanTrigger > 0) runScan(repoInput, stackInput, tokenInput);
  }, [scanTrigger]);

  useEffect(() => {
    runScan("vercel/next.js", "TypeScript, React", "");
  }, []);

  const filteredFiles = useMemo(() => {
    if (!result) return [];
    return result.flaggedFiles.filter((f) => {
      const mCat = categoryFilter === "ALL" || f.category === categoryFilter;
      const mQ =
        !fileSearch.trim() ||
        f.path.toLowerCase().includes(fileSearch.trim().toLowerCase()) ||
        f.reason.toLowerCase().includes(fileSearch.trim().toLowerCase());
      return mCat && mQ;
    });
  }, [result, categoryFilter, fileSearch]);

  const currentPrompt = useMemo(() => {
    if (!result) return "Scan a repository first.";
    return buildRepoPrompt(result, promptTemplate);
  }, [result, promptTemplate]);

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(currentPrompt);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 1800);
    } catch {}
  };

  const runLlmAnalysis = async () => {
    if (!result) return;
    if (!apiKey.trim()) {
      setLlmOutput("Enter an API key or copy the prompt above.");
      return;
    }
    setLlmLoading(true);
    setLlmOutput("");
    try {
      if (provider === "gemini") {
        const res = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/" +
            encodeURIComponent(modelName || "gemini-2.5-flash") +
            ":generateContent?key=" +
            encodeURIComponent(apiKey.trim()),
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ contents: [{ parts: [{ text: currentPrompt }] }] }),
          }
        );
        const j = await res.json();
        if (!res.ok) throw new Error(j?.error?.message || "Gemini error");
        setLlmOutput(j?.candidates?.[0]?.content?.parts?.[0]?.text || "Empty response.");
      } else {
        const res = await fetch("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + apiKey.trim() },
          body: JSON.stringify({ model: modelName || "gpt-4o-mini", messages: [{ role: "user", content: currentPrompt }] }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j?.error?.message || "OpenAI error");
        setLlmOutput(j?.choices?.[0]?.message?.content || "Empty response.");
      }
    } catch (e: any) {
      setLlmOutput("LLM error: " + (e?.message || "Unknown"));
    } finally {
      setLlmLoading(false);
    }
  };

  const dl = (name: string, content: string, mime: string) => {
    const b = new Blob([content], { type: mime });
    const u = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = u;
    a.download = name;
    a.click();
    URL.revokeObjectURL(u);
  };

  const exportMarkdown = () => {
    if (!result) return;
    const md = [
      "# RepoPulse 2027.1 - " + result.fullName,
      "- URL: " + result.htmlUrl,
      "- Health: **" + result.healthScore + "/100** (" + result.healthVerdict + ")",
      "- Fit: **" + result.fitStatus + "**",
      "- Stars: " + result.stars + " | Issues: " + result.openIssues,
      "- Flagged Files: " + result.flaggedFiles.length + "/" + result.totalFilesScanned,
    ].join("\n");
    dl(result.fullName.replace("/", "_") + "_report.md", md, "text/markdown;charset=utf-8");
  };

  const exportJson = () => {
    if (!result) return;
    dl(
      result.fullName.replace("/", "_") + "_report.json",
      JSON.stringify(result, null, 2),
      "application/json;charset=utf-8"
    );
  };

  return (
    <div className="space-y-6 text-slate-100">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <input
            type="text"
            value={repoInput}
            onChange={(e) => setRepoInput(e.target.value)}
            placeholder="owner/repo or URL"
            className="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white md:col-span-4"
          />
          <input
            type="text"
            value={stackInput}
            onChange={(e) => setStackInput(e.target.value)}
            placeholder="Stack (e.g. TypeScript)"
            className="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white md:col-span-3"
          />
          <input
            type="password"
            value={tokenInput}
            onChange={(e) => setTokenInput(e.target.value)}
            placeholder="GitHub Token (optional)"
            className="rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-sm text-white md:col-span-3"
          />
          <button
            type="button"
            onClick={() => runScan()}
            disabled={loading}
            className="rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400 disabled:opacity-50 md:col-span-2"
          >
            {loading ? "Scanning..." : "Analyze Repo"}
          </button>
        </div>

        {history.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Recent:</span>
            {history.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => {
                  setRepoInput(item);
                  runScan(item, stackInput, tokenInput);
                }}
                className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200 hover:border-sky-400"
              >
                {item}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/50 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {result && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="text-xs text-slate-400">HEALTH SCORE</div>
              <div className="mt-1 text-3xl font-bold text-emerald-400">{result.healthScore}/100</div>
              <div className="mt-1 text-xs text-slate-200">{result.healthVerdict}</div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="text-xs text-slate-400">STACK FIT</div>
              <div className="mt-1 text-xl font-bold text-sky-400">{result.fitStatus}</div>
              <div className="mt-1 text-xs text-slate-300">
                {result.language || "Mixed"} | {result.defaultBranch}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="text-xs text-slate-400">FLAGGED FILES</div>
              <div className="mt-1 text-3xl font-bold text-amber-400">{result.flaggedFiles.length}</div>
              <div className="mt-1 text-xs text-slate-300">of {result.totalFilesScanned} files</div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
              <div className="text-xs text-slate-400">EXPORT & STATS</div>
              <div className="mt-1 text-sm font-semibold text-white">
                Stars {result.stars.toLocaleString()} | Issues {result.openIssues}
              </div>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  onClick={exportMarkdown}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs"
                >
                  Export .MD
                </button>
                <button
                  type="button"
                  onClick={exportJson}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs"
                >
                  Export .JSON
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
            <a
              href={result.htmlUrl}
              target="_blank"
              rel="noreferrer"
              className="text-xl font-bold text-white hover:text-sky-400"
            >
              {result.fullName}
            </a>
            <p className="mt-1 text-sm text-slate-300">{result.description}</p>
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
              {result.setupChecklist.map((it) => (
                <div
                  key={it.label}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs"
                >
                  <div className="flex justify-between font-semibold">
                    <span>{it.label}</span>
                    <span className={it.ok ? "text-emerald-400" : "text-amber-400"}>
                      {it.ok ? "OK" : "Check"}
                    </span>
                  </div>
                  <div className="mt-1 text-slate-400">{it.detail}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab("audit")}
              className={
                "rounded-xl px-4 py-2 text-sm font-medium " +
                (activeTab === "audit" ? "bg-sky-500 text-slate-950" : "bg-slate-900 text-slate-300")
              }
            >
              Flagged Files ({result.flaggedFiles.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("updates")}
              className={
                "rounded-xl px-4 py-2 text-sm font-medium " +
                (activeTab === "updates" ? "bg-sky-500 text-slate-950" : "bg-slate-900 text-slate-300")
              }
            >
              Commits & Releases
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("llm")}
              className={
                "rounded-xl px-4 py-2 text-sm font-medium " +
                (activeTab === "llm" ? "bg-sky-500 text-slate-950" : "bg-slate-900 text-slate-300")
              }
            >
              LLM Copilot
            </button>
          </div>

          {activeTab === "audit" && (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    "ALL",
                    "Secret / Risk Pattern",
                    "Empty / Tiny File",
                    "Large File",
                    "Debug / Temp Artifact",
                  ].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoryFilter(cat)}
                      className={
                        "rounded-lg px-3 py-1.5 text-xs font-medium " +
                        (categoryFilter === cat
                          ? "bg-amber-400 text-slate-950"
                          : "border border-slate-700 bg-slate-800 text-slate-300")
                      }
                    >
                      {cat}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={fileSearch}
                  onChange={(e) => setFileSearch(e.target.value)}
                  placeholder="Search path or reason..."
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white"
                />
              </div>

              {filteredFiles.length === 0 ? (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/30 p-4 text-sm text-emerald-200">
                  No flagged files for this filter.
                </div>
              ) : (
                <div className="divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60">
                  {filteredFiles.map((f) => (
                    <div
                      key={f.category + "-" + f.path}
                      className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
                    >
                      <div>
                        <div className="font-mono text-sm text-white">{f.path}</div>
                        <div className="text-slate-400">{f.reason}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-slate-800 px-2 py-1">{f.category}</span>
                        <span className="font-mono text-slate-400">
                          {(f.size / 1024).toFixed(1)} KB
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === "updates" && (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-2">
                <h3 className="text-sm font-semibold">Recent Commits</h3>
                <div className="mt-3 space-y-2">
                  {result.recentCommits.map((c) => (
                    <div
                      key={c.sha}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs"
                    >
                      <div className="flex justify-between">
                        <a
                          href={c.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-mono text-sky-400"
                        >
                          {c.sha}
                        </a>
                        <span className="text-slate-400">{c.author}</span>
                      </div>
                      <div className="mt-1 text-sm text-slate-200">{c.message}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                  <h3 className="text-sm font-semibold">Releases</h3>
                  <div className="mt-3 space-y-2 text-xs">
                    {result.releases.length === 0 ? (
                      <p className="text-slate-400">No releases.</p>
                    ) : (
                      result.releases.map((r) => (
                        <a
                          key={r.tagName}
                          href={r.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-xl border border-slate-800 bg-slate-950/60 p-2.5"
                        >
                          <div className="font-semibold text-emerald-400">{r.tagName}</div>
                          <div className="text-slate-200">{r.name}</div>
                        </a>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                  <h3 className="text-sm font-semibold">Open Issues</h3>
                  <div className="mt-3 space-y-2 text-xs">
                    {result.recentIssuesOrPrs.length === 0 ? (
                      <p className="text-slate-400">No open issues.</p>
                    ) : (
                      result.recentIssuesOrPrs.map((i) => (
                        <a
                          key={i.number}
                          href={i.url}
                          target="_blank"
                          rel="noreferrer"
                          className="block rounded-xl border border-slate-800 bg-slate-950/60 p-2.5"
                        >
                          <div className="text-slate-400">#{i.number}</div>
                          <div className="line-clamp-2 text-slate-200">{i.title}</div>
                        </a>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === "llm" && (
            <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "summary", label: "Summary & Fit" },
                    { id: "bugs", label: "Bugs & Audit" },
                    { id: "quickstart", label: "Quick-Start" },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setPromptTemplate(t.id as any)}
                      className={
                        "rounded-lg px-3 py-1.5 text-xs font-medium " +
                        (promptTemplate === t.id
                          ? "bg-sky-500 text-slate-950"
                          : "border border-slate-700 bg-slate-800 text-slate-300")
                      }
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={copyPrompt}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs"
                >
                  {copiedPrompt ? "Copied" : "Copy Prompt"}
                </button>
              </div>

              <pre className="max-h-56 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">
                {currentPrompt}
              </pre>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <select
                  value={provider}
                  onChange={(e) => {
                    const p = e.target.value as "gemini" | "openai";
                    setProvider(p);
                    setModelName(p === "gemini" ? "gemini-2.5-flash" : "gpt-4o-mini");
                  }}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
                >
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI Compatible</option>
                </select>
                <input
                  type="text"
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="Model"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
                />
                <input
                  type="password"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  placeholder="API Key (session only)"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={runLlmAnalysis}
                  disabled={llmLoading}
                  className="rounded-xl bg-emerald-400 px-4 py-2 text-xs font-semibold text-slate-950 disabled:opacity-50"
                >
                  {llmLoading ? "Running..." : "Run AI Analysis"}
                </button>
              </div>

              {llmOutput && (
                <div className="whitespace-pre-wrap rounded-xl border border-slate-700 bg-slate-950 p-4 text-sm">
                  {llmOutput}
                </div>
              )}
            </div>
          )}
        </>
      )}

      {llmModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 p-5 text-slate-100">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Quick LLM Prompt & Connector</h3>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("llm");
                  onCloseLlmModal?.();
                }}
                className="rounded-lg bg-slate-800 px-3 py-1 text-xs"
              >
                Open Full Tab
              </button>
            </div>
            <pre className="mt-3 max-h-60 overflow-auto rounded-xl border border-slate-800 bg-slate-950 p-3 text-xs text-slate-300">
              {currentPrompt}
            </pre>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={copyPrompt}
                className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950"
              >
                {copiedPrompt ? "Copied!" : "Copy Prompt"}
              </button>
              <button
                type="button"
                onClick={() => onCloseLlmModal?.()}
                className="rounded-xl border border-slate-700 px-4 py-2 text-xs text-slate-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
