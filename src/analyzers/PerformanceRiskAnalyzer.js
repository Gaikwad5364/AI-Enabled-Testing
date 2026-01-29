/**
 * AI Performance Analyzer - Multi-Repository Version
 * 
 * Analyzes performance risks ACROSS repositories:
 * - Cross-repo API call chains
 * - Distributed system bottlenecks
 * - Service-to-service latency risks
 */

import AIReasoningEngine from '../ai/AIReasoningEngine.js';

export class AIPerformanceAnalyzer {
    constructor(unifiedIndex, products, config = {}) {
        this.unifiedIndex = unifiedIndex;
        this.products = products;
        this.ai = new AIReasoningEngine(config);
    }

    /**
     * Main analysis method
     */
    async analyze() {
        console.log(`⚡ Phase 7: AI-Based Performance Risk Analysis (cross-repo)...`);

        // Collect performance context from ALL repos
        const codeContext = await this.collectCrossRepoPerformanceContext();

        // AI reasoning
        console.log('🤔 Reasoning about scaling risks across repositories...');
        const aiResponse = await this.ai.reason(this.buildPerformancePrompt(codeContext), {
            purpose: 'architecture-reasoning',
            jsonMode: true,
            maxTokens: 4000
        });

        let result;
        try {
            result = JSON.parse(aiResponse.content);
        } catch {
            throw new Error('AI performance analysis failed: Invalid response');
        }

        // Enrich risks
        const enrichedRisks = await this.enrichRisks(result.risks || []);

        console.log(`✅ Performance analysis complete: ${enrichedRisks.length} scaling risks identified`);

        return {
            risks: enrichedRisks,
            patterns: result.patterns || {},
            scalingProject: result.scalingProjection || {},
            criticalPaths: result.criticalPaths || [],
            crossRepoConcerns: result.crossRepoConcerns || [],
            summary: result.summary,
            aiUsage: aiResponse.usage
        };
    }

    /**
     * Collect performance context from all repos
     */
    async collectCrossRepoPerformanceContext() {
        const relevantPatterns = ['service', 'controller', 'handler', 'model', 'query', 'database', 'db', 'repo', 'client'];

        const relevantFiles = this.unifiedIndex.files.filter(f => {
            const pathLower = f.path.toLowerCase();
            return relevantPatterns.some(p => pathLower.includes(p));
        });

        return relevantFiles.slice(0, 30).map(f => ({
            repository: f.repositoryName,
            repositoryType: f.repositoryType,
            path: f.path,
            content: f.content.substring(0, 2500)
        }));
    }

    /**
     * Build performance analysis prompt
     */
    buildPerformancePrompt(codeContext) {
        return `Analyze this MULTI-REPOSITORY codebase for SCALING RISKS.

REPOSITORIES:
${JSON.stringify(this.unifiedIndex.metadata.repositories, null, 2)}

KNOWN PRODUCTS:
${JSON.stringify(this.products?.map(p => ({
            name: p.name,
            type: p.type,
            contributingRepositories: p.contributingRepositories
        })) || [], null, 2)}

CODE FILES (from all repos):
${codeContext.map(f => `
--- [${f.repository}] ${f.path} ---
${f.content}
`).join('\n')}

ANALYZE FOR:

1. SINGLE-REPO ISSUES
   - N+1 query problems
   - Missing pagination
   - Blocking I/O

2. CROSS-REPO ISSUES
   - API call chains spanning repos
   - Service-to-service latency
   - Cascading failures between repos
   - Missing circuit breakers for cross-repo calls

3. DISTRIBUTED SYSTEM CONCERNS
   - Data consistency across repos
   - Cache invalidation across services
   - Retry storms between services

RESPOND WITH JSON:
{
  "risks": [
    {
      "type": "n+1-query|missing-pagination|blocking-io|cross-repo-chain|cascading-failure|retry-storm",
      "severity": "High|Medium|Low",
      "repository": "which repo (or 'cross-repo')",
      "file": "file path if applicable",
      "description": "what the risk is",
      "currentImpact": "impact at current scale",
      "scaledImpact": "impact at 10x, 100x scale",
      "product": "affected product"
    }
  ],
  "crossRepoConcerns": [
    {
      "type": "api-chain|service-dependency|data-sync",
      "sourceRepo": "calling repo",
      "targetRepo": "called repo",
      "concern": "what the concern is",
      "recommendation": "how to address"
    }
  ],
  "patterns": {
    "databaseAccess": "summary",
    "crossRepoCallPatterns": "how repos communicate",
    "caching": "caching strategy observed"
  },
  "scalingProjection": {
    "currentCapacity": "estimated load handling",
    "bottlenecks": ["first bottlenecks"],
    "recommendations": ["scaling recommendations"]
  },
  "criticalPaths": [
    {
      "path": "user journey path",
      "repositories": ["repos involved"],
      "concerns": ["performance concerns"]
    }
  ],
  "summary": "Overall cross-repo performance assessment"
}`;
    }

    /**
     * Enrich risks with three-layer explanations
     */
    async enrichRisks(risks) {
        const enriched = [];

        for (const risk of risks) {
            const explanation = await this.ai.explainIssue({
                type: risk.type,
                file: risk.file,
                rawError: risk.description
            }, {
                product: risk.product || 'All',
                repository: risk.repository || 'Cross-repo'
            });

            enriched.push({
                ...risk,
                technical: explanation.technical || { error: risk.description },
                humanExplanation: {
                    whatHappens: explanation.humanExplanation?.whatHappens || `Performance degrades: ${risk.type}`,
                    whenItOccurs: explanation.humanExplanation?.whenItOccurs || 'Under increased load',
                    whoIsAffected: explanation.humanExplanation?.whoIsAffected || 'All users during peak times'
                },
                recommendation: explanation.recommendation || {
                    suggestedFix: 'Optimize the identified pattern',
                    scalableApproach: 'Implement proper caching and pagination',
                    bestPractice: 'Follow performance best practices'
                },
                severity: {
                    level: risk.severity,
                    reasoning: explanation.severity?.reasoning || 'Based on scaling impact',
                    userImpact: risk.currentImpact || 'Slow response times',
                    businessImpact: 'User experience degradation',
                    scalingImpact: risk.scaledImpact || 'System becomes unusable at scale'
                }
            });
        }

        return enriched;
    }
}

export default AIPerformanceAnalyzer;
