/**
 * AI Reasoning Engine - Cloud Version
 * 
 * ═══════════════════════════════════════════════════════════════════
 * TRUST & RELIABILITY LAYER COMPLIANT
 * ═══════════════════════════════════════════════════════════════════
 * 
 * CRITICAL RULES:
 * 1. AI NEVER reads raw source code
 * 2. AI ONLY reads structured facts with confidence scores
 * 3. AI MUST respect fact confidence when reasoning
 * 4. AI MUST NOT overstate conclusions when confidence is low
 * 5. AI MUST distinguish verified vs inferred findings
 * 
 * Every AI response includes:
 * - Confidence score (0-1)
 * - Confidence reasoning
 * - Verification level (verified/inferred)
 */

import OpenAI from 'openai';

export class AICloudReasoningEngine {
  constructor(config = {}) {
    this.apiKey = config.apiKey || process.env.OPENAI_API_KEY;
    this.model = config.model || process.env.OPENAI_MODEL || 'gpt-4-turbo-preview';

    if (!this.apiKey) {
      throw new Error('OpenAI API key is required for AI reasoning');
    }

    this.client = new OpenAI({ apiKey: this.apiKey });

    // Token tracking for cost optimization
    this.tokenUsage = {
      totalTokens: 0,
      promptTokens: 0,
      completionTokens: 0,
      calls: 0
    };

    // Cost per 1K tokens (GPT-4 Turbo pricing)
    this.costPer1kInput = 0.01;
    this.costPer1kOutput = 0.03;
  }

  /**
   * Get current token usage and cost estimate
   */
  getUsageStats() {
    const inputCost = (this.tokenUsage.promptTokens / 1000) * this.costPer1kInput;
    const outputCost = (this.tokenUsage.completionTokens / 1000) * this.costPer1kOutput;

    return {
      ...this.tokenUsage,
      estimatedCostUSD: inputCost + outputCost,
      estimatedCostINR: (inputCost + outputCost) * 83
    };
  }

  /**
   * Prepare facts for AI with confidence information
   */
  prepareFactsForAI(facts, maxFacts = 30) {
    if (!facts || !Array.isArray(facts)) return [];

    return facts.slice(0, maxFacts).map(f => ({
      factType: f.factType,
      confidence: f.confidence,
      confidenceReason: f.confidenceReason,
      extractionMethod: f.extractionMethod,
      source: {
        repository: f.source?.repository,
        file: f.source?.file
      },
      data: f.data
    }));
  }

  /**
   * Calculate aggregated confidence for a set of facts
   */
  calculateAggregatedConfidence(facts) {
    if (!facts || facts.length === 0) return { average: 0, min: 0, max: 0 };

    const confidences = facts.map(f => f.confidence || 0);
    return {
      average: Math.round((confidences.reduce((a, b) => a + b, 0) / confidences.length) * 100) / 100,
      min: Math.min(...confidences),
      max: Math.max(...confidences)
    };
  }

  /**
   * Build confidence guidance for AI prompts
   */
  buildConfidenceGuidance(factConfidence) {
    return `
═══════════════════════════════════════════════════════════════════
CONFIDENCE GUIDANCE (MANDATORY)
═══════════════════════════════════════════════════════════════════
The facts provided have the following confidence characteristics:
- Average confidence: ${(factConfidence.average * 100).toFixed(0)}%
- Minimum confidence: ${(factConfidence.min * 100).toFixed(0)}%
- Maximum confidence: ${(factConfidence.max * 100).toFixed(0)}%

YOU MUST:
1. Respect individual fact confidence when drawing conclusions
2. NEVER state high certainty if underlying facts have low confidence
3. Clearly distinguish between "verified" (high confidence) and "inferred" (low confidence) findings
4. When confidence is below 70%, explicitly note uncertainty
5. Your conclusion confidence CANNOT exceed the average input confidence

CONFIDENCE LABELS:
- High (≥80%): Can be stated as fact
- Medium (50-79%): Should be qualified with "likely" or "appears to"
- Low (<50%): MUST include "may", "possibly", "requires verification"

DO NOT fabricate certainty. Trust > completeness.
═══════════════════════════════════════════════════════════════════`;
  }

  /**
   * Reason about product boundaries from structured facts
   */
  async reasonProductBoundaries(facts) {
    console.log('🧠 AI: Reasoning about product boundaries from facts...');

    const endpointFacts = this.prepareFactsForAI(facts.apiFacts?.facts || [], 40);
    const crossRepoFacts = this.prepareFactsForAI(facts.crossRepoFacts?.facts || [], 20);
    const productCandidates = facts.crossRepoFacts?.productCandidates || [];

    const allInputFacts = [...endpointFacts, ...crossRepoFacts];
    const factConfidence = this.calculateAggregatedConfidence(allInputFacts);

    const prompt = `You are analyzing a SaaS platform based on STRUCTURED FACTS with CONFIDENCE SCORES.
You do NOT have access to raw source code. You reason ONLY about extracted facts.

${this.buildConfidenceGuidance(factConfidence)}

═══════════════════════════════════════════════════════════════════
REPOSITORY CLASSIFICATIONS:
${JSON.stringify(facts.crossRepoFacts?.repoClassifications || {}, null, 2)}

ENDPOINT FACTS (with confidence):
${JSON.stringify(endpointFacts, null, 2)}

PRODUCT CANDIDATES (from deterministic analysis):
${JSON.stringify(productCandidates.map(p => ({
      productName: p.data?.productName,
      productType: p.data?.productType,
      confidence: p.confidence,
      confidenceReason: p.confidenceReason,
      indicators: p.data?.indicators
    })), null, 2)}

ROLES FOUND:
${JSON.stringify(facts.authFacts?.summary?.rolesFound || [], null, 2)}
═══════════════════════════════════════════════════════════════════

TASK: Identify logical PRODUCTS in this platform.
Your conclusions MUST respect fact confidence levels.

RESPOND WITH JSON:
{
  "products": [
    {
      "name": "Product Name",
      "type": "productType",
      "description": "What this product does",
      "roles": ["roles that access this product"],
      "contributingRepositories": [
        { "repositoryName": "repo-name", "role": "frontend|backend|auth|shared" }
      ],
      "verificationLevel": "verified|inferred",
      "confidence": 0.0-1.0,
      "confidenceReason": "Why this confidence level, citing fact confidence"
    }
  ],
  "platformSummary": "Brief description (include confidence caveat if low)",
  "crossProductRelationships": ["relationships between products"],
  "lowConfidenceWarnings": ["findings that require manual verification"]
}`;

    const response = await this.call(prompt, { jsonMode: true, maxTokens: 2000 });

    try {
      const result = JSON.parse(response.content);
      // Ensure all products have verification level
      if (result.products) {
        result.products = result.products.map(p => ({
          ...p,
          verificationLevel: p.verificationLevel || (p.confidence >= 0.7 ? 'verified' : 'inferred'),
          confidenceLabel: this.getConfidenceLabel(p.confidence)
        }));
      }
      return result;
    } catch {
      return { products: [], error: 'Failed to parse AI response' };
    }
  }

  /**
   * Reason about security risks from structured facts
   */
  async reasonSecurityRisks(facts) {
    console.log('🧠 AI: Reasoning about security risks from facts...');

    // Get facts with their confidence
    const unprotectedEndpoints = (facts.apiFacts?.facts || [])
      .filter(f => f.data?.middleware?.length === 0)
      .slice(0, 20);

    const highRiskEndpoints = (facts.apiFacts?.facts || [])
      .filter(f => f.data?.riskIndicators?.length > 0)
      .slice(0, 20);

    const securityIssues = (facts.staticFacts?.facts || [])
      .filter(f => f.data?.category === 'security')
      .slice(0, 30);

    const allInputFacts = [...unprotectedEndpoints, ...highRiskEndpoints, ...securityIssues];
    const factConfidence = this.calculateAggregatedConfidence(allInputFacts);

    const prompt = `You are a security analyst reviewing STRUCTURED FACTS with CONFIDENCE SCORES.
You do NOT have access to raw source code.

${this.buildConfidenceGuidance(factConfidence)}

═══════════════════════════════════════════════════════════════════
AUTHENTICATION SUMMARY:
- Methods used: ${JSON.stringify(facts.authFacts?.summary?.authMethodsUsed || [])}
- Roles found: ${JSON.stringify(facts.authFacts?.summary?.rolesFound || [])}
- Cross-repo auth flow: ${JSON.stringify(facts.authFacts?.crossRepoAuthFlow || {})}

UNPROTECTED ENDPOINTS (with confidence):
${JSON.stringify(unprotectedEndpoints.map(e => ({
      endpoint: e.data?.endpoint,
      confidence: e.confidence,
      confidenceReason: e.confidenceReason,
      repository: e.source?.repository,
      dbAction: e.data?.dbAction
    })), null, 2)}

HIGH RISK ENDPOINTS (with confidence):
${JSON.stringify(highRiskEndpoints.map(e => ({
      endpoint: e.data?.endpoint,
      confidence: e.confidence,
      riskIndicators: e.data?.riskIndicators,
      dbAction: e.data?.dbAction
    })), null, 2)}

STATIC SECURITY ISSUES (with confidence):
${JSON.stringify(securityIssues.map(i => ({
      type: i.data?.issueType,
      severity: i.data?.severity,
      confidence: i.confidence,
      confidenceReason: i.confidenceReason,
      repository: i.source?.repository,
      file: i.source?.file
    })), null, 2)}
═══════════════════════════════════════════════════════════════════

TASK: Identify security risks. RESPECT CONFIDENCE LEVELS.
If fact confidence is low, your findings MUST reflect uncertainty.

RESPOND WITH JSON:
{
  "overallRiskLevel": "low|medium|high|critical",
  "score": 0-100,
  "findings": [
    {
      "type": "finding-type",
      "severity": "High|Medium|Low",
      "title": "Short title",
      "humanExplanation": "What this means for your business (non-technical)",
      "technicalDetail": "Technical description",
      "affectedRepositories": ["repo names"],
      "recommendation": "How to fix this",
      "verificationLevel": "verified|inferred",
      "confidence": 0.0-1.0,
      "confidenceReason": "Why this confidence, based on input fact confidence",
      "requiresVerification": true/false
    }
  ],
  "positives": ["security practices that are good"],
  "priorities": ["ordered list of what to fix first"],
  "lowConfidenceWarnings": ["findings that require developer verification"]
}`;

    const response = await this.call(prompt, { jsonMode: true, maxTokens: 2500 });

    try {
      const result = JSON.parse(response.content);
      // Ensure all findings have proper labels
      if (result.findings) {
        result.findings = result.findings.map(f => ({
          ...f,
          verificationLevel: f.verificationLevel || (f.confidence >= 0.7 ? 'verified' : 'inferred'),
          confidenceLabel: this.getConfidenceLabel(f.confidence),
          requiresVerification: f.confidence < 0.7
        }));
      }
      return result;
    } catch {
      return { findings: [], error: 'Failed to parse AI response' };
    }
  }

  /**
   * Reason about API quality and correctness
   */
  async reasonAPIQuality(facts, products) {
    console.log('🧠 AI: Reasoning about API quality from facts...');

    const endpointFacts = this.prepareFactsForAI(facts.apiFacts?.facts || [], 30);
    const factConfidence = this.calculateAggregatedConfidence(endpointFacts);

    const prompt = `You are an API architect reviewing STRUCTURED FACTS with CONFIDENCE SCORES.
You do NOT have access to raw source code.

${this.buildConfidenceGuidance(factConfidence)}

═══════════════════════════════════════════════════════════════════
PRODUCTS:
${JSON.stringify(products.map(p => ({
      name: p.name,
      type: p.type,
      roles: p.roles,
      confidence: p.confidence
    })), null, 2)}

ENDPOINT FACTS (with confidence):
${JSON.stringify(endpointFacts, null, 2)}

SUMMARY:
- Total endpoints: ${facts.apiFacts?.totalEndpoints || 0}
- By method: ${JSON.stringify(facts.apiFacts?.summary?.byMethod || {})}
- Average confidence: ${(facts.apiFacts?.summary?.averageConfidence * 100).toFixed(0)}%
═══════════════════════════════════════════════════════════════════

TASK: Analyze API quality. RESPECT CONFIDENCE LEVELS.

RESPOND WITH JSON:
{
  "overallQuality": "poor|fair|good|excellent",
  "score": 0-100,
  "findings": [
    {
      "type": "api-issue-type",
      "severity": "High|Medium|Low",
      "humanExplanation": "What this means (non-technical)",
      "technicalDetail": "Technical description",
      "affectedEndpoints": ["endpoints affected"],
      "recommendation": "How to fix",
      "verificationLevel": "verified|inferred",
      "confidence": 0.0-1.0,
      "confidenceReason": "Why this confidence level"
    }
  ],
  "patterns": {
    "good": ["good API patterns observed"],
    "concerning": ["concerning patterns"]
  },
  "byProduct": {
    "productName": { "endpointCount": 0, "issues": 0, "quality": "grade" }
  },
  "lowConfidenceWarnings": ["findings requiring verification"]
}`;

    const response = await this.call(prompt, { jsonMode: true, maxTokens: 2000 });

    try {
      const result = JSON.parse(response.content);
      if (result.findings) {
        result.findings = result.findings.map(f => ({
          ...f,
          verificationLevel: f.verificationLevel || (f.confidence >= 0.7 ? 'verified' : 'inferred'),
          confidenceLabel: this.getConfidenceLabel(f.confidence)
        }));
      }
      return result;
    } catch {
      return { findings: [], error: 'Failed to parse AI response' };
    }
  }

  /**
   * Generate founder-readable executive summary
   */
  async generateExecutiveSummary(allFacts, products, securityFindings, apiFindings) {
    console.log('🧠 AI: Generating executive summary...');

    // Calculate overall confidence of inputs
    const securityConfidence = this.calculateAggregatedConfidence(
      securityFindings?.findings?.map(f => ({ confidence: f.confidence })) || []
    );

    const prompt = `You are a senior technical advisor explaining analysis results to a non-technical founder.
Translate technical findings into business impact and clear action items.

${this.buildConfidenceGuidance(securityConfidence)}

CRITICAL: Be HONEST about uncertainty. Founders trust honesty over false confidence.

═══════════════════════════════════════════════════════════════════
PLATFORM OVERVIEW:
- Repositories: ${allFacts.crossRepoFacts?.repositories?.length || 0}
- Products identified: ${products?.length || 0}
- Total API endpoints: ${allFacts.apiFacts?.totalEndpoints || 0}
- Overall fact confidence: ${(allFacts.apiFacts?.summary?.averageConfidence * 100 || 0).toFixed(0)}%

PRODUCTS (with confidence):
${JSON.stringify(products?.map(p => ({
      name: p.name,
      confidence: p.confidence,
      verificationLevel: p.verificationLevel
    })) || [], null, 2)}

SECURITY SUMMARY:
- Overall risk: ${securityFindings?.overallRiskLevel || 'unknown'}
- Security score: ${securityFindings?.score || 0}/100
- High severity findings: ${securityFindings?.findings?.filter(f => f.severity === 'High').length || 0}
- Low confidence warnings: ${securityFindings?.lowConfidenceWarnings?.length || 0}

API QUALITY:
- Overall quality: ${apiFindings?.overallQuality || 'unknown'}
- Quality score: ${apiFindings?.score || 0}/100
═══════════════════════════════════════════════════════════════════

TASK: Write an HONEST executive summary.
Include confidence levels and explicitly note uncertainties.
Do NOT overstate findings. Trust > comprehensiveness.

RESPOND WITH JSON:
{
  "headline": "One line assessment (include confidence qualifier if needed)",
  "assessment": "2-3 paragraph overall assessment (be honest about uncertainty)",
  "workingWell": ["things that are good"],
  "immediateActions": [
    {
      "priority": 1,
      "action": "What to do",
      "businessImpact": "Why it matters",
      "effort": "low|medium|high",
      "confidence": 0.0-1.0,
      "requiresVerification": true/false
    }
  ],
  "businessRisk": {
    "level": "low|medium|high",
    "explanation": "What this means for your business",
    "confidenceCaveat": "Uncertainty note if confidence is low"
  },
  "overallScores": {
    "security": 0-100,
    "codeQuality": 0-100,
    "architecture": 0-100,
    "readiness": "not-ready|needs-work|almost-ready|production-ready"
  },
  "trustStatement": "Honest statement about what we know vs what we're unsure about",
  "requiresVerification": ["list of findings that need developer verification"]
}`;

    const response = await this.call(prompt, { jsonMode: true, maxTokens: 2000 });

    try {
      return JSON.parse(response.content);
    } catch {
      return { headline: 'Analysis complete', error: 'Failed to parse AI response' };
    }
  }

  /**
   * Get confidence label
   */
  getConfidenceLabel(confidence) {
    if (confidence >= 0.8) return 'high';
    if (confidence >= 0.5) return 'medium';
    return 'low';
  }

  /**
   * Core API call method with token tracking
   */
  async call(prompt, options = {}) {
    const { jsonMode = false, maxTokens = 1500 } = options;

    try {
      const response = await this.client.chat.completions.create({
        model: this.model,
        messages: [
          {
            role: 'system',
            content: `You are an expert software analyst. You reason about STRUCTURED FACTS with CONFIDENCE SCORES.

CRITICAL RULES:
1. Never read raw code - only structured facts
2. ALWAYS respect fact confidence when drawing conclusions
3. Never state high certainty when facts have low confidence
4. Distinguish "verified" (high confidence) from "inferred" (low confidence)
5. Be honest about uncertainty - trust > comprehensiveness
6. Include confidence scores and reasoning in all findings

Your responses MUST be accurate, honest, and actionable.`
          },
          { role: 'user', content: prompt }
        ],
        temperature: 0.3,
        max_tokens: maxTokens,
        response_format: jsonMode ? { type: 'json_object' } : undefined
      });

      // Track token usage
      if (response.usage) {
        this.tokenUsage.promptTokens += response.usage.prompt_tokens;
        this.tokenUsage.completionTokens += response.usage.completion_tokens;
        this.tokenUsage.totalTokens += response.usage.total_tokens;
        this.tokenUsage.calls++;
      }

      return {
        content: response.choices[0]?.message?.content || '',
        usage: response.usage
      };
    } catch (error) {
      console.error('AI reasoning error:', error.message);
      throw error;
    }
  }
}

export default AICloudReasoningEngine;
