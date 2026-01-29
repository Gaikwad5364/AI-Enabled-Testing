/**
 * AI Security Analyzer - Multi-Repository Version
 * 
 * Analyzes security ACROSS repositories:
 * - Auth defined in one repo, consumed in others
 * - Secrets management across repos
 * - Cross-repo trust boundaries
 */

import AIReasoningEngine from '../ai/AIReasoningEngine.js';

export class AISecurityAnalyzer {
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
        console.log(`🛡️ Phase 6: AI-Based Security Baseline Analysis (cross-repo)...`);

        // Collect security context from ALL repos
        const securityContext = await this.collectCrossRepoSecurityContext();

        // AI reasoning
        console.log('🤔 Reasoning about security posture across repositories...');
        const aiResponse = await this.ai.reason(this.buildSecurityPrompt(securityContext), {
            purpose: 'security-reasoning',
            jsonMode: true,
            maxTokens: 4000
        });

        let result;
        try {
            result = JSON.parse(aiResponse.content);
        } catch {
            throw new Error('AI security analysis failed: Invalid response');
        }

        // Enrich findings
        const enrichedFindings = await this.enrichFindings(result.findings || []);

        console.log(`✅ Security analysis complete: ${enrichedFindings.length} findings across repos`);

        return {
            findings: enrichedFindings,
            categories: {
                authentication: result.authentication || {},
                authorization: result.authorization || {},
                dataProtection: result.dataProtection || {},
                configuration: result.configuration || {},
                crossRepoSecurity: result.crossRepoSecurity || {}
            },
            overallScore: this.calculateScore(enrichedFindings),
            summary: result.summary,
            aiUsage: aiResponse.usage
        };
    }

    /**
     * Collect security context from all repos
     */
    async collectCrossRepoSecurityContext() {
        const context = {
            repositories: this.unifiedIndex.metadata.repositories,
            authFiles: [],
            configFiles: [],
            envFiles: []
        };

        // Auth files from all repos
        const authFiles = this.unifiedIndex.files.filter(f => f.category === 'auth');
        context.authFiles = authFiles.slice(0, 20).map(f => ({
            repository: f.repositoryName,
            path: f.path,
            content: f.content.substring(0, 2500)
        }));

        // Config files from all repos
        const configFiles = this.unifiedIndex.files.filter(f => f.category === 'config');
        context.configFiles = configFiles.slice(0, 15).map(f => ({
            repository: f.repositoryName,
            path: f.path,
            content: f.content.substring(0, 2000)
        }));

        return context;
    }

    /**
     * Build security analysis prompt
     */
    buildSecurityPrompt(context) {
        return `Analyze security posture ACROSS these repositories.

REPOSITORIES:
${JSON.stringify(context.repositories, null, 2)}

KNOWN PRODUCTS:
${JSON.stringify(this.products?.map(p => ({
            name: p.name,
            roles: p.roles,
            contributingRepositories: p.contributingRepositories
        })) || [], null, 2)}

CROSS-REPO AUTH FLOW:
${JSON.stringify(this.roleMapping?.crossRepoAuthFlow || {}, null, 2)}

AUTHENTICATION FILES (from all repos):
${context.authFiles.map(f => `--- [${f.repository}] ${f.path} ---\n${f.content}`).join('\n\n')}

CONFIGURATION FILES (from all repos):
${context.configFiles.map(f => `--- [${f.repository}] ${f.path} ---\n${f.content}`).join('\n\n')}

TASK: Analyze security ACROSS ALL REPOSITORIES:

1. AUTHENTICATION
   - Is auth consistent across repos?
   - Are tokens validated the same way everywhere?
   - Are there auth gaps between repos?

2. AUTHORIZATION
   - Is role enforcement consistent across repos?
   - Can a user bypass auth by targeting a different repo's API?

3. CROSS-REPO SECURITY
   - Are secrets shared securely between repos?
   - Are there trust boundary violations?
   - Is service-to-service auth properly handled?

4. CONFIGURATION
   - Are security configs consistent?
   - Are there exposed secrets in any repo?

RESPOND WITH JSON:
{
  "findings": [
    {
      "category": "authentication|authorization|dataProtection|configuration|crossRepo",
      "type": "specific issue type",
      "severity": "High|Medium|Low",
      "description": "what the issue is",
      "affectedRepositories": ["repos affected"],
      "exploitability": "how easy to exploit",
      "impact": "what damage could occur",
      "affectedProducts": ["which products"],
      "crossRepoImplication": "how this affects multiple repos"
    }
  ],
  "authentication": {
    "consistency": "consistent|inconsistent|unknown",
    "notes": "..."
  },
  "authorization": {
    "consistency": "consistent|inconsistent|unknown",
    "notes": "..."
  },
  "crossRepoSecurity": {
    "serviceToServiceAuth": "present|missing|unknown",
    "sharedSecrets": "secure|exposed|unknown",
    "trustBoundaries": "clear|unclear|violated"
  },
  "dataProtection": {
    "notes": "..."
  },
  "configuration": {
    "notes": "..."
  },
  "summary": "Overall cross-repo security assessment"
}`;
    }

    /**
     * Enrich findings
     */
    async enrichFindings(findings) {
        const enriched = [];

        for (const finding of findings) {
            const explanation = await this.ai.explainIssue({
                type: finding.type,
                rawError: finding.description
            }, {
                product: finding.affectedProducts?.join(', ') || 'All',
                repositories: finding.affectedRepositories?.join(', ') || 'Multiple'
            });

            enriched.push({
                ...finding,
                technical: explanation.technical || { error: finding.description },
                humanExplanation: explanation.humanExplanation || { whatHappens: finding.description },
                recommendation: explanation.recommendation || { suggestedFix: 'Review security configuration' },
                severity: {
                    level: finding.severity,
                    reasoning: explanation.severity?.reasoning || 'Based on security impact',
                    userImpact: explanation.severity?.userImpact || finding.impact,
                    businessImpact: explanation.severity?.businessImpact || 'Security risk',
                    scalingImpact: explanation.severity?.scalingImpact || 'Increases attack surface'
                }
            });
        }

        return enriched;
    }

    /**
     * Calculate security score
     */
    calculateScore(findings) {
        let score = 100;

        for (const finding of findings) {
            if (finding.severity === 'High') score -= 15;
            else if (finding.severity === 'Medium') score -= 8;
            else score -= 3;
        }

        return Math.max(0, score);
    }
}

export default AISecurityAnalyzer;
