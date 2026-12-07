"use client";

import React, { useEffect, useState } from "react";
import RepoScannerBar from "@/components/RepoScannerBar";
import SystemCompatibilityCard from "@/components/SystemCompatibilityCard";
import DamagedFilesAuditor from "@/components/DamagedFilesAuditor";
import FileUpdatesDiffViewer from "@/components/FileUpdatesDiffViewer";
import LlmConnectorModal from "@/components/LlmConnectorModal";
import {
  analyzeGitHubRepository,
  detectBrowserSystemProfile,
} from "@/lib/githubAnalyzer";
import {
  LlmConnectorConfig,
  RepoAnalysisResult,
  SystemProfile,
} from "@/types/repopulse";

export default function HomePage() {
  const [repoUrl, setRepoUrl] = useState("https://github.com/vercel/next.js");
  const [preferredStack, setPreferredStack] = useState("TypeScript, React");
  const [githubToken, setGithubToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [result, setResult] = useState<RepoAnalysisResult | null>(null);
  const [connectorOpen, setConnectorOpen] = useState(false);

  const [systemProfile, setSystemProfile] = useState<SystemProfile>({
    osLabel: "Windows",
    cpuCores: 4,
    ramGb: 8,
    freeDiskGb: 20,
  });

  const [llmConfig, setLlmConfig] = useState<LlmConnectorConfig>({
    provider: "gemini",
    model: "gemini-2.5-flash",
    apiKey: "",
    endpoint: "http://localhost:11434",
    systemPrompt:
      "You are RepoPulse 2027.1 technical auditor. Give clear, accurate, actionable guidance in simple Urdu/English mix.",
  });

  useEffect(() => {
    setSystemProfile(detectBrowserSystemProfile());
  }, []);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await analyzeGitHubRepository(repoUrl, preferredStack, githubToken);
      setResult(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Scan failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="inline-block rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-xs font-semibold text-cyan-300">
            RepoPulse 2027.1 • Public Static Ready
          </span>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            RepoPulse 2027.1
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            GitHub repo link paste karein — usefulness, system fit, damaged/error files, updates/diff, aur LLM connection sab ek jagah.
          </p>
        </div>
      </header>

      <RepoScannerBar
        repoUrl={repoUrl}
        onRepoUrlChange={setRepoUrl}
        preferredStack={preferredStack}
        onPreferredStackChange={setPreferredStack}
        githubToken={githubToken}
        onGithubTokenChange={setGithubToken}
        loading={loading}
        onScan={handleScan}
        onOpenConnector={() => setConnectorOpen(true)}
      />

      {errorMsg && (
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-300">
          {errorMsg}
        </div>
      )}

      {result && (
        <div className="space-y-6">
          <SystemCompatibilityCard
            result={result}
            systemProfile={systemProfile}
            onSystemProfileChange={setSystemProfile}
          />
          <DamagedFilesAuditor issues={result.issues} />
          <FileUpdatesDiffViewer
            commits={result.commits}
            changedFiles={result.changedFiles}
          />
        </div>
      )}

      <LlmConnectorModal
        isOpen={connectorOpen}
        onClose={() => setConnectorOpen(false)}
        config={llmConfig}
        onConfigChange={setLlmConfig}
        analysisResult={result}
      />
    </main>
  );
}
