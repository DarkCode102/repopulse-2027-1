"use client";

import React, { useState } from "react";
import {
  LlmConnectorConfig,
  LlmProviderId,
  RepoAnalysisResult,
} from "@/types/repopulse";
import {
  buildAuditContextPrompt,
  generateMcpConfigJson,
  runConnectedLlmAnalysis,
} from "@/lib/llmConnector";

interface LlmConnectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: LlmConnectorConfig;
  onConfigChange: (cfg: LlmConnectorConfig) => void;
  analysisResult: RepoAnalysisResult | null;
}

const DEFAULT_MODELS: Record<LlmProviderId, string> = {
  gemini: "gemini-2.5-flash",
  openai: "gpt-4o-mini",
  claude: "claude-3-7-sonnet-latest",
  ollama: "llama3.2",
  custom: "custom-model",
};

export default function LlmConnectorModal({
  isOpen,
  onClose,
  config,
  onConfigChange,
  analysisResult,
}: LlmConnectorModalProps) {
  const [question, setQuestion] = useState(
    "Kya ye repo mere liye helpful hai, mere system ke hisaab se kaisi hai, aur kis file mein kya issue ya update aaya hai?"
  );
  const [output, setOutput] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleProviderChange = (provider: LlmProviderId) => {
    onConfigChange({
      ...config,
      provider,
      model: DEFAULT_MODELS[provider],
    });
  };

  const handleAskLlm = async () => {
    if (!analysisResult) {
      setOutput("Pehle kisi GitHub repository ko scan karein.");
      return;
    }
    setBusy(true);
    setOutput("");
    try {
      const reply = await runConnectedLlmAnalysis(config, analysisResult, question);
      setOutput(reply);
    } catch (err) {
      setOutput(err instanceof Error ? err.message : "LLM request failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleCopyPayload = async (mode: "context" | "mcp") => {
    const text =
      mode === "mcp"
        ? generateMcpConfigJson(config)
        : analysisResult
        ? buildAuditContextPrompt(analysisResult)
        : "No scan result yet.";
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">
              RepoPulse 2027.1
            </span>
            <h2 className="text-xl font-bold">Universal LLM Connector</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-700"
          >
            Close
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-slate-400">LLM Provider</label>
            <select
              value={config.provider}
              onChange={(e) => handleProviderChange(e.target.value as LlmProviderId)}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI</option>
              <option value="claude">Anthropic Claude</option>
              <option value="ollama">Ollama (Local)</option>
              <option value="custom">Custom OpenAI-Compatible API</option>
            </select>
          </div>

          <div>
            <label className="block text-xs text-slate-400">Model Name</label>
            <input
              type="text"
              value={config.model}
              onChange={(e) => onConfigChange({ ...config, model: e.target.value })}
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400">API Key (session only)</label>
            <input
              type="password"
              value={config.apiKey}
              onChange={(e) => onConfigChange({ ...config, apiKey: e.target.value })}
              placeholder="Optional for Ollama"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs text-slate-400">Endpoint URL</label>
            <input
              type="text"
              value={config.endpoint}
              onChange={(e) => onConfigChange({ ...config, endpoint: e.target.value })}
              placeholder="http://localhost:11434 or custom URL"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="mt-3">
          <label className="block text-xs text-slate-400">Prompt / Question</label>
          <textarea
            rows={2}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm"
          />
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={handleAskLlm}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
          >
            {busy ? "Connecting..." : "Analyze with Connected LLM"}
          </button>
          <button
            type="button"
            onClick={() => handleCopyPayload("context")}
            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium hover:bg-slate-700"
          >
            Copy Audit Context
          </button>
          <button
            type="button"
            onClick={() => handleCopyPayload("mcp")}
            className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium hover:bg-slate-700"
          >
            Copy MCP Config JSON
          </button>
          {copied && <span className="self-center text-xs text-emerald-400">Copied!</span>}
        </div>

        {output && (
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 text-xs leading-relaxed whitespace-pre-wrap text-slate-200">
            {output}
          </div>
        )}
      </div>
    </div>
  );
}
