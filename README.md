# AI Testing Intelligence Platform

> "Diagnose deeply. Explain clearly. Never auto-fix. Always respect product boundaries."

An AI-powered Testing Intelligence Platform specifically designed for **multi-product systems** — not single apps.

## 🎯 Core Objective

Help non-technical founders and early-stage teams understand:
- What is broken
- What is risky
- What will fail at scale
- What should be fixed next

## 🔑 Core Principles

This platform:
- ✅ Runs essential automated tests
- ✅ Organizes results by product and role
- ✅ Shows raw technical errors
- ✅ Translates them into business impact
- ✅ Recommends fixes

This platform **NEVER**:
- ❌ Modifies code automatically
- ❌ Pushes commits
- ❌ Creates PRs
- ❌ Deploys anything
- ❌ Claims production readiness
- ❌ Guarantees bug-free software

## 🏗️ Multi-Product Understanding

Modern startups often have:
- User-facing apps
- Partner dashboards
- Admin panels
- Internal tools
- Scanner/operational apps

All sharing the same backend, database, and authentication system.

This platform correctly identifies and tests each product separately.

## 🧪 Testing Phases

The platform runs tests in a mandatory order:

1. **Static Code Analysis** - Code quality, security vulnerabilities
2. **API Correctness Testing** - Response formats, error handling
3. **Integration Testing** - Component interactions
4. **Product Functional Testing** - Per-product critical paths
5. **Security Baseline** - Auth, permissions, data protection
6. **Performance Risk Analysis** - Scaling issues prediction
7. **Architecture Reasoning** - Structure and pattern analysis

## ❌ Explicitly Forbidden

- Penetration testing
- Fuzz testing
- Mutation testing
- Chaos testing
- Destructive testing

These are unsafe, noisy, or require human experts.

## 📄 Result Format

Every issue includes three layers:

### Layer 1 — Technical Truth
```
AssertionError: expected 200 but got 500
File: test_login.js
```

### Layer 2 — Human Explanation
> Login crashes under unexpected input.
> This may block onboarding during peak usage.

### Layer 3 — Recommendation
Suggested fix with best practice reference.
Never auto-fixes. Recommendations only.

## 🚀 Getting Started

### Installation

```bash
npm install
```

### Running the Platform

```bash
npm run dev
```

Then open http://localhost:3000 in your browser.

### Analyzing a Project

1. Enter a GitHub repository URL or local path
2. Click "Start Analysis"
3. Wait for all phases to complete
4. Review the structured report
5. Download as JSON or PDF

## 📊 Report Structure

- **Platform Overview** - Shared backend health, global risks
- **User App** - Functional issues, UX risks
- **Partner Dashboard** - Data exposure, workflow issues
- **Admin Panel** - High-risk operations, missing safeguards
- **Scanner App** - Latency, offline, validation risks
- **Overall Readiness** - What's safe, what must be fixed

## 🎯 Severity Levels

- 🔴 **High** — Breaks users, security, or launch
- 🟠 **Medium** — Scaling or reliability risk
- 🟢 **Low** — Maintainability or hygiene

## 📁 Project Structure

```
├── server.js                 # Main Express server
├── public/                   # Frontend assets
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── src/
│   ├── core/                 # Core detection & orchestration
│   │   ├── ProductBoundaryDetector.js
│   │   ├── RolePermissionMapper.js
│   │   └── AnalysisOrchestrator.js
│   ├── analyzers/            # Individual analyzers
│   │   ├── StaticCodeAnalyzer.js
│   │   ├── ApiCorrectnessAnalyzer.js
│   │   ├── SecurityBaselineAnalyzer.js
│   │   ├── PerformanceRiskAnalyzer.js
│   │   └── ArchitectureReasoner.js
│   ├── testers/              # Product-specific testers
│   │   └── ProductFlowTester.js
│   ├── reports/              # Report generation
│   │   └── ReportGenerator.js
│   └── api/                  # API routes
│       └── routes/
│           ├── analysis.js
│           ├── reports.js
│           └── projects.js
```

## 🛠️ API Endpoints

### Analysis
- `POST /api/analysis/start` - Start new analysis
- `GET /api/analysis/status/:id` - Get analysis status
- `GET /api/analysis/results/:id` - Get analysis results

### Reports
- `GET /api/reports/json/:id` - Download JSON report
- `GET /api/reports/pdf/:id` - Download PDF report

### Projects
- `POST /api/projects/validate` - Validate repository URL
- `POST /api/projects/validate-local` - Validate local path

## 📝 License

MIT

---

**Remember:** This platform is a diagnostics and intelligence tool only. It helps founders understand risks — it never modifies code.
