/**
 * Analysis Orchestrator v3 - Multi-Repository Support
 * 
 * Coordinates all phases with UNIFIED cross-repo reasoning.
 * 
 * KEY CHANGES FROM v2:
 * 1. Accepts a PROJECT (multiple repos) not a single repo
 * 2. All indexing happens BEFORE product detection
 * 3. Product detection sees ALL repos at once
 * 4. Testing respects cross-repo product boundaries
 * 
 * PHASE ORDER (strict):
 * 0. Project Initialization (collect all repos)
 * 1. Unified Indexing (index ALL repos together)
 * 2. Product Boundary Detection (AI across all repos)
 * 3. Role & Permission Mapping (AI across all repos)
 * 4. Static Analysis (per-repo, results merged)
 * 5. API Correctness Analysis (AI)
 * 6. Product Flow Testing (AI) - per logical product, may span repos
 * 7. Security Baseline (AI)
 * 8. Performance Risk Analysis (AI)
 * 9. Architecture Reasoning (AI)
 */

import fs from 'fs';
import path from 'path';

import ProjectManager from './ProjectManager.js';
import AIProductBoundaryDetector from './ProductBoundaryDetector.js';
import AIRolePermissionMapper from './RolePermissionMapper.js';
import AIStaticAnalyzer from '../analyzers/StaticCodeAnalyzer.js';
import AIApiAnalyzer from '../analyzers/ApiCorrectnessAnalyzer.js';
import AISecurityAnalyzer from '../analyzers/SecurityBaselineAnalyzer.js';
import AIPerformanceAnalyzer from '../analyzers/PerformanceRiskAnalyzer.js';
import AIArchitectureReasoner from '../analyzers/ArchitectureReasoner.js';
import AIProductFlowTester from '../testers/ProductFlowTester.js';

export class AnalysisOrchestrator {
    constructor(config = {}) {
        this.config = config;
        this.results = {
            meta: {
                startTime: null,
                endTime: null,
                status: 'pending',
                projectId: null,
                repositories: [],
                errorPhase: null,
                errorMessage: null
            },
            phases: {},
            summary: null
        };
        this.progressCallback = config.onProgress || (() => { });
    }

    /**
     * Main orchestration method - accepts PROJECT, not single repo
     */
    async analyzeProject(project) {
        this.results.meta.startTime = new Date().toISOString();
        this.results.meta.projectId = project.projectId;
        this.results.meta.repositories = project.getRepositoryPaths();

        try {
            // Validate project is ready
            if (!project.isReady()) {
                throw new Error('Project has no ready repositories');
            }

            const repositories = project.getRepositoryPaths();
            console.log(`\n${'═'.repeat(70)}`);
            console.log(`  MULTI-REPOSITORY ANALYSIS: ${repositories.length} repositories`);
            console.log(`${'═'.repeat(70)}`);
            repositories.forEach(r => console.log(`  📁 ${r.name} (${r.type})`));
            console.log(`${'═'.repeat(70)}\n`);

            // ═══════════════════════════════════════════════════════════════════
            // PHASE 1: Product Boundary Detection (AI across ALL repos)
            // CRITICAL: Uses UNIFIED index, sees ALL repos simultaneously
            // ═══════════════════════════════════════════════════════════════════
            this.updateProgress(1, 'Unified Product Boundary Detection', 'in-progress');

            const productDetector = new AIProductBoundaryDetector(repositories, this.config);
            this.results.phases.productDiscovery = await productDetector.detect();

            // Validate: We MUST have products to continue
            if (!this.results.phases.productDiscovery.products?.length) {
                throw new HaltingError('Product detection failed: No products identified across repositories', 1);
            }

            // Store unified index for reuse
            const unifiedIndex = this.results.phases.productDiscovery.unifiedIndex;

            this.updateProgress(1, 'Unified Product Boundary Detection', 'complete');
            const products = this.results.phases.productDiscovery.products;

            // ═══════════════════════════════════════════════════════════════════
            // PHASE 2: Role & Permission Mapping (AI across all repos)
            // Uses unified index, sees auth from all repos
            // ═══════════════════════════════════════════════════════════════════
            this.updateProgress(2, 'Cross-Repo Role & Permission Mapping', 'in-progress');

            const roleMapper = new AIRolePermissionMapper(unifiedIndex, products, this.config);
            this.results.phases.roleMapping = await roleMapper.map();

            this.updateProgress(2, 'Cross-Repo Role & Permission Mapping', 'complete');
            const roleMapping = this.results.phases.roleMapping;

            // ═══════════════════════════════════════════════════════════════════
            // PHASE 3: Static Analysis (across all repos)
            // ═══════════════════════════════════════════════════════════════════
            this.updateProgress(3, 'Multi-Repo Static Code Analysis', 'in-progress');

            const staticAnalyzer = new AIStaticAnalyzer(unifiedIndex, products, roleMapping, this.config);
            this.results.phases.staticAnalysis = await staticAnalyzer.analyze();

            this.updateProgress(3, 'Multi-Repo Static Code Analysis', 'complete');

            // ═══════════════════════════════════════════════════════════════════
            // PHASE 4: API Correctness Analysis (AI)
            // ═══════════════════════════════════════════════════════════════════
            this.updateProgress(4, 'Cross-Repo API Correctness Analysis', 'in-progress');

            const apiAnalyzer = new AIApiAnalyzer(unifiedIndex, products, roleMapping, this.config);
            this.results.phases.apiAnalysis = await apiAnalyzer.analyze();

            this.updateProgress(4, 'Cross-Repo API Correctness Analysis', 'complete');

            // ═══════════════════════════════════════════════════════════════════
            // PHASE 5: Product Flow Testing (AI) - Per LOGICAL Product
            // Products may span multiple repos
            // ═══════════════════════════════════════════════════════════════════
            this.updateProgress(5, 'Multi-Repo Product Flow Testing', 'in-progress');

            const flowTester = new AIProductFlowTester(unifiedIndex, products, roleMapping, this.config);
            this.results.phases.flowTesting = await flowTester.test();

            this.updateProgress(5, 'Multi-Repo Product Flow Testing', 'complete');

            // ═══════════════════════════════════════════════════════════════════
            // PHASE 6: Security Baseline (AI)
            // ═══════════════════════════════════════════════════════════════════
            this.updateProgress(6, 'Cross-Repo Security Baseline Analysis', 'in-progress');

            const securityAnalyzer = new AISecurityAnalyzer(unifiedIndex, products, roleMapping, this.config);
            this.results.phases.securityBaseline = await securityAnalyzer.analyze();

            this.updateProgress(6, 'Cross-Repo Security Baseline Analysis', 'complete');

            // ═══════════════════════════════════════════════════════════════════
            // PHASE 7: Performance Risk Analysis (AI)
            // ═══════════════════════════════════════════════════════════════════
            this.updateProgress(7, 'Multi-Repo Performance Risk Analysis', 'in-progress');

            const perfAnalyzer = new AIPerformanceAnalyzer(unifiedIndex, products, this.config);
            this.results.phases.performanceRisk = await perfAnalyzer.analyze();

            this.updateProgress(7, 'Multi-Repo Performance Risk Analysis', 'complete');

            // ═══════════════════════════════════════════════════════════════════
            // PHASE 8: Architecture Reasoning (AI)
            // ═══════════════════════════════════════════════════════════════════
            this.updateProgress(8, 'Cross-Repo Architecture Reasoning', 'in-progress');

            const archReasoner = new AIArchitectureReasoner(unifiedIndex, products, roleMapping, this.config);
            this.results.phases.architecture = await archReasoner.analyze();

            this.updateProgress(8, 'Cross-Repo Architecture Reasoning', 'complete');

            // ═══════════════════════════════════════════════════════════════════
            // SUMMARY GENERATION
            // ═══════════════════════════════════════════════════════════════════
            this.results.summary = this.generateSummary();
            this.results.meta.status = 'complete';
            this.results.meta.endTime = new Date().toISOString();

            return this.results;

        } catch (error) {
            if (error instanceof HaltingError) {
                this.results.meta.status = 'halted';
                this.results.meta.errorPhase = error.phase;
                this.results.meta.errorMessage = error.message;
                this.results.meta.haltReason = error.reason;
            } else {
                this.results.meta.status = 'failed';
                this.results.meta.errorMessage = error.message;
                console.error('Analysis error:', error);
            }

            this.results.meta.endTime = new Date().toISOString();

            if (this.results.phases.productDiscovery) {
                this.results.summary = this.generateSummary();
            }

            throw error;
        }
    }

    /**
     * Legacy method for single repo (creates project internally)
     */
    async analyze(repoPath) {
        const project = new ProjectManager();
        await project.initialize();
        await project.addRepository({
            localPath: repoPath,
            type: 'unknown'
        });
        return this.analyzeProject(project);
    }

    /**
     * Update progress and notify callback
     */
    updateProgress(phase, name, status) {
        const progress = {
            phase,
            name,
            status,
            totalPhases: 8,
            percentComplete: Math.round((phase / 8) * 100)
        };

        console.log(`[${phase}/8] ${name}: ${status}`);
        this.progressCallback(progress);
    }

    /**
     * Generate comprehensive summary
     */
    generateSummary() {
        const summary = {
            // Project info
            project: {
                repositories: this.results.meta.repositories,
                totalRepos: this.results.meta.repositories.length
            },

            // Products identified (may span repos)
            products: this.results.phases.productDiscovery?.products?.map(p => ({
                name: p.name,
                type: p.type,
                roles: p.roles,
                contributingRepositories: p.contributingRepositories,
                confidence: p.confidence
            })) || [],

            // Cross-repo relationships
            crossRepoRelationships: this.results.phases.productDiscovery?.crossRepoRelationships || [],

            // Repository mapping
            repositoryMapping: this.results.phases.productDiscovery?.repositoryMapping || {},

            // Overall scores
            scores: this.calculateScores(),

            // Issue counts by severity
            issueCounts: this.countIssues(),

            // Critical issues
            criticalIssues: this.getCriticalIssues(),

            // Warnings
            warnings: this.getTopWarnings(),

            // Recommendations
            recommendations: this.getPrioritizedRecommendations(),

            // Readiness
            readinessLevel: this.assessReadiness(),

            // AI reasoning summaries
            aiReasoningSummary: this.compileAIReasonings()
        };

        return summary;
    }

    /**
     * Calculate overall scores
     */
    calculateScores() {
        const scores = {
            security: this.results.phases.securityBaseline?.overallScore || 50,
            codeQuality: 100 - (this.results.phases.staticAnalysis?.summary?.byCategory?.quality || 0) * 5,
            architecture: 100 - (this.results.phases.architecture?.concerns?.length || 0) * 10,
            performance: 100 - (this.results.phases.performanceRisk?.risks?.length || 0) * 8
        };

        for (const key of Object.keys(scores)) {
            scores[key] = Math.max(0, Math.min(100, scores[key]));
        }

        return scores;
    }

    /**
     * Count all issues by severity
     */
    countIssues() {
        const counts = { High: 0, Medium: 0, Low: 0 };

        const staticBySev = this.results.phases.staticAnalysis?.bySeverity || {};
        counts.High += staticBySev.High?.length || 0;
        counts.Medium += staticBySev.Medium?.length || 0;
        counts.Low += staticBySev.Low?.length || 0;

        const apiBySev = this.results.phases.apiAnalysis?.summary?.bySeverity || {};
        counts.High += apiBySev.high || 0;
        counts.Medium += apiBySev.medium || 0;
        counts.Low += apiBySev.low || 0;

        for (const finding of this.results.phases.securityBaseline?.findings || []) {
            const level = finding.severity?.level || finding.severity || 'Medium';
            counts[level] = (counts[level] || 0) + 1;
        }

        for (const risk of this.results.phases.performanceRisk?.risks || []) {
            const level = risk.severity?.level || risk.severity || 'Medium';
            counts[level] = (counts[level] || 0) + 1;
        }

        return counts;
    }

    /**
     * Get critical issues
     */
    getCriticalIssues() {
        const critical = [];

        for (const finding of this.results.phases.securityBaseline?.findings || []) {
            if ((finding.severity?.level || finding.severity) === 'High') {
                critical.push({ source: 'security', ...finding });
            }
        }

        for (const issue of this.results.phases.staticAnalysis?.bySeverity?.High || []) {
            critical.push({ source: 'static-analysis', ...issue });
        }

        return critical.slice(0, 10);
    }

    /**
     * Get top warnings
     */
    getTopWarnings() {
        const warnings = [];
        for (const issue of this.results.phases.staticAnalysis?.bySeverity?.Medium || []) {
            warnings.push({ source: 'static-analysis', ...issue });
        }
        return warnings.slice(0, 15);
    }

    /**
     * Get prioritized recommendations
     */
    getPrioritizedRecommendations() {
        const recs = [];

        for (const rec of this.results.phases.architecture?.recommendations || []) {
            recs.push({ source: 'architecture', ...rec });
        }

        const perfRecs = this.results.phases.performanceRisk?.scalingProject?.recommendations || [];
        for (const rec of perfRecs) {
            recs.push({
                source: 'performance',
                priority: 'high',
                area: 'Scaling',
                action: rec,
                businessValue: 'Prevents performance issues at scale'
            });
        }

        const priorityOrder = { high: 0, medium: 1, low: 2 };
        recs.sort((a, b) => (priorityOrder[a.priority] || 1) - (priorityOrder[b.priority] || 1));

        return recs.slice(0, 10);
    }

    /**
     * Assess overall readiness
     */
    assessReadiness() {
        const scores = this.calculateScores();
        const avgScore = (scores.security + scores.codeQuality + scores.architecture + scores.performance) / 4;
        const criticalCount = this.getCriticalIssues().length;

        if (criticalCount > 5 || avgScore < 40) {
            return 'Critical issues must be addressed before launch';
        } else if (criticalCount > 0 || avgScore < 60) {
            return 'Significant work needed - not ready for production';
        } else if (avgScore < 75) {
            return 'Moderate risk - review findings before scaling';
        } else {
            return 'Good foundation - address recommendations for growth';
        }
    }

    /**
     * Compile AI reasoning summaries
     */
    compileAIReasonings() {
        return {
            productDiscovery: this.results.phases.productDiscovery?.reasoning,
            roleMapping: this.results.phases.roleMapping?.reasoning,
            crossRepoAuthFlow: this.results.phases.roleMapping?.crossRepoAuthFlow,
            security: this.results.phases.securityBaseline?.summary,
            performance: this.results.phases.performanceRisk?.summary,
            architecture: this.results.phases.architecture?.summary
        };
    }
}

/**
 * Special error for halting execution
 */
class HaltingError extends Error {
    constructor(message, phase, reason) {
        super(message);
        this.name = 'HaltingError';
        this.phase = phase;
        this.reason = reason || message;
    }
}

export default AnalysisOrchestrator;
