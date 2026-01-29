/**
 * Firestore Service
 * 
 * ═══════════════════════════════════════════════════════════════════
 * PURE CLOUD IMPLEMENTATION - NO LOCAL FALLBACK
 * ═══════════════════════════════════════════════════════════════════
 * 
 * This class ONLY runs on Google Cloud Platform.
 * If this class is instantiated, it is assumed to be running in cloud.
 * 
 * CRITICAL RULES:
 * - NO useLocalFallback
 * - NO conditional logic for local
 * - NO in-memory storage
 * - ONLY Firestore operations
 * 
 * Collections:
 * - projects/{projectId}
 * - projects/{projectId}/repositories/{repoId}
 * - projects/{projectId}/products/{productId}
 * - projects/{projectId}/analyses/{analysisId}
 */

import { Firestore, FieldValue } from '@google-cloud/firestore';
import { v4 as uuidv4 } from 'uuid';

export class FirestoreService {
    constructor(config = {}) {
        this.projectId = config.gcpProjectId || process.env.GCP_PROJECT_ID;

        // Initialize Firestore
        // In Cloud Run, credentials are automatic via service account
        this.db = new Firestore({
            projectId: this.projectId
        });

        console.log(`☁️  FirestoreService initialized: project=${this.projectId}`);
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

        await this.db.collection('projects').doc(projectId).set(project);
        return project;
    }

    /**
     * Get project by ID
     */
    async getProject(projectId) {
        const doc = await this.db.collection('projects').doc(projectId).get();
        return doc.exists ? doc.data() : null;
    }

    /**
     * Update project
     */
    async updateProject(projectId, updates) {
        const updateData = {
            ...updates,
            updatedAt: new Date().toISOString()
        };

        await this.db.collection('projects').doc(projectId).update(updateData);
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

        await this.db.collection('projects').doc(projectId)
            .collection('repositories').doc(repoId).set(repo);

        await this.db.collection('projects').doc(projectId).update({
            repositories: FieldValue.arrayUnion(repoData.name),
            updatedAt: new Date().toISOString()
        });

        return repo;
    }

    /**
     * Get all repositories for a project
     */
    async getRepositories(projectId) {
        const snapshot = await this.db.collection('projects').doc(projectId)
            .collection('repositories').get();

        return snapshot.docs.map(doc => doc.data());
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

            await this.db.collection('projects').doc(projectId)
                .collection('products').doc(productId).set(productData);
        }

        // Update project with product list
        await this.db.collection('projects').doc(projectId).update({
            products: productNames,
            updatedAt: new Date().toISOString()
        });

        return products;
    }

    /**
     * Get all products for a project
     */
    async getProducts(projectId) {
        const snapshot = await this.db.collection('projects').doc(projectId)
            .collection('products').get();

        return snapshot.docs.map(doc => doc.data());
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

        await this.db.collection('projects').doc(projectId)
            .collection('analyses').doc(analysisId).set(analysis);

        await this.db.collection('projects').doc(projectId).update({
            lastAnalysis: new Date().toISOString(),
            analysisCount: FieldValue.increment(1)
        });

        return analysis;
    }

    /**
     * Update analysis run
     */
    async updateAnalysisRun(projectId, analysisId, updates) {
        await this.db.collection('projects').doc(projectId)
            .collection('analyses').doc(analysisId).update(updates);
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

        await this.db.collection('projects').doc(projectId)
            .collection('analyses').doc(analysisId).update(updates);

        await this.db.collection('projects').doc(projectId).update({
            status: 'completed',
            updatedAt: new Date().toISOString()
        });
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

        await this.db.collection('projects').doc(projectId)
            .collection('analyses').doc(analysisId).update(updates);
    }

    /**
     * Get analysis run history
     */
    async getAnalysisHistory(projectId, limit = 10) {
        const snapshot = await this.db.collection('projects').doc(projectId)
            .collection('analyses')
            .orderBy('startedAt', 'desc')
            .limit(limit)
            .get();

        return snapshot.docs.map(doc => doc.data());
    }

    /**
     * Get latest analysis
     */
    async getLatestAnalysis(projectId) {
        const history = await this.getAnalysisHistory(projectId, 1);
        return history[0] || null;
    }
}

export default FirestoreService;
