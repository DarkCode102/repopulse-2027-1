export type IssueSeverity = "critical" | "warning" | "info";
export type IssueCategory = "damaged" | "syntax" | "security" | "hygiene";

export interface RepoFileIssue {
  id: string;
  path: string;
  category: IssueCategory;
  severity: IssueSeverity;
  title: string;
  detail: string;
  sizeBytes?: number;
}

export interface ChangedFileItem {
  filename: string;
  status: "added" | "modified" | "removed" | "renamed" | string;
  additions: number;
  deletions: number;
  patch?: string;
}

export interface CommitSummaryItem {
  sha: string;
  shortSha: string;
  message: string;
  author: string;
  date: string;
  url: string;
}

export interface SystemProfile {
  osLabel: string;
  cpuCores: number;
  ramGb: number;
  freeDiskGb: number;
}

export interface RepoAnalysisResult {
  fullName: string;
  description: string;
  htmlUrl: string;
  defaultBranch: string;
  stars: number;
  forks: number;
  openIssues: number;
  pushedAt: string;
  licenseName: string;
  topics: string[];
  repoSizeMb: number;
  estimatedCloneFootprintMb: number;
  usefulnessScore: number;
  usefulnessVerdict: string;
  matchedStack: string[];
  languages: { name: string; bytes: number; percent: number }[];
  readmeExcerpt: string;
  issues: RepoFileIssue[];
  commits: CommitSummaryItem[];
  changedFiles: ChangedFileItem[];
}

export type LlmProviderId = "gemini" | "openai" | "claude" | "ollama" | "custom";

export interface LlmConnectorConfig {
  provider: LlmProviderId;
  model: string;
  apiKey: string;
  endpoint: string;
  systemPrompt: string;
}
