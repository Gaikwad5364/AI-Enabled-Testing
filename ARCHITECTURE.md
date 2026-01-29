# AI Testing Intelligence Platform - Architecture (v4.1)

## Trust & Reliability Layer Compliant

This document describes the v4.1 Cloud Architecture with the **Trust & Reliability Layer** - a foundational quality system that ensures schema stability, confidence propagation, and founder trust protection.

---

## 🎯 Core Principle (NON-NEGOTIABLE)

**AI must never read raw source code directly.**
**Conclusions must never overstate certainty.**

The system follows this deterministic flow:

```
Git Repositories
     ↓
Deterministic Extractors (NO AI)
     ↓
[SCHEMA VALIDATION] ← Invalid facts REJECTED
     ↓
Validated Facts (with confidence scores)
     ↓
Store in GCS
     ↓
AI Reasoning (on facts with confidence)
     ↓
Founder-Readable Report (with confidence labels)
```

---

## 🔒 Trust & Reliability Layer

The Trust & Reliability Layer is a **foundational quality system** that ensures:

### 1. Schema Stability
- All facts conform to centralized, versioned schemas
- Runtime validation rejects invalid facts before storage
- Schema drift is impossible

### 2. Confidence Propagation
- Every fact has a numeric confidence score (0.0-1.0)
- Confidence flows from extractors → facts → AI → report
- AI respects fact confidence when reasoning

### 3. Founder Trust Protection
- Low-confidence findings are clearly labeled
- Verified vs Inferred findings are distinguished
- Uncertainty is never hidden

---

## 📁 Directory Structure

```
src/
├── schemas/
│   └── facts/
│       ├── index.js          # Central schema definitions
│       ├── validator.js       # Runtime schema validation
│       └── builder.js         # Fact builder utility
│
├── extractors/
│   ├── APIFactExtractor.js     # Schema-compliant endpoint extraction
│   ├── AuthFactExtractor.js    # Schema-compliant auth extraction
│   ├── StaticFactExtractor.js  # Schema-compliant static analysis
│   └── CrossRepoFactExtractor.js # Schema-compliant cross-repo extraction
│
├── ai/
│   └── AICloudReasoningEngine.js  # AI reasoning with confidence propagation
│
├── core/
│   └── CloudAnalysisOrchestrator.js  # Pipeline with validation
│
├── reports/
│   └── CloudReportGenerator.js  # Reports with confidence display
│
└── cloud/
    ├── GCPStorageService.js    # GCS for facts & reports
    └── FirestoreService.js      # Firestore for metadata
```

---

## 📊 Fact Schema System

### Schema Version
All facts use schema version `1.0.0`.

### Base Fact Structure (MANDATORY)

Every fact MUST have this structure:

```javascript
{
  "factType": "endpoint",           // REQUIRED: Type discriminator
  "schemaVersion": "1.0.0",         // REQUIRED: Schema version
  
  "confidence": 0.92,               // REQUIRED: Numeric 0.0-1.0
  "confidenceReason": "Detected via AST route definition",  // REQUIRED
  "extractionMethod": "ast",        // REQUIRED: How it was detected
  
  "source": {                       // REQUIRED: Where it came from
    "repository": "backend-api",
    "file": "routes/admin.js",
    "line": 42
  },
  
  "data": {                         // REQUIRED: Domain-specific fields
    // Actual fact data here
  }
}
```

### Fact Types

| Fact Type | Description |
|-----------|-------------|
| `endpoint` | API endpoint definition |
| `auth_rule` | Authentication pattern |
| `db_action` | Database operation |
| `dependency` | Package dependency |
| `product_candidate` | Inferred product |
| `cross_repo_relation` | Cross-repo relationship |
| `static_issue` | Security/quality issue |
| `middleware` | Middleware definition |
| `role_definition` | Role definition |
| `token_handling` | Token operation |
| `config` | Configuration setting |

### Extraction Methods & Confidence Ranges

| Method | Confidence Range | Description |
|--------|------------------|-------------|
| `ast` | 0.90 - 0.95 | Abstract Syntax Tree parsing |
| `config` | 0.85 - 0.90 | Config file parsing (package.json, etc.) |
| `import` | 0.80 - 0.85 | Import/dependency analysis |
| `pattern` | 0.70 - 0.80 | Known pattern matching |
| `regex` | 0.65 - 0.75 | Regular expression matching |
| `heuristic` | 0.40 - 0.60 | Heuristic inference |
| `cross-repo` | 0.30 - 0.50 | Cross-repository assumption |

---

## 🛡️ Runtime Validation

Before any fact is stored in GCS or passed to AI:

```javascript
const validator = new FactValidator({ strictMode: true });
const result = validator.validate(fact);

if (!result.isValid) {
  // Fact is REJECTED - logged and discarded
  console.error('Invalid fact:', result.errors);
  continue;
}

// Only valid facts reach storage and AI
```

### Validation Rules

1. `factType` must be a valid type
2. `schemaVersion` must match current version
3. `confidence` must be a number between 0 and 1
4. `confidenceReason` must be at least 10 characters
5. `extractionMethod` must be a valid method
6. `source.repository` is required
7. `data` must be a non-empty object
8. Type-specific fields are validated

---

## 🧠 AI Reasoning Rules

The AI Reasoning Engine MUST:

1. **Receive confidence with every fact**
```javascript
{
  endpoint: "DELETE /admin/user/:id",
  confidence: 0.62,
  confidenceReason: "Detected via regex, not AST"
}
```

2. **Respect confidence when reasoning**
- Low-confidence facts → low-confidence conclusions
- Cannot claim certainty when facts are uncertain

3. **Include verification level in outputs**
```javascript
{
  "verificationLevel": "verified" | "inferred",
  "confidence": 0.74,
  "confidenceReason": "Based on medium-confidence auth facts"
}
```

4. **Never overstate conclusions**
- Use "may", "possibly", "appears to" for low confidence
- Include uncertainty caveats

---

## 📄 Report Structure

### Trust Statement (NEW - MANDATORY)
Every report includes a Trust Statement:

```javascript
{
  "trustStatement": {
    "statement": "This analysis contains X high-confidence findings...",
    "confidenceOverview": {
      "averageConfidence": 0.75,
      "highConfidenceFindings": 12,
      "lowConfidenceFindings": 3
    },
    "verifiedFindings": [...],
    "inferredFindings": [...],
    "founderGuidance": [...]
  }
}
```

### Confidence Labels (MANDATORY)
Every finding displays confidence:

| Label | Range | Emoji | Meaning |
|-------|-------|-------|---------|
| High | ≥ 80% | 🟢 | Can be acted upon with confidence |
| Medium | 50-79% | 🟡 | Verify if critical before acting |
| Low | < 50% | 🔴 | MUST be verified before action |

### Verification Section (NEW - MANDATORY)
Low-confidence findings are prominently displayed:

```javascript
{
  "requiresVerification": {
    "warning": "⚠️ The following findings require verification...",
    "totalRequiringVerification": 5,
    "findings": [...],
    "guidance": [...]
  }
}
```

---

## 🔐 Safety Guarantees

| Guarantee | Status |
|-----------|--------|
| Never modifies source code | ✅ |
| Never pushes commits | ✅ |
| Never creates PRs | ✅ |
| Never deploys anything | ✅ |
| Read-only analysis only | ✅ |
| **Never fabricates certainty** | ✅ |
| **Always shows confidence** | ✅ |
| **Rejects invalid facts** | ✅ |

---

## 🚀 GCP Services

| Service | Purpose |
|---------|---------|
| **Cloud Run** | Hosts backend (only compute) |
| **Cloud Storage (GCS)** | Stores facts, summaries, reports |
| **Firestore** | Stores metadata, relationships, history |

### What We DON'T Use
- ❌ Kubernetes / GKE
- ❌ Compute Engine VMs
- ❌ Vertex AI pipelines
- ❌ GPUs
- ❌ BigQuery

---

## 💰 Cost Optimization

### Token Management
- Facts are chunked and summarized before AI
- Summary-level reasoning reduces token usage
- Incremental re-analysis supported

### Target Costs
- Under ₹1000-₹1500/month for internal use
- Per-analysis API cost optimized

---

## 📋 API Endpoints

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/health` | GET | Health check |
| `/api/projects/:id/analyze` | POST | Start analysis |
| `/api/projects/:id/status` | GET | Get analysis status |
| `/api/projects/:id/reports/:analysisId` | GET | Get report |
| `/api/projects/:id/facts/:analysisId` | GET | Get facts |

---

## 🔄 Pipeline Flow

```
1. User submits repositories
   ↓
2. Deterministic Extractors run (NO AI)
   ↓
3. Facts validated against schemas
   ↓ VALID facts only
4. Facts stored in GCS with confidence
   ↓
5. AI reasons on facts (sees confidence)
   ↓
6. AI outputs include verification levels
   ↓
7. Report generated with confidence display
   ↓
8. Report includes Trust Statement
```

---

## ✅ Compliance Checklist

| Requirement | Status |
|-------------|--------|
| Central fact schemas | ✅ `src/schemas/facts/index.js` |
| Runtime validation | ✅ `src/schemas/facts/validator.js` |
| Numeric confidence on all facts | ✅ All extractors |
| Confidence propagation to AI | ✅ `AICloudReasoningEngine.js` |
| Verified vs Inferred distinction | ✅ All AI outputs |
| Confidence display in reports | ✅ `CloudReportGenerator.js` |
| Trust Statement in reports | ✅ `CloudReportGenerator.js` |
| Verification section in reports | ✅ `CloudReportGenerator.js` |
| Invalid fact rejection | ✅ `CloudAnalysisOrchestrator.js` |

---

## 🎯 End Result

After this implementation:

- ✅ Facts are schema-locked
- ✅ Confidence is numeric and traceable
- ✅ AI reasoning is bounded by evidence
- ✅ Reports are honest and transparent
- ✅ Founders can trust what they read
- ✅ Developers can verify uncertain areas

This transforms the platform from "Smart tool" into **"Trustworthy engineering advisor."**
