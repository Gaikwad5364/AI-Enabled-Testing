/**
 * AI Product Flow Tester - Multi-Repository Version
 * 
 * Tests product-specific flows that may SPAN MULTIPLE REPOSITORIES:
 * - Frontend in repo A calling backend in repo B
 * - Auth from repo C protecting APIs in repo D
 * 
 * Each LOGICAL product is tested as a unit, regardless of repo boundaries.
 */

import AIReasoningEngine from '../ai/AIReasoningEngine.js';

export class AIProductFlowTester {
    constructor(unifiedIndex, products, roleMapping, config = {}) {
        this.unifiedIndex = unifiedIndex;
        this.products = products;
        this.roleMapping = roleMapping;
        this.ai = new AIReasoningEngine(config);
    }

    /**
     * Main testing method - runs per-LOGICAL-product tests
     */
    async test() {
        console.log(`🧪 Phase 5: AI-Based Product Flow Testing (${this.products?.length || 0} products, may span repos)...`);

        const results = {
            products: {},
            crossProductIsolation: [],
            crossRepoConnections: [],
            summary: {}
        };

        // Test each LOGICAL product (may span multiple repos)
        for (const product of this.products || []) {
            console.log(`  Testing ${product.name} (spans ${product.contributingRepositories?.length || 0} repos)...`);
            results.products[product.type || product.name] = await this.testProduct(product);
        }

        // Test cross-product isolation
        results.crossProductIsolation = await this.testCrossProductIsolation();

        // Analyze cross-repo connections
        results.crossRepoConnections = await this.analyzeProductRepoConnections();

        // Generate summary
        results.summary = this.generateSummary(results);

        console.log(`✅ Product flow testing complete`);

        return results;
    }

    /**
     * Test a single LOGICAL product (may span repos)
     */
    async testProduct(product) {
        // Collect code from ALL repos that contribute to this product
        const productContext = await this.collectMultiRepoProductContext(product);

        // AI reasoning for this product
        const aiResponse = await this.ai.reason(this.buildMultiRepoProductTestPrompt(product, productContext), {
            purpose: 'api-analysis',
            jsonMode: true,
            maxTokens: 3000
        });

        let result;
        try {
            result = JSON.parse(aiResponse.content);
        } catch {
            result = { flows: [], issues: [], error: 'Failed to parse AI response' };
        }

        // Enrich issues
        const enrichedIssues = await this.enrichIssues(result.issues || [], product);

        return {
            name: product.name,
            type: product.type,
            contributingRepositories: product.contributingRepositories,
            flows: result.flows || [],
            crossRepoFlows: result.crossRepoFlows || [],
            issues: enrichedIssues,
            roleAccess: result.roleAccess || {},
            summary: result.summary || '',
            aiUsage: aiResponse.usage
        };
    }

    /**
     * Collect code from all repos contributing to a product
     */
    async collectMultiRepoProductContext(product) {
        const files = [];
        const contributingRepos = (product.contributingRepositories || []).map(r => r.repositoryName);

        for (const file of this.unifiedIndex.files) {
            // Include files from contributing repos
            if (contributingRepos.includes(file.repositoryName)) {
                const fileLower = file.path.toLowerCase();
                const productNameLower = product.name.toLowerCase().replace(/\s+/g, '');
                const productTypeLower = (product.type || '').toLowerCase();

                // Match product-relevant files
                if (fileLower.includes(productNameLower) ||
                    fileLower.includes(productTypeLower) ||
                    file.category === 'routing' ||
                    file.category === 'api' ||
                    file.category === 'auth') {

                    files.push({
                        repository: file.repositoryName,
                        repositoryType: file.repositoryType,
                        path: file.path,
                        category: file.category,
                        content: file.content.substring(0, 2500)
                    });
                }
            }
        }

        return files.slice(0, 25);
    }

    /**
     * Build multi-repo product test prompt
     */
    buildMultiRepoProductTestPrompt(product, context) {
        return `Analyze this LOGICAL PRODUCT that spans MULTIPLE REPOSITORIES.

PRODUCT: ${product.name}
TYPE: ${product.type}
ROLES: ${JSON.stringify(product.roles)}

CONTRIBUTING REPOSITORIES:
${JSON.stringify(product.contributingRepositories, null, 2)}

OWNED FLOWS: ${JSON.stringify(product.ownedFlows || [])}
OWNED APIs: ${JSON.stringify(product.ownedApis || [])}

ROLE MAPPINGS:
${JSON.stringify(this.roleMapping?.apiPermissions?.filter(p =>
            p.product === product.name || p.intendedRoles?.some(r => product.roles?.includes(r))
        ).slice(0, 20) || [], null, 2)}

PRODUCT CODE (from multiple repos):
${context.map(f => `
--- [${f.repository}] ${f.path} [${f.category}] ---
${f.content}
`).join('\n')}

TASK: Analyze this MULTI-REPO product for:

1. CRITICAL FLOWS
   - Identify critical user flows
   - Note which repos each flow touches
   - Check flow completeness across repos

2. CROSS-REPO FLOW INTEGRITY
   - Does frontend properly call backend APIs?
   - Is auth propagated correctly across repos?
   - Are there gaps in the flow between repos?

3. ROLE ACCESS
   - Verify role enforcement across all repos
   - Check if frontend and backend role checks align

4. DATA HANDLING
   - Check data consistency across repos
   - Verify error propagation

RESPOND WITH JSON:
{
  "flows": [
    {
      "name": "flow name",
      "repositories": ["repos involved in this flow"],
      "status": "implemented|partial|broken",
      "concerns": ["any concerns"]
    }
  ],
  "crossRepoFlows": [
    {
      "flow": "flow description",
      "sourceRepo": "where flow starts",
      "targetRepo": "where flow goes",
      "integrity": "intact|broken|unclear",
      "concern": "any concern if applicable"
    }
  ],
  "issues": [
    {
      "type": "flow-incomplete|role-bypass|cross-repo-mismatch|data-inconsistency|auth-gap",
      "severity": "High|Medium|Low",
      "flow": "which flow is affected",
      "repositories": ["repos affected"],
      "description": "what the issue is",
      "file": "file if applicable"
    }
  ],
  "roleAccess": {
    "intendedRoles": ${JSON.stringify(product.roles)},
    "enforcement": "strong|weak|missing",
    "crossRepoConsistency": "consistent|inconsistent",
    "concerns": ["any role access concerns"]
  },
  "summary": "Overall assessment of this multi-repo product"
}`;
    }

    /**
     * Test cross-product isolation
     */
    async testCrossProductIsolation() {
        if (!this.products || this.products.length < 2) {
            return [{ status: 'not-applicable', reason: 'Single product system' }];
        }

        const prompt = `Analyze cross-product isolation in this multi-repo, multi-product system.

PRODUCTS:
${JSON.stringify(this.products.map(p => ({
            name: p.name,
            type: p.type,
            roles: p.roles,
            contributingRepositories: p.contributingRepositories,
            ownedApis: p.ownedApis
        })), null, 2)}

CROSS-PRODUCT APIs:
${JSON.stringify(this.roleMapping?.crossProductApis || [], null, 2)}

SECURITY CONCERNS:
${JSON.stringify(this.roleMapping?.securityConcerns || [], null, 2)}

CHECK FOR:
1. Can users of Product A access Product B's APIs?
2. Are there shared repos that leak data between products?
3. Is there proper tenant/product isolation?

RESPOND WITH JSON:
{
  "violations": [
    {
      "type": "cross-product-access|data-exposure|repo-leak",
      "severity": "High|Medium|Low",
      "fromProduct": "source product",
      "toProduct": "target product",
      "viaRepository": "repo enabling the violation",
      "description": "what the violation is",
      "recommendation": "how to fix"
    }
  ],
  "sharedReposAnalysis": {
    "sharedRepos": ["repos shared between products"],
    "properlyIsolated": true/false,
    "concerns": ["any concerns"]
  },
  "overallIsolation": "strong|moderate|weak"
}`;

        const aiResponse = await this.ai.reason(prompt, {
            purpose: 'security-reasoning',
            jsonMode: true,
            maxTokens: 2000
        });

        try {
            return JSON.parse(aiResponse.content);
        } catch {
            return { error: 'Failed to analyze cross-product isolation' };
        }
    }

    /**
     * Analyze product-repo connections
     */
    async analyzeProductRepoConnections() {
        const connections = [];

        for (const product of this.products || []) {
            for (const contrib of product.contributingRepositories || []) {
                connections.push({
                    product: product.name,
                    repository: contrib.repositoryName,
                    role: contrib.role,
                    contribution: contrib.contribution
                });
            }
        }

        return connections;
    }

    /**
     * Enrich issues with three-layer explanations
     */
    async enrichIssues(issues, product) {
        const enriched = [];

        for (const issue of issues) {
            const explanation = await this.ai.explainIssue({
                type: issue.type,
                file: issue.file,
                rawError: issue.description
            }, {
                product: product.name,
                role: product.roles?.join(', '),
                repositories: issue.repositories?.join(', ') || 'Multiple'
            });

            enriched.push({
                ...issue,
                product: product.name,
                technical: explanation.technical || { error: issue.description },
                humanExplanation: explanation.humanExplanation || { whatHappens: issue.description },
                recommendation: explanation.recommendation || { suggestedFix: 'Review and address' },
                severity: explanation.severity || { level: issue.severity, reasoning: 'Based on issue type' }
            });
        }

        return enriched;
    }

    /**
     * Generate summary
     */
    generateSummary(results) {
        const summary = {
            productsAnalyzed: Object.keys(results.products).length,
            totalIssues: 0,
            bySeverity: { High: 0, Medium: 0, Low: 0 },
            crossRepoConnections: results.crossRepoConnections.length
        };

        for (const [productName, productResult] of Object.entries(results.products)) {
            for (const issue of productResult.issues || []) {
                summary.totalIssues++;
                const level = issue.severity?.level || issue.severity || 'Medium';
                summary.bySeverity[level] = (summary.bySeverity[level] || 0) + 1;
            }
        }

        return summary;
    }
}

export default AIProductFlowTester;
