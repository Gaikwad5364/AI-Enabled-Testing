/**
 * Cross-Repo Fact Extractor (DETERMINISTIC - NO AI)
 * 
 * ═══════════════════════════════════════════════════════════════════
 * TRUST & RELIABILITY LAYER COMPLIANT
 * ═══════════════════════════════════════════════════════════════════
 * 
 * Detects relationships between repositories:
 * - Repository classification
 * - Shared dependencies
 * - Cross-repo API calls
 * - Product boundaries
 * 
 * IMPORTANT: Cross-repo inferences have LOWER confidence (0.30-0.50)
 * because they involve assumptions about runtime behavior.
 * 
 * THIS EXTRACTOR NEVER CALLS AI.
 */

import fs from 'fs';
import path from 'path';

import { FactBuilder } from '../schemas/facts/builder.js';
import { FactValidator } from '../schemas/facts/validator.js';
import { ExtractionMethod, FactType, SCHEMA_VERSION } from '../schemas/facts/index.js';

export class CrossRepoFactExtractor {
    constructor() {
        this.factBuilder = new FactBuilder();
        this.validator = new FactValidator({ strictMode: true, logWarnings: true });
    }

    /**
     * Extract cross-repo facts from all repositories
     */
    async extractFromRepositories(repositories) {
        console.log('🔗 Extracting cross-repo facts (schema-compliant, no AI)...');

        const allFacts = {
            extractedAt: new Date().toISOString(),
            schemaVersion: SCHEMA_VERSION,
            repositories: repositories.map(r => ({
                name: r.name,
                type: r.type || 'unknown',
                path: r.path
            })),
            facts: [],
            repoClassifications: {},
            productCandidates: [],
            summary: {
                repositoryCount: repositories.length,
                relationCount: 0,
                productCandidateCount: 0,
                sharedDependencyCount: 0,
                byConfidence: { high: 0, medium: 0, low: 0 },
                averageConfidence: 0
            }
        };

        // Step 1: Classify each repository
        for (const repo of repositories) {
            if (!repo.path || !fs.existsSync(repo.path)) {
                console.log(`  ⚠️ Skipping ${repo.name}: path not found`);
                continue;
            }
            console.log(`  📁 Classifying: ${repo.name}`);
            const classification = this.classifyRepository(repo);
            allFacts.repoClassifications[repo.name] = classification;
        }

        // Step 2: Find cross-repo relationships
        console.log('  🔗 Detecting cross-repo relationships...');
        const relationFacts = this.findCrossRepoRelations(repositories, allFacts.repoClassifications);
        allFacts.facts.push(...relationFacts);

        // Step 3: Find shared dependencies
        console.log('  📦 Analyzing shared dependencies...');
        const sharedDeps = this.findSharedDependencies(repositories);
        allFacts.sharedDependencies = sharedDeps;
        allFacts.summary.sharedDependencyCount = sharedDeps.length;

        // Step 4: Infer product candidates (low confidence - heuristic)
        console.log('  🎯 Inferring product boundaries...');
        const productFacts = this.inferProductCandidates(repositories, allFacts.repoClassifications);
        allFacts.facts.push(...productFacts);
        allFacts.productCandidates = productFacts;

        // Build summary
        this.buildSummary(allFacts);

        // Validate all facts
        const validFacts = this.validator.validateBatch(allFacts.facts);
        allFacts.facts = validFacts;
        allFacts.validationStats = this.validator.getStats();

        console.log(`✅ Extracted ${allFacts.facts.length} cross-repo facts`);
        console.log(`   ⚠️ Note: Cross-repo inferences have lower confidence (avg ${(allFacts.summary.averageConfidence * 100).toFixed(1)}%)`);

        return allFacts;
    }

    /**
     * Classify a repository type
     * Config file parsing - confidence 0.85-0.90
     */
    classifyRepository(repo) {
        const classification = {
            type: 'unknown',
            confidence: 0.5,
            confidenceReason: 'Unable to determine repository type',
            indicators: []
        };

        const packageJsonPath = path.join(repo.path, 'package.json');
        if (!fs.existsSync(packageJsonPath)) {
            return classification;
        }

        try {
            const content = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
            const deps = { ...content.dependencies, ...content.devDependencies };

            // Frontend indicators
            if (deps.react || deps.vue || deps.angular || deps['@angular/core'] || deps.svelte) {
                classification.indicators.push({ type: 'frontend', reason: 'Has frontend framework' });
                classification.type = 'frontend';
                classification.confidence = 0.88;
                classification.confidenceReason = 'Frontend framework detected in dependencies';
            }
            if (deps.next || deps.nuxt || deps.gatsby) {
                classification.indicators.push({ type: 'frontend', reason: 'Has SSR framework' });
                classification.type = 'frontend';
                classification.confidence = 0.88;
                classification.confidenceReason = 'SSR framework detected in dependencies';
            }

            // Backend indicators
            if (deps.express || deps.fastify || deps.koa || deps.hapi) {
                classification.indicators.push({ type: 'backend', reason: 'Has backend framework' });
                if (classification.type === 'unknown') {
                    classification.type = 'backend';
                    classification.confidence = 0.88;
                    classification.confidenceReason = 'Backend framework detected in dependencies';
                }
            }

            // Database indicators
            if (deps.mongoose || deps.sequelize || deps.prisma || deps.typeorm || deps.pg || deps.mysql) {
                classification.indicators.push({ type: 'backend', reason: 'Has database driver/ORM' });
                if (classification.type === 'unknown') {
                    classification.type = 'backend';
                    classification.confidence = 0.85;
                    classification.confidenceReason = 'Database driver detected in dependencies';
                }
            }

            // Auth service indicators
            if (deps.passport || deps['passport-jwt'] || deps.jsonwebtoken) {
                classification.indicators.push({ type: 'authService', reason: 'Has auth libraries' });
                if (classification.type === 'backend') {
                    classification.type = 'authService';
                    classification.confidence = 0.75;
                    classification.confidenceReason = 'Auth libraries detected; may be dedicated auth service';
                }
            }

            // Shared library indicators
            if (content.name?.includes('shared') || content.name?.includes('common') || content.name?.includes('utils')) {
                classification.indicators.push({ type: 'shared', reason: 'Name suggests shared library' });
                classification.type = 'shared';
                classification.confidence = 0.70;
                classification.confidenceReason = 'Package name suggests shared library';
            }

            // Check directory structure for additional hints
            const hasPages = fs.existsSync(path.join(repo.path, 'pages')) || fs.existsSync(path.join(repo.path, 'src/pages'));
            const hasRoutes = fs.existsSync(path.join(repo.path, 'routes')) || fs.existsSync(path.join(repo.path, 'src/routes'));
            const hasComponents = fs.existsSync(path.join(repo.path, 'components')) || fs.existsSync(path.join(repo.path, 'src/components'));

            if (hasPages || hasComponents) {
                classification.indicators.push({ type: 'frontend', reason: 'Has pages/components directory' });
            }
            if (hasRoutes) {
                classification.indicators.push({ type: 'backend', reason: 'Has routes directory' });
            }

        } catch {
            classification.confidence = 0.3;
            classification.confidenceReason = 'Failed to parse package.json';
        }

        return classification;
    }

    /**
     * Find cross-repo relationships
     * IMPORTANT: These are INFERRED with LOW CONFIDENCE (0.30-0.50)
     */
    findCrossRepoRelations(repositories, classifications) {
        const facts = [];

        // Analyze imports and API calls between repos
        for (const repo of repositories) {
            if (!repo.path || !fs.existsSync(repo.path)) continue;

            const otherRepos = repositories.filter(r => r.name !== repo.name);

            for (const otherRepo of otherRepos) {
                // Check for potential relationships
                const relationship = this.detectRelationship(repo, otherRepo, classifications);

                if (relationship) {
                    const fact = this.factBuilder.buildCrossRepoRelationFact({
                        fromRepository: repo.name,
                        toRepository: otherRepo.name,
                        relationType: relationship.type,
                        direction: relationship.direction,
                        extractionMethod: ExtractionMethod.CROSS_REPO,
                        confidenceModifiers: { crossRepo: true }
                    });

                    if (fact) facts.push(fact);
                }
            }
        }

        return facts;
    }

    /**
     * Detect relationship between two repositories
     */
    detectRelationship(repo, otherRepo, classifications) {
        const repoClass = classifications[repo.name];
        const otherClass = classifications[otherRepo.name];

        // Frontend -> Backend relationship
        if (repoClass?.type === 'frontend' && otherClass?.type === 'backend') {
            return { type: 'api-call', direction: 'outgoing' };
        }

        // Backend -> Auth service relationship
        if (repoClass?.type === 'backend' && otherClass?.type === 'authService') {
            return { type: 'auth-flow', direction: 'outgoing' };
        }

        // Shared dependency relationship
        if (otherClass?.type === 'shared') {
            return { type: 'shared-dependency', direction: 'incoming' };
        }

        return null;
    }

    /**
     * Find shared dependencies across repositories
     */
    findSharedDependencies(repositories) {
        const depMap = new Map();

        for (const repo of repositories) {
            const packageJsonPath = path.join(repo.path, 'package.json');
            if (!fs.existsSync(packageJsonPath)) continue;

            try {
                const content = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));
                const deps = { ...content.dependencies };

                for (const [name, version] of Object.entries(deps)) {
                    if (!depMap.has(name)) {
                        depMap.set(name, { repos: [], versions: {} });
                    }
                    depMap.get(name).repos.push(repo.name);
                    depMap.get(name).versions[repo.name] = version;
                }
            } catch {
                continue;
            }
        }

        // Filter to only shared (in 2+ repos)
        const shared = [];
        for (const [name, data] of depMap) {
            if (data.repos.length >= 2) {
                shared.push({
                    name,
                    repos: data.repos,
                    versions: data.versions,
                    versionMismatch: new Set(Object.values(data.versions)).size > 1
                });
            }
        }

        return shared;
    }

    /**
     * Infer product candidates
     * HEURISTIC INFERENCE - LOW CONFIDENCE (0.40-0.60)
     */
    inferProductCandidates(repositories, classifications) {
        const facts = [];
        const products = new Map();

        for (const repo of repositories) {
            const classification = classifications[repo.name];

            // Infer product based on repo type and name
            let productName = 'Unknown Product';
            let productType = 'unknown';
            const indicators = [];

            const repoLower = repo.name.toLowerCase();

            if (repoLower.includes('admin')) {
                productName = 'Admin Panel';
                productType = 'admin';
                indicators.push('Repository name contains "admin"');
            } else if (repoLower.includes('partner') || repoLower.includes('vendor')) {
                productName = 'Partner Dashboard';
                productType = 'partner';
                indicators.push('Repository name contains "partner" or "vendor"');
            } else if (repoLower.includes('scanner') || repoLower.includes('operator')) {
                productName = 'Scanner App';
                productType = 'scanner';
                indicators.push('Repository name contains "scanner" or "operator"');
            } else if (repoLower.includes('auth')) {
                productName = 'Shared Auth';
                productType = 'auth';
                indicators.push('Repository name contains "auth"');
            } else if (classification?.type === 'frontend') {
                productName = 'User App';
                productType = 'user';
                indicators.push('Frontend application');
            } else if (classification?.type === 'backend') {
                productName = 'Backend API';
                productType = 'api';
                indicators.push('Backend service');
            }

            // Add classification indicators
            if (classification?.indicators) {
                indicators.push(...classification.indicators.map(i => i.reason));
            }

            // Group related repos into products
            if (!products.has(productName)) {
                products.set(productName, {
                    productName,
                    productType,
                    indicators,
                    relatedRepositories: []
                });
            }
            products.get(productName).relatedRepositories.push(repo.name);
        }

        // Create product candidate facts
        for (const [_, product] of products) {
            const fact = this.factBuilder.buildProductCandidateFact({
                productName: product.productName,
                productType: product.productType,
                indicators: product.indicators,
                relatedRepositories: product.relatedRepositories,
                repository: product.relatedRepositories[0],
                extractionMethod: ExtractionMethod.HEURISTIC,
                confidenceModifiers: { uncertaintyPenalty: 0.1 }
            });

            if (fact) facts.push(fact);
        }

        return facts;
    }

    /**
     * Build summary
     */
    buildSummary(allFacts) {
        let confidenceSum = 0;

        for (const fact of allFacts.facts) {
            if (!fact) continue;

            confidenceSum += fact.confidence || 0;

            // Count relations vs product candidates
            if (fact.factType === FactType.CROSS_REPO_RELATION) {
                allFacts.summary.relationCount++;
            }
            if (fact.factType === FactType.PRODUCT_CANDIDATE) {
                allFacts.summary.productCandidateCount++;
            }

            // By confidence level
            const conf = fact.confidence || 0;
            if (conf >= 0.8) {
                allFacts.summary.byConfidence.high++;
            } else if (conf >= 0.5) {
                allFacts.summary.byConfidence.medium++;
            } else {
                allFacts.summary.byConfidence.low++;
            }
        }

        allFacts.summary.averageConfidence = allFacts.facts.length > 0
            ? Math.round((confidenceSum / allFacts.facts.length) * 100) / 100
            : 0;
    }
}

export default CrossRepoFactExtractor;
