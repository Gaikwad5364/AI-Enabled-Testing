/**
 * AI Product Boundary Detector - Multi-Repository Version
 * 
 * Phase 1 of Analysis - MUST complete before any testing begins.
 * 
 * CRITICAL: This detector works across MULTIPLE repositories.
 * 
 * Products are identified as LOGICAL ENTITIES that may span:
 * - Multiple repositories (frontend + backend)
 * - Shared services (auth, common libraries)
 * - Different technology stacks
 * 
 * Example:
 * "Although frontend-app and backend-api are separate repositories,
 *  they together form the User App product because frontend routes,
 *  backend APIs, and auth rules align to the same user journey."
 */

import AIReasoningEngine from '../ai/AIReasoningEngine.js';
import UnifiedCodebaseIndexer from '../tools/CodebaseIndexer.js';

export class AIProductBoundaryDetector {
    constructor(repositories, config = {}) {
        // repositories: [{ id, name, type, path }, ...]
        this.repositories = repositories;
        this.config = config;
        this.ai = new AIReasoningEngine(config);
        this.indexer = new UnifiedCodebaseIndexer(repositories);
    }

    /**
     * Main detection method - AI-inferred product boundaries across repos
     */
    async detect() {
        console.log(`🧠 Phase 1: AI-Based Product Boundary Detection (${this.repositories.length} repositories)...`);

        // Step 1: Build UNIFIED codebase index across ALL repositories
        const unifiedIndex = await this.indexer.buildUnifiedIndex();

        // Step 2: Prepare cross-repo context for AI reasoning
        const digest = this.indexer.getUnifiedDigestForAI(25, 2500);

        // Step 3: Construct the multi-repo discovery prompt
        const prompt = this.buildMultiRepoDiscoveryPrompt(digest);

        // Step 4: AI reasoning for product inference ACROSS repos
        console.log('🤔 Reasoning about product boundaries across repositories...');
        const aiResponse = await this.ai.reason(prompt, {
            purpose: 'product-discovery',
            jsonMode: true,
            maxTokens: 4000,
            temperature: 0.2
        });

        // Step 5: Parse and validate AI response
        let result;
        try {
            result = JSON.parse(aiResponse.content);
        } catch (error) {
            throw new Error('AI product detection failed: Invalid response format');
        }

        // Step 6: Enrich with repository mappings
        result = this.enrichWithRepositoryMappings(result, unifiedIndex);

        // Step 7: Validation
        this.validateProductStructure(result);

        console.log(`✅ Detected ${result.products.length} logical products spanning ${this.repositories.length} repositories`);

        return {
            products: result.products,
            sharedBackend: result.sharedBackend,
            repositoryMapping: result.repositoryMapping,
            crossRepoRelationships: result.crossRepoRelationships,
            reasoning: result.reasoning,
            confidence: result.confidence,
            unifiedIndex: unifiedIndex,
            aiUsage: aiResponse.usage
        };
    }

    /**
     * Build the multi-repo discovery prompt
     */
    buildMultiRepoDiscoveryPrompt(digest) {
        return `Analyze this MULTI-REPOSITORY codebase to identify distinct LOGICAL PRODUCTS.

CRITICAL: This is a multi-repository project. Products may SPAN MULTIPLE REPOSITORIES.

PROJECT OVERVIEW:
${JSON.stringify(digest.projectOverview, null, 2)}

CROSS-REPOSITORY HINTS:
${JSON.stringify(digest.crossRepoHints, null, 2)}

REPOSITORY STRUCTURE:
${digest.structure}

KEY FILES FROM ALL REPOSITORIES:
${digest.files.map(f => `
--- [${f.repository}] ${f.path} [${f.category}] ---
${f.content}
`).join('\n')}

TASK: Identify all LOGICAL PRODUCTS in this multi-repository system.

A PRODUCT is a distinct user-facing application with:
- Its own user journey (who uses it and why)
- Its own authentication context or role
- Its own set of features and screens
- Its own API surface (may be in different repo than frontend)

CRITICAL MULTI-REPO CONSIDERATIONS:
1. A product may have its frontend in one repo and backend in another
2. Shared auth/services may be in a separate repo used by multiple products
3. The same backend API might serve multiple products
4. You must identify WHICH REPOSITORIES contribute to WHICH PRODUCTS

COMMON PATTERNS:
- User App: frontend-app repo + backend-api repo serving user routes
- Admin Panel: admin-frontend repo + same backend-api repo with admin routes
- Shared Backend: api repo serving multiple frontends
- Auth Service: shared auth repo used by all products

RESPOND WITH THIS EXACT JSON STRUCTURE:
{
  "products": [
    {
      "name": "Human-readable product name",
      "type": "userApp|adminPanel|partnerDashboard|scannerApp|publicWebsite|other",
      "description": "What this product does and who uses it",
      "contributingRepositories": [
        {
          "repositoryName": "name of repo",
          "role": "frontend|backend|auth|shared|full-stack",
          "contribution": "what this repo contributes to the product"
        }
      ],
      "inferredFrom": ["list of evidence across repos"],
      "roles": ["roles that use this product"],
      "ownedFlows": ["key user flows in this product"],
      "ownedApis": ["API patterns/routes this product uses"],
      "entryPoints": [
        {
          "repository": "repo name",
          "path": "entry point path"
        }
      ],
      "crossRepoConnections": ["how repos connect for this product"],
      "confidence": 0.0-1.0
    }
  ],
  "sharedBackend": {
    "name": "Shared Backend",
    "description": "Backend services shared across products",
    "repositories": ["repos that contribute to shared backend"],
    "sharedApis": ["APIs used by multiple products"],
    "database": "inferred database type if detectable"
  },
  "repositoryMapping": {
    "repoName": {
      "primaryRole": "what this repo primarily does",
      "contributes": ["list of products this repo contributes to"]
    }
  },
  "crossRepoRelationships": [
    {
      "type": "frontend-backend|auth-consumer|shared-library|api-gateway",
      "sourceRepo": "repo name",
      "targetRepo": "repo name",
      "relationship": "description of how they connect"
    }
  ],
  "reasoning": "Explain your cross-repo analysis and how you determined product boundaries",
  "confidence": 0.0-1.0
}

REMEMBER: Products are LOGICAL ENTITIES that span repositories, not physical repo boundaries.`;
    }

    /**
     * Enrich AI results with repository file mappings
     */
    enrichWithRepositoryMappings(result, unifiedIndex) {
        for (const product of result.products || []) {
            product.files = [];

            // Map files from contributing repositories
            for (const contrib of product.contributingRepositories || []) {
                const repoFiles = unifiedIndex.files.filter(f =>
                    f.repositoryName === contrib.repositoryName
                );

                // Match entry points
                for (const entry of product.entryPoints || []) {
                    if (entry.repository === contrib.repositoryName) {
                        const matchingFiles = repoFiles.filter(f =>
                            f.path.toLowerCase().includes(entry.path.toLowerCase())
                        );
                        product.files.push(...matchingFiles.map(f => ({
                            repository: f.repositoryName,
                            path: f.path,
                            unifiedPath: f.unifiedPath
                        })));
                    }
                }
            }

            // Deduplicate
            product.files = product.files.filter((f, i, arr) =>
                arr.findIndex(x => x.unifiedPath === f.unifiedPath) === i
            );
        }

        return result;
    }

    /**
     * Validate the product structure meets requirements
     */
    validateProductStructure(result) {
        if (!result.products || !Array.isArray(result.products)) {
            throw new Error('AI response missing products array');
        }

        for (const product of result.products) {
            if (!product.name || !product.type) {
                throw new Error('Each product must have name and type');
            }
            if (!product.contributingRepositories || !Array.isArray(product.contributingRepositories)) {
                // If missing, infer from other data
                product.contributingRepositories = this.repositories.map(r => ({
                    repositoryName: r.name,
                    role: r.type || 'unknown',
                    contribution: 'Contributes to product'
                }));
            }
            if (!product.roles || !Array.isArray(product.roles)) {
                product.roles = ['unknown'];
            }
        }

        if (!result.sharedBackend) {
            result.sharedBackend = {
                name: 'Shared Backend',
                description: 'Backend could not be inferred',
                repositories: [],
                sharedApis: []
            };
        }

        if (!result.repositoryMapping) {
            result.repositoryMapping = {};
            for (const repo of this.repositories) {
                result.repositoryMapping[repo.name] = {
                    primaryRole: repo.type || 'unknown',
                    contributes: result.products.map(p => p.name)
                };
            }
        }
    }

    /**
     * Get the unified indexer for use by other components
     */
    getIndexer() {
        return this.indexer;
    }
}

export default AIProductBoundaryDetector;
