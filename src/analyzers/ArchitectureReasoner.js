/**
 * AI Architecture Reasoner - Multi-Repository Version
 * 
 * Analyzes architecture ACROSS repositories:
 * - Multi-repo design patterns
 * - Service boundaries
 * - Cross-repo dependencies
 * - Distributed system architecture
 */

import AIReasoningEngine from '../ai/AIReasoningEngine.js';

export class AIArchitectureReasoner {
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
    console.log(`🏗️ Phase 8: AI-Based Architecture Reasoning (cross-repo)...`);

    // Get unified digest
    const digest = {
      projectName: 'Multi-Repo Project',
      repositories: this.unifiedIndex.metadata.repositories,
      frameworks: this.unifiedIndex.metadata.frameworks,
      totalFiles: this.unifiedIndex.metadata.totalFiles,
      structure: this.getStructureSummary(),
      files: this.unifiedIndex.files.slice(0, 50).map(f => ({
        repository: f.repositoryName,
        path: f.path,
        category: f.category,
        content: f.content.substring(0, 2000)
      }))
    };

    // AI reasoning
    console.log('🤔 Reasoning about architecture across repositories...');
    const aiResponse = await this.ai.reason(this.buildArchitecturePrompt(digest), {
      purpose: 'architecture-reasoning',
      jsonMode: true,
      maxTokens: 4000
    });

    let result;
    try {
      result = JSON.parse(aiResponse.content);
    } catch {
      throw new Error('AI architecture analysis failed: Invalid response');
    }

    // Enrich concerns
    const enrichedConcerns = await this.enrichConcerns(result.concerns || []);

    console.log(`✅ Architecture analysis complete: ${enrichedConcerns.length} concerns identified`);

    return {
      patterns: result.patterns || {},
      multiRepoDesign: result.multiRepoDesign || {},
      concerns: enrichedConcerns,
      technicalDebt: result.technicalDebt || {},
      scalability: result.scalability || {},
      maintainability: result.maintainability || {},
      recommendations: result.recommendations || [],
      summary: result.summary,
      aiUsage: aiResponse.usage
    };
  }

  /**
   * Get structure summary
   */
  getStructureSummary() {
    const summary = [];

    for (const repo of this.unifiedIndex.repositories || []) {
      const repoFiles = this.unifiedIndex.files.filter(f => f.repositoryId === repo.id);
      summary.push(`\n=== ${repo.name} (${repo.type || 'unknown'}) ===`);
      summary.push(`Files: ${repoFiles.length}`);

      // Show category breakdown
      const categories = {};
      for (const f of repoFiles) {
        categories[f.category] = (categories[f.category] || 0) + 1;
      }
      for (const [cat, count] of Object.entries(categories)) {
        summary.push(`  ${cat}: ${count}`);
      }
    }

    return summary.join('\n');
  }

  /**
   * Build architecture analysis prompt
   */
  buildArchitecturePrompt(digest) {
    return `Analyze the ARCHITECTURE of this MULTI-REPOSITORY codebase.

REPOSITORIES:
${JSON.stringify(digest.repositories, null, 2)}

FRAMEWORKS DETECTED:
${JSON.stringify(digest.frameworks, null, 2)}

DETECTED PRODUCTS:
${JSON.stringify(this.products?.map(p => ({
      name: p.name,
      type: p.type,
      roles: p.roles,
      contributingRepositories: p.contributingRepositories
    })) || [], null, 2)}

STRUCTURE SUMMARY:
${digest.structure}

KEY FILES (from all repos):
${digest.files.map(f => `
--- [${f.repository}] ${f.path} [${f.category}] ---
${f.content}
`).join('\n')}

ANALYZE:

1. MULTI-REPO DESIGN
   - Is this a monorepo, polyrepo, or hybrid?
   - Are repo boundaries well-defined?
   - Does each repo have a clear responsibility?

2. SERVICE ARCHITECTURE
   - Monolith, microservices, or hybrid?
   - Are services properly isolated?
   - Are dependencies between repos clear?

3. CROSS-REPO CONCERNS
   - How do repos communicate?
   - Are there circular dependencies?
   - Is there proper separation of concerns?

4. PRODUCT-REPO MAPPING
   - Do products map cleanly to repos?
   - Are there confusing boundaries?

5. SCALABILITY & MAINTAINABILITY
   - Can repos be deployed independently?
   - Is code duplication minimal?
   - Are interfaces between repos well-defined?

RESPOND WITH JSON:
{
  "patterns": {
    "repoStrategy": "monorepo|polyrepo|hybrid",
    "architectureStyle": "monolith|microservices|modular-monolith|mixed",
    "communicationPattern": "REST|GraphQL|gRPC|message-queue|mixed",
    "layering": "good|partial|poor"
  },
  "multiRepoDesign": {
    "repoBoundaries": "clear|unclear|mixed",
    "responsibilityAssignment": "good|concerning|poor",
    "interRepoContracts": "well-defined|implicit|missing",
    "deploymentStrategy": "independent|coupled|unknown"
  },
  "concerns": [
    {
      "category": "cross-repo|structure|scalability|maintainability|debt",
      "type": "specific issue type",
      "severity": "High|Medium|Low",
      "description": "what the concern is",
      "affectedRepositories": ["repos affected"],
      "affectedProducts": ["products affected"],
      "businessImpact": "long-term business impact",
      "effortToFix": "low|medium|high"
    }
  ],
  "technicalDebt": {
    "level": "low|medium|high|critical",
    "indicators": ["debt indicators"],
    "priorityAreas": ["areas to address"]
  },
  "scalability": {
    "readiness": "ready|partial|not-ready",
    "bottlenecks": ["likely bottlenecks"],
    "recommendations": ["scaling recommendations"]
  },
  "maintainability": {
    "score": "good|moderate|poor",
    "strengths": ["good practices"],
    "weaknesses": ["areas needing improvement"]
  },
  "recommendations": [
    {
      "priority": "high|medium|low",
      "area": "what area",
      "action": "what to do",
      "affectedRepos": ["which repos"],
      "businessValue": "why it matters"
    }
  ],
  "summary": "Overall multi-repo architecture assessment"
}`;
  }

  /**
   * Enrich concerns with three-layer explanations
   */
  async enrichConcerns(concerns) {
    const enriched = [];

    for (const concern of concerns) {
      const explanation = await this.ai.explainIssue({
        type: concern.type,
        rawError: concern.description
      }, {
        product: concern.affectedProducts?.join(', ') || 'All',
        repositories: concern.affectedRepositories?.join(', ') || 'Multiple'
      });

      enriched.push({
        ...concern,
        technical: {
          error: concern.description,
          category: concern.category,
          affectedRepositories: concern.affectedRepositories || [],
          affectedProducts: concern.affectedProducts || []
        },
        humanExplanation: {
          whatHappens: explanation.humanExplanation?.whatHappens || concern.businessImpact,
          whenItOccurs: explanation.humanExplanation?.whenItOccurs || 'As system grows',
          whoIsAffected: explanation.humanExplanation?.whoIsAffected || 'Development team and users'
        },
        recommendation: explanation.recommendation || {
          suggestedFix: 'Address architectural concern',
          scalableApproach: 'Refactor for maintainability',
          bestPractice: 'Follow architectural best practices'
        },
        severity: {
          level: concern.severity,
          reasoning: explanation.severity?.reasoning || 'Based on long-term impact',
          userImpact: 'Affects feature delivery speed',
          businessImpact: concern.businessImpact || 'Technical debt accumulation',
          scalingImpact: 'Compounds as system grows'
        }
      });
    }

    return enriched;
  }
}

export default AIArchitectureReasoner;
