/**
 * Local Metadata Store
 * 
 * Pure in-memory + filesystem implementation.
 * ZERO Google Cloud imports.
 * Used when USE_LOCAL_STORAGE=true
 * 
 * This class is completely offline and requires:
 * - No GCP Project ID
 * - No Firestore credentials
 * - No network access
 */

import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

export class LocalMetadataStore {
    constructor(config = {}) {
        this.storagePath = config.storagePath || path.join(process.cwd(), 'local-storage', 'metadata');

        // In-memory cache for fast access
        this.cache = new Map();

        // Ensure directory exists
        if (!fs.existsSync(this.storagePath)) {
            fs.mkdirSync(this.storagePath, { recursive: true });
        }

        // Load existing data from disk
        this.loadFromDisk();

        console.log(`📁 LocalMetadataStore initialized at: ${this.storagePath}`);
    }

    /**
     * Load existing metadata from disk into cache
     */
    loadFromDisk() {
        const metadataFile = path.join(this.storagePath, 'metadata.json');

        if (fs.existsSync(metadataFile)) {
            try {
                const data = JSON.parse(fs.readFileSync(metadataFile, 'utf-8'));
                for (const [key, value] of Object.entries(data)) {
                    this.cache.set(key, value);
                }
                console.log(`📁 Loaded ${this.cache.size} metadata entries from disk`);
            } catch (error) {
                console.warn('⚠️ Could not load metadata from disk:', error.message);
            }
        }
    }

    /**
     * Persist cache to disk
     */
    saveToDisk() {
        const metadataFile = path.join(this.storagePath, 'metadata.json');
        const data = {};

        for (const [key, value] of this.cache) {
            data[key] = value;
        }

        fs.writeFileSync(metadataFile, JSON.stringify(data, null, 2));
    }

    // ═══════════════════════════════════════════════════════════════════
    // PROJECT OPERATIONS
    // ═══════════════════════════════════════════════════════════════════

    /**
     * Create a new project
     */
    async createProject(projectData) {
        const projectId = projectData.projectId || uuidv4();
        const project = {
            projectId,
            name: projectData.name || 'Untitled Project',
            description: projectData.description || '',
            repositories: [],
            products: [],
            status: 'created',
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            lastAnalysis: null,
            analysisCount: 0
        };

        this.cache.set(`projects/${projectId}`, project);
        this.saveToDisk();
        return project;
    }

    /**
     * Get project by ID
     */
    async getProject(projectId) {
        return this.cache.get(`projects/${projectId}`) || null;
    }

    /**
     * Update project
     */
    async updateProject(projectId, updates) {
        const existing = this.cache.get(`projects/${projectId}`) || {};
        const updated = {
            ...existing,
            ...updates,
            updatedAt: new Date().toISOString()
        };
        this.cache.set(`projects/${projectId}`, updated);
        this.saveToDisk();
    }

    /**
     * Add repository to project
     */
    async addRepository(projectId, repoData) {
        const repoId = repoData.id || uuidv4().substring(0, 8);
        const repo = {
            id: repoId,
            name: repoData.name,
            type: repoData.type || 'unknown',
            url: repoData.url || null,
            localPath: repoData.localPath || null,
            status: repoData.status || 'pending',
            addedAt: new Date().toISOString(),
            lastIndexed: null,
            fileCount: 0,
            factHash: null
        };

        this.cache.set(`projects/${projectId}/repositories/${repoId}`, repo);

        // Update project
        const project = this.cache.get(`projects/${projectId}`);
        if (project) {
            project.repositories = project.repositories || [];
            project.repositories.push(repoData.name);
            this.cache.set(`projects/${projectId}`, project);
        }

        this.saveToDisk();
        return repo;
    }

    /**
     * Get all repositories for a project
     */
    async getRepositories(projectId) {
        const repos = [];
        const prefix = `projects/${projectId}/repositories/`;

        for (const [key, value] of this.cache) {
            if (key.startsWith(prefix)) {
                repos.push(value);
            }
        }

        return repos;
    }

    // ═══════════════════════════════════════════════════════════════════
    // PRODUCT OPERATIONS
    // ═══════════════════════════════════════════════════════════════════

    /**
     * Store detected products
     */
    async storeProducts(projectId, products) {
        const productNames = [];

        for (const product of products) {
            const productId = product.type || product.name.toLowerCase().replace(/\s+/g, '-');
            const productData = {
                id: productId,
                name: product.name,
                type: product.type,
                description: product.description || '',
                roles: product.roles || [],
                contributingRepositories: product.contributingRepositories || [],
                confidence: product.confidence || 0,
                detectedAt: new Date().toISOString()
            };

            productNames.push(product.name);
            this.cache.set(`projects/${projectId}/products/${productId}`, productData);
        }

        // Update project
        const project = this.cache.get(`projects/${projectId}`);
        if (project) {
            project.products = productNames;
            this.cache.set(`projects/${projectId}`, project);
        }

        this.saveToDisk();
        return products;
    }

    /**
     * Get all products for a project
     */
    async getProducts(projectId) {
        const products = [];
        const prefix = `projects/${projectId}/products/`;

        for (const [key, value] of this.cache) {
            if (key.startsWith(prefix)) {
                products.push(value);
            }
        }

        return products;
    }

    // ═══════════════════════════════════════════════════════════════════
    // ANALYSIS OPERATIONS
    // ═══════════════════════════════════════════════════════════════════

    /**
     * Create analysis run record
     */
    async createAnalysisRun(projectId, analysisData) {
        const analysisId = analysisData.id || uuidv4();
        const analysis = {
            id: analysisId,
            projectId,
            status: 'pending',
            phase: 0,
            phaseName: 'Initializing',
            startedAt: new Date().toISOString(),
            completedAt: null,
            repositoryCount: analysisData.repositoryCount || 0,
            productsDetected: 0,
            issuesFound: { high: 0, medium: 0, low: 0 },
            scores: { security: 0, quality: 0, architecture: 0, performance: 0 },
            tokenUsage: { total: 0, prompt: 0, completion: 0 },
            costEstimate: 0,
            error: null
        };

        this.cache.set(`projects/${projectId}/analyses/${analysisId}`, analysis);

        // Update project
        const project = this.cache.get(`projects/${projectId}`);
        if (project) {
            project.lastAnalysis = new Date().toISOString();
            project.analysisCount = (project.analysisCount || 0) + 1;
            this.cache.set(`projects/${projectId}`, project);
        }

        this.saveToDisk();
        return analysis;
    }

    /**
     * Update analysis run
     */
    async updateAnalysisRun(projectId, analysisId, updates) {
        const existing = this.cache.get(`projects/${projectId}/analyses/${analysisId}`) || {};
        this.cache.set(`projects/${projectId}/analyses/${analysisId}`, { ...existing, ...updates });
        this.saveToDisk();
    }

    /**
     * Update analysis status (alias for compatibility)
     */
    async updateAnalysisStatus(projectId, analysisId, status, data = {}) {
        await this.updateAnalysisRun(projectId, analysisId, { status, ...data });
    }

    /**
     * Complete analysis run
     */
    async completeAnalysisRun(projectId, analysisId, results) {
        const updates = {
            status: 'completed',
            completedAt: new Date().toISOString(),
            productsDetected: results.productsDetected || 0,
            issuesFound: results.issuesFound || { high: 0, medium: 0, low: 0 },
            scores: results.scores || {},
            tokenUsage: results.tokenUsage || {},
            costEstimate: results.costEstimate || 0
        };

        const existing = this.cache.get(`projects/${projectId}/analyses/${analysisId}`) || {};
        this.cache.set(`projects/${projectId}/analyses/${analysisId}`, { ...existing, ...updates });
        this.saveToDisk();
    }

    /**
     * Fail analysis run
     */
    async failAnalysisRun(projectId, analysisId, error) {
        const updates = {
            status: 'failed',
            completedAt: new Date().toISOString(),
            error: error.message || error
        };

        const existing = this.cache.get(`projects/${projectId}/analyses/${analysisId}`) || {};
        this.cache.set(`projects/${projectId}/analyses/${analysisId}`, { ...existing, ...updates });
        this.saveToDisk();
    }

    /**
     * Get analysis run history
     */
    async getAnalysisHistory(projectId, limit = 10) {
        const analyses = [];
        const prefix = `projects/${projectId}/analyses/`;

        for (const [key, value] of this.cache) {
            if (key.startsWith(prefix)) {
                analyses.push(value);
            }
        }

        return analyses
            .sort((a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime())
            .slice(0, limit);
    }

    /**
     * Get latest analysis
     */
    async getLatestAnalysis(projectId) {
        const history = await this.getAnalysisHistory(projectId, 1);
        return history[0] || null;
    }

    /**
     * Clear all data (for testing)
     */
    async clearAll() {
        this.cache.clear();
        this.saveToDisk();
    }
}

export default LocalMetadataStore;
