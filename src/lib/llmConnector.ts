import { LlmConnectorConfig, RepoAnalysisResult } from "@/types/repopulse";

export function buildAuditContextPrompt(result: RepoAnalysisResult): string {
  const topLangs = result.languages.map((l) => `${l.name} (${l.percent}%)`).join(", ") || "N/A";
  const topIssues =
    result.issues
      .slice(0, 10)
      .map((i) => `- [${i.severity.toUpperCase()}] ${i.path}: ${i.title} (${i.detail})`)
      .join("\n") || "- None detected";
  const topChanges =
    result.changedFiles
      .slice(0, 10)
      .map((f) => `- [${f.status}] ${f.filename} (+${f.additions}/-${f.deletions})`)
      .join("\n") || "- No recent diff files";

  return [
    `Repository: ${result.fullName} (${result.htmlUrl})`,
    `Usefulness Score: ${result.usefulnessScore}/100 (${result.usefulnessVerdict})`,
    `Repo Size: ${result.repoSizeMb} MB | Est. Clone + Setup Footprint: ${result.estimatedCloneFootprintMb} MB`,
    `Languages: ${topLangs}`,
    `Issues Found (${result.issues.length}):\n${topIssues}`,
    `Latest Commit Changes (${result.changedFiles.length} files):\n${topChanges}`,
  ].join("\n\n");
}

export function generateMcpConfigJson(config: LlmConnectorConfig): string {
  return JSON.stringify(
    {
      mcpServers: {
        repopulse_2027_1: {
          command: "npx",
          args: ["-y", "@repopulse/mcp-server@2027.1"],
          env: {
            REPOPULSE_LLM_PROVIDER: config.provider,
            REPOPULSE_LLM_MODEL: config.model,
            REPOPULSE_LLM_ENDPOINT: config.endpoint,
          },
        },
      },
    },
    null,
    2
  );
}

export async function runConnectedLlmAnalysis(
  config: LlmConnectorConfig,
  result: RepoAnalysisResult,
  userQuestion: string
): Promise<string> {
  const contextBlock = buildAuditContextPrompt(result);
  const prompt = `${userQuestion.trim() || "Summarize usefulness, system compatibility, file issues, and recent updates."}\n\n---\n${contextBlock}`;

  if (config.provider === "gemini") {
    if (!config.apiKey.trim()) {
      throw new Error("Gemini API key enter karein.");
    }
    const model = config.model.trim() || "gemini-2.5-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`;

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: config.systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Gemini request failed (${res.status})`);
    }
    return (
      data?.candidates?.[0]?.content?.parts
        ?.map((p: { text?: string }) => p.text || "")
        .join("")
        .trim() || "No response text returned."
    );
  }

  if (config.provider === "openai" || config.provider === "custom") {
    const endpoint =
      config.provider === "openai"
        ? "https://api.openai.com/v1/chat/completions"
        : config.endpoint.trim();
    if (!endpoint) {
      throw new Error("Custom endpoint URL enter karein.");
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (config.apiKey.trim()) {
      headers.Authorization = `Bearer ${config.apiKey.trim()}`;
    }

    const res = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: config.model.trim() || "gpt-4o-mini",
        messages: [
          { role: "system", content: config.systemPrompt },
          { role: "user", content: prompt },
        ],
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `LLM request failed (${res.status})`);
    }
    return data?.choices?.[0]?.message?.content?.trim() || "No response text returned.";
  }

  if (config.provider === "ollama") {
    const baseUrl = (config.endpoint.trim() || "http://localhost:11434").replace(/\/$/, "");
    const res = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.model.trim() || "llama3.2",
        stream: false,
        messages: [
          { role: "system", content: config.systemPrompt },
          { role: "user", content: prompt },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || `Ollama request failed (${res.status})`);
    }
    return data?.message?.content?.trim() || "No response text returned.";
  }

  if (config.provider === "claude") {
    if (!config.apiKey.trim()) {
      throw new Error("Claude API key enter karein.");
    }
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": config.apiKey.trim(),
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: config.model.trim() || "claude-3-7-sonnet-latest",
        max_tokens: 1024,
        system: config.systemPrompt,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Claude request failed (${res.status})`);
    }
    return (
      data?.content
        ?.map((b: { text?: string }) => b.text || "")
        .join("")
        .trim() || "No response text returned."
    );
  }

  throw new Error("Unsupported LLM provider.");
}
