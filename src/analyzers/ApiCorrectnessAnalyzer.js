/**
 * AI API Analyzer - Multi-Repository Version
 * 
 * Analyzes APIs ACROSS repositories:
 * - Frontend in repo A calling APIs in repo B
 * - Auth service in repo C protecting APIs in repo D
 * - Shared API endpoints used by multiple frontends
 */

import AIReasoningEngine from '../ai/AIReasoningEngine.js';

export class AIApiAnalyzer {
    constructor(unifiedIndex, products, roleMapping, config = {}) {
        this.unifiedIndex = unifiedIndex;
        this.products = products;
        this.roleMapping = roleMapping;
        this.ai = new AIReasoningEngine(config);
    }

    /**
     * Main analysis method
     */
    async analyze() {
        console.log(`🔗 Phase 4: AI-Based API Correctness Analysis (cross-repo)...`);

        // Collect API files from ALL repos
        const apiFiles = this.unifiedIndex.files.filter(f => f.category === 'api');
        const routingFiles = this.unifiedIndex.files.filter(f => f.category === 'routing');

        // Build digest for AI
        const digest = this.buildApiDigest(apiFiles, routingFiles);

        // AI reasoning
        console.log('🤔 Reasoning about API correctness across repositories...');
        const aiResponse = await this.ai.reason(this.buildApiPrompt(digest), {
            purpose: 'api-analysis',
            jsonMode: true,
            maxTokens: 4000
        });

        let result;
        try {
            result = JSON.parse(aiResponse.content);
        } catch {
            throw new Error('AI API analysis failed: Invalid response');
        }

        // Enrich issues
        const enrichedIssues = await this.enrichIssues(result.issues || []);

        console.log(`✅ Analyzed ${result.endpoints?.length || 0} endpoints across repos, found ${enrichedIssues.length} issues`);

        return {
            endpoints: result.endpoints || [],
            issues: enrichedIssues,
            crossRepoApiCalls: result.crossRepoApiCalls || [],
            patterns: result.patterns || {},
            summary: {
                totalEndpoints: result.endpoints?.length || 0,
                issuesFound: enrichedIssues.length,
                bySeverity: this.groupBySeverity(enrichedIssues)
            },
            aiUsage: aiResponse.usage
        };
    }

    /**
     * Build API digest
     */
    buildApiDigest(apiFiles, routingFiles) {
        return {
            apiFiles: apiFiles.slice(0, 30).map(f => ({
                repository: f.repositoryName,
                repositoryType: f.repositoryType,
                path: f.path,
                content: f.content.substring(0, 3000)
            })),
            routingFiles: routingFiles.slice(0, 20).map(f => ({
                repository: f.repositoryName,
                repositoryType: f.repositoryType,
                path: f.path,
                content: f.content.substring(0, 3000)
            }))
        };
    }

    /**
     * Build API analysis prompt
     */
    buildApiPrompt(digest) {
        return `Analyze APIs ACROSS these repositories for correctness, security, and consistency.

KNOWN PRODUCTS:
${JSON.stringify(this.products?.map(p => ({
            name: p.name,
            roles: p.roles,
            contributingRepositories: p.contributingRepositories
        })) || [], null, 2)}

ROLE MAPPINGS:
${JSON.stringify(this.roleMapping?.apiPermissions?.slice(0, 25) || [], null, 2)}

API FILES (from multiple repos):
${digest.apiFiles.map(f => `
--- [${f.repository}] ${f.path} ---
${f.content}
`).join('\n')}

ROUTING/FRONTEND FILES (may call APIs in other repos):
${digest.routingFiles.map(f => `
--- [${f.repository}] ${f.path} ---
${f.content}
`).join('\n')}

TASK: Analyze APIs across repositories for:
1. PURPOSE - What does each endpoint do?
2. ERROR HANDLING - Is it appropriate?
3. INPUT VALIDATION - Does it validate inputs?
4. AUTH/AUTHZ - Is authentication and authorization enforced?
5. CROSS-REPO CALLS - Which frontend repos call which backend APIs?

RESPOND WITH JSON:
{
  "endpoints": [
    {
      "path": "/api/...",
      "method": "GET|POST|...",
      "repository": "which repo defines this endpoint",
      "purpose": "what this endpoint does",
      "product": "which product owns it",
      "intendedRoles": ["roles that should access"],
      "hasAuth": true/false,
      "hasValidation": true/false,
      "hasErrorHandling": true/false,
      "concerns": ["any concerns"]
    }
  ],
  "crossRepoApiCalls": [
    {
      "callerRepo": "frontend repo",
      "calledRepo": "backend repo",
      "endpoint": "/api/...",
      "purpose": "what this call does"
    }
  ],
  "issues": [
    {
      "type": "missing-auth|missing-validation|weak-error-handling|cross-repo-mismatch|other",
      "endpoint": "/api/...",
      "repository": "which repo",
      "file": "file path",
      "description": "what the issue is",
      "severity": "High|Medium|Low",
      "product": "affected product"
    }
  ],
  "patterns": {
    "responseFormat": "description of response format used",
    "authPattern": "how auth is handled across repos",
    "crossRepoConsistency": "how consistent APIs are across repos"
  }
}`;
    }

    /**
     * Enrich issues with three-layer explanations
     */
    async enrichIssues(issues) {
        const enriched = [];

        for (const issue of issues.slice(0, 30)) {
            const explanation = await this.ai.explainIssue({
                type: issue.type,
                file: issue.file,
                code: issue.endpoint,
                rawError: issue.description
            }, {
                product: issue.product,
                repository: issue.repository
            });

            enriched.push({
                ...issue,
                technical: explanation.technical || { error: issue.description },
                humanExplanation: explanation.humanExplanation || { whatHappens: issue.description },
                recommendation: explanation.recommendation || { suggestedFix: 'Review and fix' },
                severity: explanation.severity || { level: issue.severity, reasoning: 'Based on issue type' }
            });
        }

        return enriched;
    }

    /**
     * Group by severity
     */
    groupBySeverity(issues) {
        return {
            high: issues.filter(i => i.severity?.level === 'High' || i.severity === 'High').length,
            medium: issues.filter(i => i.severity?.level === 'Medium' || i.severity === 'Medium').length,
            low: issues.filter(i => i.severity?.level === 'Low' || i.severity === 'Low').length
        };
    }
}

export default AIApiAnalyzer;
