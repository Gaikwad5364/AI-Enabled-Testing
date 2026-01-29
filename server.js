/**
 * AI Testing Intelligence Platform - Cloud Server v4.1
 * 
 * ═══════════════════════════════════════════════════════════════════
 * ARCHITECTURE: AI ONLY FOR THINKING, NOT FOR READING
 * ═══════════════════════════════════════════════════════════════════
 * 
 * This server:
 * - Runs on Cloud Run (or locally)
 * - Uses provider-based service injection (NO direct GCP imports)
 * - Uses AI for reasoning on facts ONLY
 * 
 * CRITICAL: This file never imports GCP SDKs directly.
 * All cloud services are obtained through providers.
 */

import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';

// ═══════════════════════════════════════════════════════════════════
// PROVIDERS (Single source of truth for service selection)
// ═══════════════════════════════════════════════════════════════════
import { getStorageProvider, getStorageMode, isLocalMode } from './src/cloud/providers/StorageProvider.js';
import { getMetadataStore, getMetadataMode } from './src/cloud/providers/MetadataProvider.js';

// Orchestrator (receives services via injection)
import CloudAnalysisOrchestrator from './src/core/CloudAnalysisOrchestrator.js';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// ═══════════════════════════════════════════════════════════════════
// SERVICE INITIALIZATION (Provider-based)
// ═══════════════════════════════════════════════════════════════════
let storage = null;
let firestore = null;

async function initializeServices() {
  console.log('\n' + '═'.repeat(70));
  console.log('  AI TESTING INTELLIGENCE PLATFORM v4.1 - Trust & Reliability Layer');
  console.log('═'.repeat(70));
  console.log('\n  ARCHITECTURE: AI ONLY FOR THINKING, NOT FOR READING');
  console.log('');
  console.log('  Pipeline:');
  console.log('    Git Repos → Deterministic Extractors → Structured Facts');
  console.log('    → Storage → AI Reasoning (facts only) → Report');
  console.log('');
  console.log('  Token Optimization: ~90% reduction vs reading raw code');
  console.log('');
  console.log('  SAFETY GUARANTEES:');
  console.log('  ✅ Never modifies source code');
  console.log('  ✅ Never pushes commits');
  console.log('  ✅ Never creates pull requests');
  console.log('  ✅ Never deploys anything');
  console.log('');
  console.log('  RUNTIME MODE:');
  console.log(`  📍 Environment: ${isLocalMode() ? 'LOCAL (no GCP SDK loaded)' : 'CLOUD (GCP SDK active)'}`);
  console.log(`  📦 Storage: ${getStorageMode().toUpperCase()}`);
  console.log(`  🗃️  Metadata: ${getMetadataMode().toUpperCase()}`);
  console.log('═'.repeat(70) + '\n');

  // Initialize services via providers
  // GCP SDKs are ONLY loaded if USE_LOCAL_STORAGE !== 'true'
  storage = await getStorageProvider();
  firestore = await getMetadataStore();

  console.log('✅ Services initialized successfully\n');
}

// Active analyses
const activeAnalyses = new Map();

// ═══════════════════════════════════════════════════════════════════
// MIDDLEWARE
// ═══════════════════════════════════════════════════════════════════
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Request logging
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ═══════════════════════════════════════════════════════════════════
// HEALTH CHECK
// ═══════════════════════════════════════════════════════════════════
app.get('/api/health', (req, res) => {
  res.json({
    status: 'healthy',
    version: '4.1.0-trust-layer',
    architecture: 'ai-for-thinking-only',
    aiEnabled: !!process.env.OPENAI_API_KEY,
    runtimeMode: isLocalMode() ? 'local' : 'cloud',
    storageMode: getStorageMode(),
    metadataMode: getMetadataMode(),
    timestamp: new Date().toISOString(),
    safetyGuarantees: {
      neverModifiesCode: true,
      neverPushesCommits: true,
      neverCreatesPRs: true,
      neverDeploys: true
    }
  });
});

// ═══════════════════════════════════════════════════════════════════
// PROJECT ENDPOINTS
// ═══════════════════════════════════════════════════════════════════

// Create project
app.post('/api/projects', async (req, res) => {
  try {
    const { name, description } = req.body;
    const project = await firestore.createProject({ name, description });
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get project
app.get('/api/projects/:id', async (req, res) => {
  try {
    const project = await firestore.getProject(req.params.id);
    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }
    res.json(project);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Add repository to project
app.post('/api/projects/:id/repositories', async (req, res) => {
  try {
    const { name, type, url, localPath } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Repository name is required' });
    }

    const repo = await firestore.addRepository(req.params.id, {
      name,
      type: type || 'unknown',
      url,
      localPath,
      status: 'ready'
    });

    res.json(repo);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get repositories
app.get('/api/projects/:id/repositories', async (req, res) => {
  try {
    const repos = await firestore.getRepositories(req.params.id);
    res.json(repos);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ═══════════════════════════════════════════════════════════════════
// ANALYSIS ENDPOINTS
// ═══════════════════════════════════════════════════════════════════

// Start analysis
app.post('/api/projects/:id/analyze', async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: 'OPENAI_API_KEY not configured'
      });
    }

    const projectId = req.params.id;
    const project = await firestore.getProject(projectId);

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    const repos = await firestore.getRepositories(projectId);
    if (repos.length === 0) {
      return res.status(400).json({ error: 'Project has no repositories' });
    }

    const analysisId = uuidv4();

    // Initialize analysis state
    activeAnalyses.set(analysisId, {
      id: analysisId,
      projectId,
      status: 'running',
      progress: { phase: 0, phaseName: 'Initializing', status: 'pending', percentComplete: 0 },
      startTime: new Date().toISOString()
    });

    // Run analysis in background
    runAnalysis(analysisId, { ...project, projectId });

    res.json({
      analysisId,
      projectId,
      status: 'started',
      message: 'Analysis started. Architecture: AI for thinking only.'
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Quick start (create project + add repo + analyze in one call)
app.post('/api/analysis/start', async (req, res) => {
  try {
    const { repositories, projectName } = req.body;

    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ error: 'OPENAI_API_KEY not configured' });
    }

    if (!repositories || repositories.length === 0) {
      return res.status(400).json({ error: 'At least one repository is required' });
    }

    // Create project
    const project = await firestore.createProject({
      name: projectName || `Analysis ${new Date().toISOString()}`
    });

    // Add repositories
    for (const repo of repositories) {
      await firestore.addRepository(project.projectId, {
        name: repo.name || extractRepoName(repo.url || repo.localPath),
        type: repo.type || 'unknown',
        url: repo.url,
        localPath: repo.localPath,
        status: 'ready'
      });
    }

    const analysisId = uuidv4();

    activeAnalyses.set(analysisId, {
      id: analysisId,
      projectId: project.projectId,
      status: 'running',
      progress: { phase: 0, phaseName: 'Initializing', percentComplete: 0 },
      startTime: new Date().toISOString()
    });

    runAnalysis(analysisId, project);

    const isSingleRepo = repositories.length === 1;
    res.json({
      analysisId,
      projectId: project.projectId,
      repositoryCount: repositories.length,
      analysisMode: isSingleRepo ? 'single-repo' : 'multi-repo',
      status: 'started',
      message: isSingleRepo
        ? 'Single-repo analysis started. Cross-repo analysis disabled.'
        : 'Multi-repo analysis started. Cross-repo analysis enabled.'
    });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get analysis status
app.get('/api/analysis/status/:id', (req, res) => {
  const analysis = activeAnalyses.get(req.params.id);
  if (!analysis) {
    return res.status(404).json({ error: 'Analysis not found' });
  }
  res.json(analysis);
});

// Get analysis results
app.get('/api/analysis/results/:id', async (req, res) => {
  try {
    const analysis = activeAnalyses.get(req.params.id);

    if (analysis?.report) {
      return res.json(analysis.report);
    }

    // Try to get from storage
    if (analysis?.projectId) {
      const report = await storage.getReport(analysis.projectId);
      if (report) {
        return res.json(report);
      }
    }

    res.status(404).json({ error: 'Results not found' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Get analysis history
app.get('/api/projects/:id/analyses', async (req, res) => {
  try {
    const history = await firestore.getAnalysisHistory(req.params.id);
    res.json(history);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// ═══════════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════════

function extractRepoName(source) {
  if (!source) return 'unknown';
  const parts = source.split(/[/\\]/).filter(Boolean);
  let name = parts[parts.length - 1];
  return name.replace(/\.git$/, '');
}

async function runAnalysis(analysisId, project) {
  const analysis = activeAnalyses.get(analysisId);

  try {
    const config = {
      projectId: project.projectId,
      analysisId,
      aiConfig: {
        apiKey: process.env.OPENAI_API_KEY,
        model: process.env.OPENAI_MODEL
      },
      onProgress: (progress) => {
        analysis.progress = progress;
      }
    };

    // Inject services into orchestrator (NO GCP imports in orchestrator)
    const orchestrator = new CloudAnalysisOrchestrator(storage, firestore, config);
    const result = await orchestrator.analyze(project.projectId, project.repositories || []);

    analysis.status = 'complete';
    analysis.report = result.report;
    analysis.tokenUsage = result.aiUsage;
    analysis.endTime = new Date().toISOString();

  } catch (error) {
    console.error('Analysis failed:', error);
    analysis.status = 'failed';
    analysis.error = error.message;
    analysis.endTime = new Date().toISOString();
  }
}

// ═══════════════════════════════════════════════════════════════════
// STATIC FILES
// ═══════════════════════════════════════════════════════════════════
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
  } else {
    res.status(404).json({ error: 'Not found' });
  }
});

// ═══════════════════════════════════════════════════════════════════
// ERROR HANDLING
// ═══════════════════════════════════════════════════════════════════
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// ═══════════════════════════════════════════════════════════════════
// START SERVER
// ═══════════════════════════════════════════════════════════════════
async function startServer() {
  await initializeServices();

  app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(`📦 Storage: ${getStorageMode().toUpperCase()}`);
    console.log(`🗃️  Metadata: ${getMetadataMode().toUpperCase()}`);
    console.log(`🔑 AI: ${process.env.OPENAI_API_KEY ? 'Configured' : 'NOT CONFIGURED'}\n`);
  });
}

startServer();

export default app;
