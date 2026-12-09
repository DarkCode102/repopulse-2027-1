export interface RepoInput {
  repoUrlOrSlug: string;
  targetStack?: string;
  githubToken?: string;
}

export interface FlaggedFile {
  path: string;
  size: number;
  category: "Large File" | "Empty / Tiny File" | "Secret / Risk Pattern" | "Debug / Temp Artifact";
  reason: string;
}

export interface RepoScanResult {
  fullName: string;
  htmlUrl: string;
  description: string;
  stars: number;
  forks: number;
  openIssues: number;
  defaultBranch: string;
  language: string | null;
  licenseName: string | null;
  pushedAt: string;
  createdAt: string;
  sizeKb: number;
  isArchived: boolean;
  healthScore: number;
  healthVerdict: "Strong & Active" | "Moderate / Needs Care" | "Caution / Stale or Risky";
  fitStatus: "Strong Match" | "Partial Match" | "Low Match";
  fitNotes: string[];
  setupChecklist: { label: string; ok: boolean; detail: string }[];
  flaggedFiles: FlaggedFile[];
  totalFilesScanned: number;
  recentCommits: { sha: string; message: string; author: string; date: string; url: string }[];
  releases: { tagName: string; name: string; publishedAt: string; url: string }[];
  recentIssuesOrPrs: { number: number; title: string; state: string; isPr: boolean; updatedAt: string; url: string }[];
}

export function parseRepoSlug(input: string): { owner: string; repo: string } | null {
  const cleaned = input.trim().replace(/\/+$/, "");
  if (!cleaned) return null;
  const urlMatch = cleaned.match(/github\.com\/([^/\s]+)\/([^/\s?#]+)/i);
  if (urlMatch) return { owner: urlMatch[1], repo: urlMatch[2].replace(/\.git$/i, "") };
  const slugMatch = cleaned.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (slugMatch) return { owner: slugMatch[1], repo: slugMatch[2].replace(/\.git$/i, "") };
  return null;
}

function ghHeaders(token?: string): HeadersInit {
  const headers: Record<string, string> = { Accept: "application/vnd.github+json" };
  if (token && token.trim()) headers.Authorization = "Bearer " + token.trim();
  return headers;
}

async function safeJson<T>(url: string, headers: HeadersInit, fallback: T): Promise<T> {
  try {
    const res = await fetch(url, { headers });
    if (!res.ok) return fallback;
    return (await res.json()) as T;
  } catch {
    return fallback;
  }
}

export async function scanRepository({
  repoUrlOrSlug,
  targetStack = "",
  githubToken = "",
}: RepoInput): Promise<RepoScanResult> {
  const parsed = parseRepoSlug(repoUrlOrSlug);
  if (!parsed) throw new Error("Valid GitHub repo link ya owner/repo daalein.");

  const { owner, repo } = parsed;
  const headers = ghHeaders(githubToken);
  const baseApi = "https://api.github.com/repos/" + encodeURIComponent(owner) + "/" + encodeURIComponent(repo);

  const repoRes = await fetch(baseApi, { headers });
  if (!repoRes.ok) {
    if (repoRes.status === 404) throw new Error("Repository nahi mili ya private hai.");
    if (repoRes.status === 403) throw new Error("GitHub API rate limit hit hui.");
    throw new Error("GitHub API error (" + repoRes.status + ").");
  }

  const repoData = await repoRes.json();
  const branch = repoData.default_branch || "main";

  const [treeData, commitsRaw, releasesRaw, issuesRaw] = await Promise.all([
    safeJson<{ tree?: { path: string; type: string; size?: number }[] }>(
      baseApi + "/git/trees/" + encodeURIComponent(branch) + "?recursive=1",
      headers,
      { tree: [] }
    ),
    safeJson<any[]>(baseApi + "/commits?per_page=8", headers, []),
    safeJson<any[]>(baseApi + "/releases?per_page=5", headers, []),
    safeJson<any[]>(baseApi + "/issues?state=open&per_page=8", headers, []),
  ]);

  const blobs = (treeData.tree || []).filter((i) => i.type === "blob");
  const pathsLower = new Set(blobs.map((b) => b.path.toLowerCase()));
  const hasReadme = Array.from(pathsLower).some((p) => p.startsWith("readme"));
  const hasLicense = Array.from(pathsLower).some((p) => p.startsWith("license"));
  const hasEnvExample = Array.from(pathsLower).some(
    (p) => p.includes(".env.example") || p.includes(".env.sample")
  );
  const hasCiOrDocker = Array.from(pathsLower).some(
    (p) => p.startsWith(".github/workflows/") || p === "dockerfile" || p === "docker-compose.yml"
  );
  const hasTests = Array.from(pathsLower).some(
    (p) => p.includes("test") || p.includes("spec") || p.includes("__tests__")
  );

  const flaggedFiles: FlaggedFile[] = [];
  const risky = [
    { regex: /(secret|password|passwd|private[-_]?key|id_rsa|\.pem|\.pfx|\.p12)/i, reason: "Possible secret or key file" },
    { regex: /(dump\.sql|backup\.zip|credentials\.json|service[-_]?account)/i, reason: "Sensitive dump or credential risk" },
  ];
  const debug = [
    { regex: /(^|\/)(\.ds_store|thumbs\.db|desktop\.ini)$/i, reason: "OS junk artifact" },
    { regex: /\.(log|bak|tmp|swp|orig)$/i, reason: "Temp or log file" },
  ];

  for (const f of blobs) {
    const sz = f.size ?? 0;
    const p = f.path;
    for (const r of risky) {
      if (r.regex.test(p)) {
        flaggedFiles.push({ path: p, size: sz, category: "Secret / Risk Pattern", reason: r.reason });
        break;
      }
    }
    for (const d of debug) {
      if (d.regex.test(p)) {
        flaggedFiles.push({ path: p, size: sz, category: "Debug / Temp Artifact", reason: d.reason });
        break;
      }
    }
    if (sz === 0 && !p.endsWith(".gitkeep")) {
      flaggedFiles.push({ path: p, size: sz, category: "Empty / Tiny File", reason: "0 bytes file" });
    } else if (sz > 2000000) {
      flaggedFiles.push({
        path: p,
        size: sz,
        category: "Large File",
        reason: "Large file (" + (sz / (1024 * 1024)).toFixed(2) + " MB)",
      });
    }
  }

  const days = Math.max(0, Math.floor((Date.now() - new Date(repoData.pushed_at).getTime()) / 86400000));
  let score = 45;
  score += !repoData.archived ? 10 : -35;
  score += days <= 14 ? 15 : days <= 60 ? 10 : days <= 180 ? 4 : -12;
  score += repoData.stargazers_count >= 1000 ? 10 : repoData.stargazers_count >= 100 ? 6 : repoData.stargazers_count >= 10 ? 3 : 0;
  if (hasReadme) score += 6;
  if (hasLicense) score += 5;
  if (hasCiOrDocker) score += 5;
  if (hasTests) score += 4;

  const secCount = flaggedFiles.filter((x) => x.category === "Secret / Risk Pattern").length;
  score -= secCount * 12 + Math.min(15, flaggedFiles.length * 2);

  const healthScore = Math.max(5, Math.min(100, score));
  const healthVerdict: RepoScanResult["healthVerdict"] =
    healthScore >= 72 ? "Strong & Active" : healthScore >= 48 ? "Moderate / Needs Care" : "Caution / Stale or Risky";

  const terms = targetStack.split(/[,/|\s]+/).map((s) => s.trim().toLowerCase()).filter(Boolean);
  const blobText = [
    repoData.language || "",
    ...(Array.isArray(repoData.topics) ? repoData.topics : []),
    ...blobs.slice(0, 120).map((b) => b.path),
  ]
    .join(" ")
    .toLowerCase();

  const fitNotes: string[] = [];
  let matched = 0;
  if (!terms.length) {
    fitNotes.push("Primary language: " + (repoData.language || "Not specified") + ".");
  } else {
    for (const t of terms) {
      if (blobText.includes(t)) {
        matched++;
        fitNotes.push('"' + t + '" signal found.');
      } else {
        fitNotes.push('"' + t + '" signal not found.');
      }
    }
  }

  const fitStatus: RepoScanResult["fitStatus"] = !terms.length
    ? healthScore >= 60
      ? "Strong Match"
      : "Partial Match"
    : matched === terms.length
    ? "Strong Match"
    : matched === 0
    ? "Low Match"
    : "Partial Match";

  return {
    fullName: repoData.full_name,
    htmlUrl: repoData.html_url,
    description: repoData.description || "No description.",
    stars: repoData.stargazers_count ?? 0,
    forks: repoData.forks_count ?? 0,
    openIssues: repoData.open_issues_count ?? 0,
    defaultBranch: branch,
    language: repoData.language ?? null,
    licenseName: repoData.license?.spdx_id || repoData.license?.name || null,
    pushedAt: repoData.pushed_at,
    createdAt: repoData.created_at,
    sizeKb: repoData.size ?? 0,
    isArchived: Boolean(repoData.archived),
    healthScore,
    healthVerdict,
    fitStatus,
    fitNotes,
    setupChecklist: [
      { label: "README", ok: hasReadme, detail: hasReadme ? "Present" : "Missing" },
      { label: "License", ok: hasLicense, detail: hasLicense ? repoData.license?.name || "Present" : "Missing" },
      { label: "Env Template", ok: hasEnvExample, detail: hasEnvExample ? "Present" : "Missing" },
      { label: "CI / Docker", ok: hasCiOrDocker, detail: hasCiOrDocker ? "Present" : "Missing" },
      { label: "Tests", ok: hasTests, detail: hasTests ? "Found" : "Missing" },
    ],
    flaggedFiles: flaggedFiles.slice(0, 60),
    totalFilesScanned: blobs.length,
    recentCommits: (Array.isArray(commitsRaw) ? commitsRaw : []).map((c) => ({
      sha: (c.sha || "").slice(0, 7),
      message: (c.commit?.message || "").split("\n")[0],
      author: c.commit?.author?.name || c.author?.login || "Unknown",
      date: c.commit?.author?.date || "",
      url: c.html_url,
    })),
    releases: (Array.isArray(releasesRaw) ? releasesRaw : []).map((r) => ({
      tagName: r.tag_name,
      name: r.name || r.tag_name,
      publishedAt: r.published_at || "",
      url: r.html_url,
    })),
    recentIssuesOrPrs: (Array.isArray(issuesRaw) ? issuesRaw : []).map((i) => ({
      number: i.number,
      title: i.title,
      state: i.state,
      isPr: Boolean(i.pull_request),
      updatedAt: i.updated_at,
      url: i.html_url,
    })),
  };
}

export function buildRepoPrompt(scan: RepoScanResult, template: "summary" | "bugs" | "quickstart") {
  const flags = scan.flaggedFiles.slice(0, 12).map((f) => "- [" + f.category + "] " + f.path + " (" + f.reason + ")").join("\n");
  const commits = scan.recentCommits.slice(0, 5).map((c) => "- " + c.sha + ": " + c.message + " (" + c.author + ")").join("\n");
  const ctx = [
    "Repo: " + scan.fullName + " (" + scan.htmlUrl + ")",
    "Desc: " + scan.description,
    "Lang: " + (scan.language || "N/A") + " | Stars: " + scan.stars + " | Forks: " + scan.forks + " | Issues: " + scan.openIssues,
    "Health: " + scan.healthScore + "/100 (" + scan.healthVerdict + ") | Fit: " + scan.fitStatus,
    "Flagged:\n" + (flags || "- None"),
    "Commits:\n" + (commits || "- None"),
  ].join("\n");
  if (template === "bugs") return ctx + "\n\nTask: List bugs, risky files, and audit steps.";
  if (template === "quickstart") return ctx + "\n\nTask: Write local setup and quick-start guide.";
  return ctx + "\n\nTask: Give summary, fit verdict, updates, and next steps.";
}
