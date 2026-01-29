/**
 * Analysis API Routes - Multi-Repository Version
 * 
 * Endpoints for managing multi-repository project analysis.
 */

import express from 'express';
import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import ProjectManager from '../../core/ProjectManager.js';
import AnalysisOrchestrator from '../../core/AnalysisOrchestrator.js';
import ReportGenerator from '../../reports/ReportGenerator.js';

const router = express.Router();

// In-memory store for active analyses
const activeAnalyses = new Map();
const activeProjects = new Map();

// Make accessible globally
global.activeAnalyses = activeAnalyses;
global.activeProjects = activeProjects;

/**
 * POST /api/analysis/project/create
 * Create a new multi-repository project
 */
router.post('/project/create', async (req, res) => {
    try {
        const { name, description } = req.body;

        const project = new ProjectManager();
        await project.initialize();
        project.setMetadata(name || 'Untitled Project', description);
        await project.save();

        activeProjects.set(project.projectId, project);

        res.json({
            projectId: project.projectId,
            name: project.metadata.name,
            status: 'created',
            message: 'Project created. Add repositories using /api/analysis/project/:id/repo'
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/analysis/project/:id/repo
 * Add a repository to an existing project
 */
router.post('/project/:id/repo', async (req, res) => {
    try {
        const projectId = req.params.id;
        const { url, localPath, type, name } = req.body;

        if (!url && !localPath) {
            return res.status(400).json({
                error: 'Either url or localPath is required'
            });
        }

        let project = activeProjects.get(projectId);
        if (!project) {
            try {
                project = await ProjectManager.load(projectId);
                activeProjects.set(projectId, project);
            } catch {
                return res.status(404).json({ error: 'Project not found' });
            }
        }

        const repoInfo = await project.addRepository({
            url,
            localPath,
            type: type || 'unknown',
            name
        });

        await project.save();

        res.json({
            projectId,
            repository: repoInfo,
            totalRepositories: project.getRepositoryCount(),
            message: 'Repository added successfully'
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/analysis/project/:id
 * Get project details
 */
router.get('/project/:id', async (req, res) => {
    try {
        const projectId = req.params.id;

        let project = activeProjects.get(projectId);
        if (!project) {
            try {
                project = await ProjectManager.load(projectId);
                activeProjects.set(projectId, project);
            } catch {
                return res.status(404).json({ error: 'Project not found' });
            }
        }

        res.json({
            projectId: project.projectId,
            name: project.metadata.name,
            description: project.metadata.description,
            createdAt: project.metadata.createdAt,
            repositories: project.repositories,
            isReady: project.isReady()
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * POST /api/analysis/project/:id/analyze
 * Start analysis for a multi-repository project
 */
router.post('/project/:id/analyze', async (req, res) => {
    try {
        const projectId = req.params.id;

        // Validate OpenAI API key
        if (!process.env.OPENAI_API_KEY) {
            return res.status(500).json({
                error: 'OPENAI_API_KEY not configured. This platform requires AI reasoning capabilities.'
            });
        }

        let project = activeProjects.get(projectId);
        if (!project) {
            try {
                project = await ProjectManager.load(projectId);
                activeProjects.set(projectId, project);
            } catch {
                return res.status(404).json({ error: 'Project not found' });
            }
        }

        if (!project.isReady()) {
            return res.status(400).json({
                error: 'Project has no ready repositories. Add repositories first.'
            });
        }

        const analysisId = uuidv4();

        // Initialize analysis state
        activeAnalyses.set(analysisId, {
            id: analysisId,
            projectId: project.projectId,
            status: 'running',
            progress: { phase: 0, name: 'Initializing', status: 'pending' },
            startTime: new Date().toISOString(),
            repositories: project.repositories.map(r => ({ name: r.name, type: r.type })),
            results: null,
            error: null
        });

        // Start analysis in background
        runMultiRepoAnalysis(analysisId, project);

        res.json({
            analysisId,
            projectId: project.projectId,
            repositories: project.repositories.length,
            status: 'started',
            message: 'Multi-repository AI-powered analysis initiated. This may take several minutes.'
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Background multi-repo analysis runner
 */
async function runMultiRepoAnalysis(analysisId, project) {
    const analysis = activeAnalyses.get(analysisId);

    try {
        const config = {
            apiKey: process.env.OPENAI_API_KEY,
            model: process.env.OPENAI_MODEL || 'gpt-4-turbo-preview',
            onProgress: (progress) => {
                analysis.progress = progress;
            }
        };

        const orchestrator = new AnalysisOrchestrator(config);
        const results = await orchestrator.analyzeProject(project);

        // Generate report
        const generator = new ReportGenerator(results, {
            ...config,
            analysisId
        });
        const report = generator.generateJSON();

        // Store results
        analysis.status = 'complete';
        analysis.results = results;
        analysis.report = report;
        analysis.endTime = new Date().toISOString();

        // Persist to file
        const resultsDir = path.join(process.cwd(), 'results');
        fs.mkdirSync(resultsDir, { recursive: true });
        fs.writeFileSync(
            path.join(resultsDir, `${analysisId}.json`),
            JSON.stringify(report, null, 2)
        );

    } catch (error) {
        analysis.status = 'failed';
        analysis.error = error.message;
        analysis.endTime = new Date().toISOString();
        console.error(`Analysis ${analysisId} failed:`, error);
    }
}

/**
 * POST /api/analysis/start
 * Legacy: Start analysis with inline repository definitions
 */
router.post('/start', async (req, res) => {
    try {
        const { repositories, repoUrl, localPath, projectName } = req.body;

        // Validate OpenAI API key
        if (!process.env.OPENAI_API_KEY) {
            return res.status(500).json({
                error: 'OPENAI_API_KEY not configured. This platform requires AI reasoning capabilities.'
            });
        }

        // Support both single repo (legacy) and multi-repo
        const repoList = repositories || [];

        if (repoUrl) {
            repoList.push({ url: repoUrl, type: 'unknown' });
        }
        if (localPath) {
            repoList.push({ localPath, type: 'unknown' });
        }

        if (repoList.length === 0) {
            return res.status(400).json({
                error: 'Either repositories array, repoUrl, or localPath is required'
            });
        }

        // Create project
        const project = new ProjectManager();
        await project.initialize();
        project.setMetadata(projectName || 'Inline Analysis Project', `Analysis with ${repoList.length} repositories`);

        // Add all repositories
        for (const repo of repoList) {
            try {
                await project.addRepository(repo);
            } catch (error) {
                return res.status(400).json({
                    error: `Failed to add repository: ${error.message}`
                });
            }
        }

        await project.save();
        activeProjects.set(project.projectId, project);

        const analysisId = uuidv4();

        // Initialize analysis state
        activeAnalyses.set(analysisId, {
            id: analysisId,
            projectId: project.projectId,
            status: 'running',
            progress: { phase: 0, name: 'Initializing', status: 'pending' },
            startTime: new Date().toISOString(),
            repositories: project.repositories.map(r => ({ name: r.name, type: r.type })),
            results: null,
            error: null
        });

        // Start analysis
        runMultiRepoAnalysis(analysisId, project);

        res.json({
            analysisId,
            projectId: project.projectId,
            repositories: project.repositories.length,
            status: 'started',
            message: `Analysis initiated for ${project.repositories.length} repository(ies). This may take several minutes.`
        });

    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * GET /api/analysis/status/:id
 * Get analysis status
 */
router.get('/status/:id', (req, res) => {
    const analysisId = req.params.id;
    const analysis = activeAnalyses.get(analysisId);

    if (!analysis) {
        return res.status(404).json({ error: 'Analysis not found' });
    }

    res.json({
        id: analysis.id,
        projectId: analysis.projectId,
        status: analysis.status,
        progress: analysis.progress,
        repositories: analysis.repositories,
        startTime: analysis.startTime,
        endTime: analysis.endTime,
        error: analysis.error
    });
});

/**
 * GET /api/analysis/results/:id
 * Get analysis results
 */
router.get('/results/:id', (req, res) => {
    const analysisId = req.params.id;
    const analysis = activeAnalyses.get(analysisId);

    if (!analysis) {
        // Try loading from file
        const resultsPath = path.join(process.cwd(), 'results', `${analysisId}.json`);
        if (fs.existsSync(resultsPath)) {
            const report = JSON.parse(fs.readFileSync(resultsPath, 'utf-8'));
            return res.json(report);
        }
        return res.status(404).json({ error: 'Analysis not found' });
    }

    if (analysis.status !== 'complete') {
        return res.status(400).json({
            error: 'Analysis not complete',
            status: analysis.status,
            progress: analysis.progress
        });
    }

    res.json(analysis.report);
});

/**
 * GET /api/analysis/list
 * List all analyses
 */
router.get('/list', (req, res) => {
    const analyses = [];

    for (const [id, analysis] of activeAnalyses) {
        analyses.push({
            id,
            projectId: analysis.projectId,
            status: analysis.status,
            progress: analysis.progress,
            repositories: analysis.repositories,
            startTime: analysis.startTime,
            endTime: analysis.endTime
        });
    }

    analyses.reverse();

    res.json({ analyses });
});

export default router;
