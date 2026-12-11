# 🚀 RepoPulse 2027.1

**RepoPulse 2027.1** is a fast, static-first GitHub repository intelligence and developer auditing platform built with **Next.js 15**, **TypeScript**, and **Tailwind CSS**. Paste any public (or token-authenticated private) GitHub repository URL or `owner/repo` slug to instantly evaluate repository health, tech-stack compatibility, risky/damaged files, recent development activity, and AI-powered code insights — all directly in your browser with zero backend required.

🌐 **Live Demo:** [https://darkcode102.github.io/repopulse-2027-1/](https://darkcode102.github.io/repopulse-2027-1/)

---

## ✨ Key Features

### 1. 📊 Repository Health & Usefulness Score
* **Automated 0–100 Health Scoring:** Evaluates repository vitality using push recency, archive status, community traction (stars/forks), documentation presence, CI/Docker workflows, test suite signals, and file-risk penalties.
* **Actionable Verdict:** Categorizes repositories into **Strong & Active**, **Moderate / Needs Care**, or **Caution / Stale or Risky**.
* **Setup Readiness Checklist:** Automatically verifies `README`, open-source `License`, `.env.example` templates, `CI / Docker` workflows, and test suite coverage.

### 2. 🎯 Tech Stack & System Fit Checker
* **Custom Stack Matching:** Enter your target stack (e.g., `TypeScript, React` or `Python`) to scan repository languages, topics, and file paths for compatibility (`Strong Match`, `Partial Match`, or `Low Match`).

### 3. 🛡️ Damaged, Empty & Risky File Auditor
* **Recursive Tree Inspection:** Scans the repository file tree via the GitHub Git Trees API and flags:
  * **Secret / Risk Patterns:** Potential keys, certificates, credentials, or database dumps (`.pem`, `.p12`, `id_rsa`, `credentials.json`, `dump.sql`).
  * **Empty / Tiny Files:** `0-byte` files (excluding `.gitkeep`) that may indicate broken or incomplete commits.
  * **Large Files:** Files exceeding `2 MB` that cause repository bloat.
  * **Debug / Temp Artifacts:** OS junk and temporary files (`.DS_Store`, `Thumbs.db`, `.log`, `.bak`, `.tmp`).
* **Interactive Filtering:** Filter flagged files by risk category or search by file path and reason.

### 4. 🔄 Updates, Commits, Releases & Issues Feed
* **Recent Commits:** Displays the latest commits with short SHA links, commit messages, and authors.
* **Latest Releases:** Lists tagged releases and version titles with direct links to GitHub release notes.
* **Open Issues & PRs:** Surfaces active open issues and pull requests at a glance.

### 5. 🤖 Browser-Side LLM Copilot & Prompt Templates
* **One-Click Prompt Builder:** Generates structured context prompts for **Executive Summary & Fit**, **Bug & Security Audit**, or **Quick-Start Setup Guide**.
* **Direct API Integration:** Connect your own **Google Gemini** (`gemini-2.5-flash`) or **OpenAI-compatible** (`gpt-4o-mini`) API key directly from your browser session to generate instant AI analysis, or copy the prompt for any external LLM tool.

### 6. 💾 Exportable Reports & Local Scan History
* **One-Click Exports:** Download complete audit results as a formatted **Markdown (`.md`)** report or structured **JSON (`.json`)** file.
* **Recent Scan History:** Automatically remembers your last 8 scanned repositories in `localStorage` for quick re-scans.

---

## 🔒 Security & Privacy Architecture

* **100% Client-Side Execution:** Deployed as a static export (`output: "export"`) on GitHub Pages with no backend database or server logging.
* **Zero-Persistence Credentials:** Optional GitHub Personal Access Tokens and LLM API keys are held strictly in browser memory for the active session and are never stored in the repository or transmitted to third-party servers.

---

## 🗂️ Project Structure

```text
repopulse-2027-1/
├── .github/
│   └── workflows/          # GitHub Pages static build & deploy workflow
├── src/
│   ├── app/
│   │   ├── globals.css     # Tailwind CSS base styles
│   │   ├── layout.tsx      # Root layout & metadata
│   │   └── page.tsx        # Main dashboard UI & search controls
│   ├── components/
│   │   └── DamagedFilesAuditor.tsx  # Auditor tabs, LLM copilot, history & export UI
│   └── lib/
│       └── repoPulseAnalyzer.ts     # GitHub REST API client, scoring engine & prompt builder
├── next.config.ts          # Static export & GitHub Pages basePath configuration
├── package.json
└── README.md
