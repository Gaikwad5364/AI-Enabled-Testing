/**
 * Cloud Analysis Orchestrator
 * 
 * ═══════════════════════════════════════════════════════════════════
 * TRUST & RELIABILITY LAYER COMPLIANT
 * ═══════════════════════════════════════════════════════════════════
 * 
 * This orchestrator:
 * 1. Runs deterministic extractors (NO AI)
 * 2. VALIDATES all facts against schemas before storage
 * 3. REJECTS invalid facts (they never reach AI or reports)
 * 4. Stores valid facts in GCS
 * 5. Passes facts WITH CONFIDENCE to AI reasoning
 * 6. Generates trustworthy reports with confidence display
 * 
 * CRITICAL RULES:
 * - Invalid facts are logged and discarded
 * - Confidence is tracked end-to-end
 * - AI only sees validated, schema-compliant facts
 */

import { v4 as uuidv4 } from 'uuid';

import APIFactExtractor from '../extractors/APIFactExtractor.js';
import AuthFactExtractor from '../extractors/AuthFactExtractor.js';
import StaticFactExtractor from '../extractors/StaticFactExtractor.js';
import CrossRepoFactExtractor from '../extractors/CrossRepoFactExtractor.js';
import AICloudReasoningEngine from '../ai/AICloudReasoningEngine.js';
import CloudReportGenerator from '../reports/CloudReportGenerator.js';
import { FactValidator, getValidationStats } from '../schemas/facts/validator.js';
import { SCHEMA_VERSION } from '../schemas/facts/index.js';

export class CloudAnalysisOrchestrator {
    constructor(storageService, firestoreService, config = {}) {
        this.storage = storageService;
        this.firestore = firestoreService;
        this.config = config;

        // Initialize extractors (deterministic, no AI)
        this.apiExtractor = new APIFactExtractor();
        this.authExtractor = new AuthFactExtractor();
        this.staticExtractor = new StaticFactExtractor();
        this.crossRepoExtractor = new CrossRepoFactExtractor();

        // Initialize validator for final validation
        this.validator = new FactValidator({ strictMode: true, logWarnings: true });

        // Initialize AI reasoning engine (thinks on facts only)
        if (config.aiConfig?.apiKey || process.env.OPENAI_API_KEY) {
            this.aiEngine = new AICloudReasoningEngine(config.aiConfig || {});
        } else {
            console.warn('⚠️ No AI API key configured - AI reasoning will be skipped');
            this.aiEngine = null;
        }
    }

    /**
   * Run complete analysis pipeline
   * 
   * Pipeline: Extract → Validate → Store → AI Reason → Report
   * 
   * MODES:
   * - Single-repo (repositories.length === 1): Skips cross-repo extractors
   * - Multi-repo (repositories.length >= 2): Full cross-repo analysis
   */
    async analyze(projectId, repositories) {
        const analysisId = uuidv4();
        const startTime = Date.now();

        // Detect analysis mode
        const isSingleRepo = repositories.length === 1;
        const analysisMode = isSingleRepo ? 'single-repo' : 'multi-repo';

        console.log('═══════════════════════════════════════════════════════════════════');
        console.log('🚀 Starting Trust & Reliability Layer Compliant Analysis');
        console.log('═══════════════════════════════════════════════════════════════════');
        console.log(`Project: ${projectId}`);
        console.log(`Analysis ID: ${analysisId}`);
        console.log(`Repositories: ${repositories.length}`);
        console.log(`Mode: ${analysisMode.toUpperCase()} ${isSingleRepo ? '(cross-repo analysis disabled)' : ''}`);
        console.log(`Schema Version: ${SCHEMA_VERSION}`);
        console.log('═══════════════════════════════════════════════════════════════════');

        try {
            // Update analysis status in Firestore
            if (this.firestore) {
                await this.firestore.updateAnalysisStatus(projectId, analysisId, 'running');
            }

            // ────────────────────────────────────────────────────────────
            // PHASE 1: DETERMINISTIC EXTRACTION (NO AI)
            // ────────────────────────────────────────────────────────────
            console.log('\n📊 PHASE 1: Deterministic Fact Extraction');
            console.log('────────────────────────────────────────────────────────────────');

            const facts = await this.extractAllFacts(repositories, isSingleRepo);

            // ────────────────────────────────────────────────────────────
            // PHASE 2: SCHEMA VALIDATION (CRITICAL)
            // ────────────────────────────────────────────────────────────
            console.log('\n🔒 PHASE 2: Schema Validation');
            console.log('────────────────────────────────────────────────────────────────');

            const validationReport = this.validateAllFacts(facts);
            console.log(`✅ Validation complete:`);
            console.log(`   Total facts: ${validationReport.total}`);
            console.log(`   Valid facts: ${validationReport.valid}`);
            console.log(`   Rejected facts: ${validationReport.rejected}`);
            console.log(`   Acceptance rate: ${validationReport.acceptanceRate}`);

            if (validationReport.rejected > 0) {
                console.warn(`⚠️ ${validationReport.rejected} invalid facts were discarded`);
            }

            // ────────────────────────────────────────────────────────────
            // PHASE 3: STORE VALIDATED FACTS IN GCS
            // ────────────────────────────────────────────────────────────
            console.log('\n☁️ PHASE 3: Storing Validated Facts in GCS');
            console.log('────────────────────────────────────────────────────────────────');

            await this.storeFacts(projectId, analysisId, facts);

            // ────────────────────────────────────────────────────────────
            // PHASE 4: AI REASONING ON FACTS (WITH CONFIDENCE)
            // ────────────────────────────────────────────────────────────
            console.log('\n🧠 PHASE 4: AI Reasoning on Validated Facts');
            console.log('────────────────────────────────────────────────────────────────');

            const insights = await this.runAIReasoning(facts);

            // ────────────────────────────────────────────────────────────
            // PHASE 5: GENERATE TRUSTWORTHY REPORT
            // ────────────────────────────────────────────────────────────
            console.log('\n📄 PHASE 5: Generating Trust-Compliant Report');
            console.log('────────────────────────────────────────────────────────────────');

            const report = this.generateReport(facts, insights, projectId, analysisId);

            // Store report
            await this.storeReport(projectId, analysisId, report);

            // ────────────────────────────────────────────────────────────
            // FINALIZE
            // ────────────────────────────────────────────────────────────
            const duration = Date.now() - startTime;
            const result = {
                success: true,
                analysisId,
                projectId,
                analysisMode,
                repositoryCount: repositories.length,
                duration: `${(duration / 1000).toFixed(1)}s`,
                schemaVersion: SCHEMA_VERSION,
                validation: validationReport,
                factsSummary: {
                    endpoints: facts.apiFacts?.facts?.length || 0,
                    authRules: facts.authFacts?.facts?.length || 0,
                    staticIssues: facts.staticFacts?.facts?.length || 0,
                    crossRepoRelations: facts.crossRepoFacts?.facts?.length || 0,
                    averageConfidence: this.calculateOverallConfidence(facts)
                },
                aiUsage: this.aiEngine?.getUsageStats() || null,
                reportLocation: `projects/${projectId}/reports/${analysisId}.json`
            };

            // Update Firestore
            if (this.firestore) {
                await this.firestore.updateAnalysisStatus(projectId, analysisId, 'completed', result);
            }

            console.log('\n═══════════════════════════════════════════════════════════════════');
            console.log('✅ Analysis Complete');
            console.log('═══════════════════════════════════════════════════════════════════');
            console.log(`Duration: ${result.duration}`);
            console.log(`Facts extracted: ${result.factsSummary.endpoints + result.factsSummary.authRules + result.factsSummary.staticIssues}`);
            console.log(`Average confidence: ${(result.factsSummary.averageConfidence * 100).toFixed(1)}%`);
            console.log(`Validation acceptance: ${validationReport.acceptanceRate}`);
            if (result.aiUsage) {
                console.log(`AI tokens used: ${result.aiUsage.totalTokens}`);
                console.log(`Estimated cost: $${result.aiUsage.estimatedCostUSD.toFixed(4)}`);
            }
            console.log('═══════════════════════════════════════════════════════════════════\n');

            return result;

        } catch (error) {
            console.error('❌ Analysis failed:', error.message);

            if (this.firestore) {
                await this.firestore.updateAnalysisStatus(projectId, analysisId, 'failed', {
                    error: error.message
                });
            }

            throw error;
        }
    }

    /**
     * Extract all facts from repositories
     * 
     * @param {Array} repositories - List of repositories to analyze
     * @param {boolean} isSingleRepo - If true, skip cross-repo extraction
     */
    async extractAllFacts(repositories, isSingleRepo = false) {
        console.log('\n  📍 Extracting API facts...');
        const apiFacts = await this.apiExtractor.extractFromRepositories(repositories);
        console.log(`     → ${apiFacts.facts?.length || 0} endpoint facts (avg conf: ${(apiFacts.summary?.averageConfidence * 100 || 0).toFixed(0)}%)`);

        console.log('\n  🔐 Extracting auth facts...');
        const authFacts = await this.authExtractor.extractFromRepositories(repositories);
        console.log(`     → ${authFacts.facts?.length || 0} auth facts (avg conf: ${(authFacts.summary?.averageConfidence * 100 || 0).toFixed(0)}%)`);

        console.log('\n  🔍 Extracting static analysis facts...');
        const staticFacts = await this.staticExtractor.extractFromRepositories(repositories);
        console.log(`     → ${staticFacts.facts?.length || 0} static facts (avg conf: ${(staticFacts.summary?.averageConfidence * 100 || 0).toFixed(0)}%)`);

        // Cross-repo extraction only in multi-repo mode
        let crossRepoFacts;
        if (isSingleRepo) {
            console.log('\n  ⏭️  Skipping cross-repo facts (single-repo mode)');
            crossRepoFacts = {
                extractedAt: new Date().toISOString(),
                schemaVersion: SCHEMA_VERSION,
                repositories: repositories.map(r => ({ name: r.name, type: r.type || 'unknown' })),
                facts: [],
                repoClassifications: {},
                productCandidates: [],
                sharedDependencies: [],
                summary: {
                    repositoryCount: 1,
                    relationCount: 0,
                    productCandidateCount: 0,
                    sharedDependencyCount: 0,
                    byConfidence: { high: 0, medium: 0, low: 0 },
                    averageConfidence: 0,
                    skippedReason: 'single-repo-mode'
                }
            };
        } else {
            console.log('\n  🔗 Extracting cross-repo facts...');
            crossRepoFacts = await this.crossRepoExtractor.extractFromRepositories(repositories);
            console.log(`     → ${crossRepoFacts.facts?.length || 0} cross-repo facts (avg conf: ${(crossRepoFacts.summary?.averageConfidence * 100 || 0).toFixed(0)}%)`);
        }

        return {
            apiFacts,
            authFacts,
            staticFacts,
            crossRepoFacts,
            analysisMode: isSingleRepo ? 'single-repo' : 'multi-repo',
            extractedAt: new Date().toISOString(),
            schemaVersion: SCHEMA_VERSION
        };
    }

    /**
     * Validate all facts against schemas
     * Invalid facts are rejected and logged
     */
    validateAllFacts(facts) {
        let totalFacts = 0;
        let validFacts = 0;
        let rejectedFacts = 0;

        // Validate each fact collection
        const collections = ['apiFacts', 'authFacts', 'staticFacts', 'crossRepoFacts'];

        for (const collectionName of collections) {
            const collection = facts[collectionName];
            if (collection?.facts && Array.isArray(collection.facts)) {
                const originalCount = collection.facts.length;
                totalFacts += originalCount;

                // Validate and filter
                const validated = this.validator.validateBatch(collection.facts);
                collection.facts = validated;

                validFacts += validated.length;
                rejectedFacts += (originalCount - validated.length);
            }
        }

        return {
            total: totalFacts,
            valid: validFacts,
            rejected: rejectedFacts,
            acceptanceRate: totalFacts > 0 ? `${((validFacts / totalFacts) * 100).toFixed(1)}%` : 'N/A',
            validatorStats: this.validator.getStats()
        };
    }

    /**
     * Store facts in GCS
     */
    async storeFacts(projectId, analysisId, facts) {
        if (!this.storage) {
            console.log('  ⚠️ No storage service - facts not persisted');
            return;
        }

        const basePath = `projects/${projectId}/facts/${analysisId}`;

        console.log('  💾 Storing API facts...');
        await this.storage.uploadJSON(`${basePath}/api-facts.json`, facts.apiFacts);

        console.log('  💾 Storing auth facts...');
        await this.storage.uploadJSON(`${basePath}/auth-facts.json`, facts.authFacts);

        console.log('  💾 Storing static facts...');
        await this.storage.uploadJSON(`${basePath}/static-facts.json`, facts.staticFacts);

        console.log('  💾 Storing cross-repo facts...');
        await this.storage.uploadJSON(`${basePath}/cross-repo-facts.json`, facts.crossRepoFacts);

        console.log(`  ✅ All facts stored at ${basePath}/`);
    }

    /**
     * Run AI reasoning on validated facts
     */
    async runAIReasoning(facts) {
        if (!this.aiEngine) {
            console.log('  ⚠️ AI engine not configured - returning empty insights');
            return this.getEmptyInsights();
        }

        console.log('  🧠 AI reasoning on product boundaries...');
        const products = await this.aiEngine.reasonProductBoundaries(facts);
        console.log(`     → ${products.products?.length || 0} products identified`);

        console.log('  🧠 AI reasoning on security risks...');
        const security = await this.aiEngine.reasonSecurityRisks(facts);
        console.log(`     → ${security.findings?.length || 0} security findings`);

        console.log('  🧠 AI reasoning on API quality...');
        const apiQuality = await this.aiEngine.reasonAPIQuality(facts, products.products || []);
        console.log(`     → ${apiQuality.findings?.length || 0} quality findings`);

        console.log('  🧠 Generating executive summary...');
        const executive = await this.aiEngine.generateExecutiveSummary(facts, products.products, security, apiQuality);

        return {
            products,
            security,
            apiQuality,
            executive,
            generatedAt: new Date().toISOString()
        };
    }

    /**
     * Get empty insights (when AI is not available)
     */
    getEmptyInsights() {
        return {
            products: { products: [], platformSummary: 'AI analysis not available' },
            security: { findings: [], overallRiskLevel: 'unknown', score: 0 },
            apiQuality: { findings: [], overallQuality: 'unknown', score: 0 },
            executive: { headline: 'AI analysis not available' },
            generatedAt: new Date().toISOString()
        };
    }

    /**
     * Generate the final report
     */
    generateReport(facts, insights, projectId, analysisId) {
        const generator = new CloudReportGenerator(facts, insights, {
            projectId,
            analysisId
        });

        return generator.generate();
    }

    /**
     * Store report in GCS
     */
    async storeReport(projectId, analysisId, report) {
        if (!this.storage) {
            console.log('  ⚠️ No storage service - report not persisted');
            return;
        }

        const reportPath = `projects/${projectId}/reports/${analysisId}.json`;
        console.log(`  💾 Storing report at ${reportPath}...`);
        await this.storage.uploadJSON(reportPath, report);
        console.log('  ✅ Report stored');
    }

    /**
     * Calculate overall confidence across all facts
     */
    calculateOverallConfidence(facts) {
        const allFacts = [
            ...(facts.apiFacts?.facts || []),
            ...(facts.authFacts?.facts || []),
            ...(facts.staticFacts?.facts || []),
            ...(facts.crossRepoFacts?.facts || [])
        ];

        if (allFacts.length === 0) return 0;

        const sum = allFacts.reduce((acc, f) => acc + (f?.confidence || 0), 0);
        return Math.round((sum / allFacts.length) * 100) / 100;
    }
}

export default CloudAnalysisOrchestrator;
