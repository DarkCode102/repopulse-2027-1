import {
  ChangedFileItem,
  CommitSummaryItem,
  RepoAnalysisResult,
  RepoFileIssue,
  SystemProfile,
} from "@/types/repopulse";

export function parseGitHubUrl(input: string): { owner: string; repo: string } | null {
  const cleaned = input.trim().replace(/\.git$/i, "");

  const sshMatch = cleaned.match(/^git@github\.com:([^/]+)\/([^/]+)$/i);
  if (sshMatch) {
    return { owner: sshMatch[1], repo: sshMatch[2] };
  }

  try {
    const url = new URL(cleaned.startsWith("http") ? cleaned : `https://${cleaned}`);
    if (!url.hostname.toLowerCase().includes("github.com")) return null;
    const parts = url.pathname.split("/").filter(Boolean);
    if (parts.length < 2) return null;
    return { owner: parts[0], repo: parts[1] };
  } catch {
    const shortParts = cleaned.split("/").filter(Boolean);
    if (shortParts.length === 2) {
      return { owner: shortParts[0], repo: shortParts[1] };
    }
    return null;
  }
}

export function detectBrowserSystemProfile(): SystemProfile {
  if (typeof window === "undefined") {
    return { osLabel: "Windows", cpuCores: 4, ramGb: 8, freeDiskGb: 25 };
  }

  const ua = navigator.userAgent;
  let osLabel = "Windows";
  if (/Mac OS X|Macintosh/i.test(ua)) osLabel = "macOS";
  else if (/Android/i.test(ua)) osLabel = "Android";
  else if (/iPhone|iPad/i.test(ua)) osLabel = "iOS";
  else if (/Linux/i.test(ua)) osLabel = "Linux";

  const navWithMemory = navigator as Navigator & { deviceMemory?: number };
  const cpuCores = navigator.hardwareConcurrency || 4;
  const ramGb = navWithMemory.deviceMemory ? Math.min(64, Math.max(2, navWithMemory.deviceMemory)) : 8;

  return {
    osLabel,
    cpuCores,
    ramGb,
    freeDiskGb: 20,
  };
}

export function evaluateSystemCompatibility(
  result: RepoAnalysisResult,
  sys: SystemProfile
): {
  status: "optimal" | "caution" | "heavy";
  headline: string;
  reasons: string[];
} {
  const reasons: string[] = [];
  const neededGb = result.estimatedCloneFootprintMb / 1024;

  if (sys.freeDiskGb < Math.max(1.5, neededGb * 2)) {
    reasons.push(
      `Free disk (${sys.freeDiskGb} GB) clone + dependencies (~${neededGb.toFixed(2)} GB) ke muqable kam hai.`
    );
  }
  if (sys.ramGb < 4 && result.repoSizeMb > 250) {
    reasons.push(`Low RAM (${sys.ramGb} GB) par ${result.repoSizeMb.toFixed(1)} MB repo mein build/indexing slow ho sakti hai.`);
  }
  if (sys.cpuCores <= 2 && result.estimatedCloneFootprintMb > 800) {
    reasons.push(`${sys.cpuCores} CPU cores ke sath heavy build ya bundler slow chal sakta hai.`);
  }

  if (reasons.length === 0) {
    return {
      status: "optimal",
      headline: "Clone & Run Karne Ke Liye Suitable",
      reasons: [
        `Estimated footprint ~${result.estimatedCloneFootprintMb.toFixed(1)} MB hai jo aapke ${sys.ramGb} GB RAM aur ${sys.freeDiskGb} GB disk ke mutabiq fit hai.`,
      ],
    };
  }

  const isHeavy = sys.freeDiskGb < Math.max(0.5, neededGb);
  return {
    status: isHeavy ? "heavy" : "caution",
    headline: isHeavy ? "Warning: Storage / Resource Risk" : "Moderate Compatibility — Check Details",
    reasons,
  };
}

interface GitTreeNode {
  path: string;
  mode: string;
  type: "blob" | "tree";
  size?: number;
}

export async function analyzeGitHubRepository(
  repoInput: string,
  preferredStackInput: string,
  token?: string
): Promise<RepoAnalysisResult> {
  const parsed = parseGitHubUrl(repoInput);
  if (!parsed) {
    throw new Error("Invalid GitHub URL ya owner/repo format. Example: https://github.com/vercel/next.js");
  }

  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  };
  if (token && token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }

  const base = `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`;

  const repoRes = await fetch(base, { headers });
  if (!repoRes.ok) {
    if (repoRes.status === 404) {
      throw new Error("Repository nahi mili ya private hai (private repo ke liye GitHub token add karein).");
    }
    if (repoRes.status === 403) {
      throw new Error("GitHub API rate limit hit ho gayi. Thori der baad try karein ya GitHub token daalein.");
    }
    throw new Error(`GitHub API error (${repoRes.status}).`);
  }

  const repoData = await repoRes.json();
  const defaultBranch: string = repoData.default_branch || "main";

  const [langsRes, treeRes, commitsRes, readmeRes] = await Promise.all([
    fetch(`${base}/languages`, { headers }),
    fetch(`${base}/git/trees/${encodeURIComponent(defaultBranch)}?recursive=1`, { headers }),
    fetch(`${base}/commits?per_page=6`, { headers }),
    fetch(`${base}/readme`, {
      headers: { ...headers, Accept: "application/vnd.github.raw+json" },
    }),
  ]);

  const rawLangs: Record<string, number> = langsRes.ok ? await langsRes.json() : {};
  const totalLangBytes = Object.values(rawLangs).reduce((acc, v) => acc + v, 0);
  const languages = Object.entries(rawLangs)
    .map(([name, bytes]) => ({
      name,
      bytes,
      percent: totalLangBytes > 0 ? Number(((bytes / totalLangBytes) * 100).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.bytes - a.bytes)
    .slice(0, 6);

  const treeData = treeRes.ok ? await treeRes.json() : { tree: [] };
  const blobs: GitTreeNode[] = Array.isArray(treeData.tree)
    ? treeData.tree.filter((n: GitTreeNode) => n.type === "blob")
    : [];

  const issues: RepoFileIssue[] = [];
  let hasLicense = false;
  let hasReadme = false;
  let hasLockOrManifest = false;

  for (const blob of blobs) {
    const lowerPath = blob.path.toLowerCase();
    const size = blob.size ?? 0;

    if (lowerPath.includes("license")) hasLicense = true;
    if (lowerPath.startsWith("readme")) hasReadme = true;
    if (
      [
        "package.json",
        "requirements.txt",
        "pyproject.toml",
        "cargo.toml",
        "go.mod",
        "pom.xml",
      ].some((m) => lowerPath.endsWith(m))
    ) {
      hasLockOrManifest = true;
    }

    if (size === 0 && !lowerPath.endsWith(".gitkeep")) {
      issues.push({
        id: `empty-${blob.path}`,
        path: blob.path,
        category: "damaged",
        severity: "warning",
        title: "Zero-Byte / Empty File",
        detail: "File ka size 0 bytes hai — incomplete ya empty placeholder ho sakti hai.",
        sizeBytes: size,
      });
    }

    if (size > 25 * 1024 * 1024) {
      issues.push({
        id: `large-${blob.path}`,
        path: blob.path,
        category: "damaged",
        severity: "warning",
        title: "Large Binary / Heavy Asset",
        detail: `File size ${(size / (1024 * 1024)).toFixed(1)} MB hai — repo clone aur git history heavy kar sakti hai.`,
        sizeBytes: size,
      });
    }

    if (
      (lowerPath === ".env" || lowerPath.endsWith("/.env") || lowerPath.endsWith(".pem") || lowerPath.endsWith(".key")) &&
      !lowerPath.includes("example") &&
      !lowerPath.includes("sample")
    ) {
      issues.push({
        id: `sec-${blob.path}`,
        path: blob.path,
        category: "security",
        severity: "critical",
        title: "Potential Secret / Key File",
        detail: "Repository mein sensitive key/env file maujood lagti hai.",
        sizeBytes: size,
      });
    }
  }

  if (!hasReadme) {
    issues.push({
      id: "hygiene-readme",
      path: "README.md",
      category: "hygiene",
      severity: "info",
      title: "README Missing",
      detail: "Setup aur usage samajhne ke liye README file nahi mili.",
    });
  }
  if (!hasLicense) {
    issues.push({
      id: "hygiene-license",
      path: "LICENSE",
      category: "hygiene",
      severity: "info",
      title: "LICENSE Missing",
      detail: "Open-source usage permissions clear karne ke liye LICENSE file nahi mili.",
    });
  }

  const configCandidates = blobs
    .filter((b) => /\.(json|ya?ml)$/i.test(b.path) && (b.size ?? 0) < 500_000)
    .slice(0, 6);

  for (const cfg of configCandidates) {
    try {
      const rawUrl = `https://raw.githubusercontent.com/${parsed.owner}/${parsed.repo}/${encodeURIComponent(
        defaultBranch
      )}/${cfg.path}`;
      const rawRes = await fetch(rawUrl);
      if (!rawRes.ok) continue;
      const text = await rawRes.text();

      if (cfg.path.toLowerCase().endsWith(".json")) {
        JSON.parse(text);
      } else if (/\.ya?ml$/i.test(cfg.path)) {
        const lines = text.split(/\r?\n/);
        lines.forEach((line, idx) => {
          if (/\t/.test(line) && !line.trim().startsWith("#")) {
            issues.push({
              id: `yaml-tab-${cfg.path}-${idx}`,
              path: cfg.path,
              category: "syntax",
              severity: "warning",
              title: "Tab Indentation in YAML",
              detail: `Line ${idx + 1} mein tab character mila — YAML parsers aksar error dete hain.`,
            });
          }
        });
      }
    } catch (err) {
      issues.push({
        id: `parse-${cfg.path}`,
        path: cfg.path,
        category: "syntax",
        severity: "critical",
        title: "Invalid / Damaged JSON Format",
        detail: err instanceof Error ? err.message : "JSON parse error.",
      });
    }
  }

  const stackTokens = preferredStackInput
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const matchedStack = languages
    .filter((l) =>
      stackTokens.some(
        (tok) =>
          l.name.toLowerCase().includes(tok) ||
          (tok === "react" && ["TypeScript", "JavaScript", "HTML"].includes(l.name)) ||
          (tok === "node" && ["JavaScript", "TypeScript"].includes(l.name))
      )
    )
    .map((l) => l.name);

  const daysSincePush = repoData.pushed_at
    ? Math.max(0, Math.floor((Date.now() - new Date(repoData.pushed_at).getTime()) / (1000 * 60 * 60 * 24)))
    : 365;

  let score = 50;
  if (hasReadme) score += 12;
  if (hasLicense) score += 8;
  if (hasLockOrManifest) score += 10;
  if (daysSincePush <= 30) score += 12;
  else if (daysSincePush <= 180) score += 6;
  if (matchedStack.length > 0) score += 8;
  const criticalCount = issues.filter((i) => i.severity === "critical").length;
  score -= criticalCount * 10;
  const usefulnessScore = Math.max(5, Math.min(99, score));

  const usefulnessVerdict =
    usefulnessScore >= 75
      ? "Highly Useful & Active"
      : usefulnessScore >= 50
      ? "Moderately Useful"
      : "Review Carefully Before Adopting";

  const commitsJson = commitsRes.ok ? await commitsRes.json() : [];
  const commits: CommitSummaryItem[] = Array.isArray(commitsJson)
    ? commitsJson.map((c: {
        sha: string;
        html_url?: string;
        commit?: { message?: string; author?: { name?: string; date?: string } };
      }) => ({
        sha: c.sha,
        shortSha: c.sha.slice(0, 7),
        message: (c.commit?.message || "").split("\n")[0],
        author: c.commit?.author?.name || "Unknown",
        date: c.commit?.author?.date || "",
        url: c.html_url || `${repoData.html_url}/commit/${c.sha}`,
      }))
    : [];

  let changedFiles: ChangedFileItem[] = [];
  if (commits.length > 0) {
    const detailRes = await fetch(`${base}/commits/${commits[0].sha}`, { headers });
    if (detailRes.ok) {
      const detailJson = await detailRes.json();
      if (Array.isArray(detailJson.files)) {
        changedFiles = detailJson.files.slice(0, 25).map(
          (f: {
            filename: string;
            status: string;
            additions: number;
            deletions: number;
            patch?: string;
          }) => ({
            filename: f.filename,
            status: f.status,
            additions: f.additions ?? 0,
            deletions: f.deletions ?? 0,
            patch: f.patch,
          })
        );
      }
    }
  }

  const readmeText = readmeRes.ok ? await readmeRes.text() : "";
  const readmeExcerpt = readmeText
    ? readmeText.replace(/[#`>*_-]/g, "").trim().slice(0, 420) + (readmeText.length > 420 ? "..." : "")
    : "README available nahi hai.";

  const repoSizeMb = Number(((repoData.size || 0) / 1024).toFixed(2));
  const estimatedCloneFootprintMb = Number((repoSizeMb * 1.35 + (hasLockOrManifest ? 120 : 25)).toFixed(1));

  return {
    fullName: repoData.full_name,
    description: repoData.description || "No description provided.",
    htmlUrl: repoData.html_url,
    defaultBranch,
    stars: repoData.stargazers_count ?? 0,
    forks: repoData.forks_count ?? 0,
    openIssues: repoData.open_issues_count ?? 0,
    pushedAt: repoData.pushed_at || new Date().toISOString(),
    licenseName: repoData.license?.name || "No License",
    topics: Array.isArray(repoData.topics) ? repoData.topics : [],
    repoSizeMb,
    estimatedCloneFootprintMb,
    usefulnessScore,
    usefulnessVerdict,
    matchedStack,
    languages,
    readmeExcerpt,
    issues,
    commits,
    changedFiles,
  };
}
