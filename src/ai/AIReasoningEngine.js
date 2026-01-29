/**
 * AI Reasoning Engine
 * 
 * This is the CORE intelligence layer of the platform.
 * All semantic understanding, inference, and reasoning flows through this engine.
 * 
 * The AI is the source of truth for:
 * - Product boundary inference
 * - Role and permission intent mapping
 * - API purpose understanding
 * - Architectural reasoning
 * - Failure explanation generation
 * - Risk prioritization
 * 
 * Deterministic tools (regex, file scanning) are execution helpers only.
 * They provide raw data; the AI provides meaning.
 */

import OpenAI from 'openai';
import fs from 'fs';
import path from 'path';

export class AIReasoningEngine {
    constructor(config = {}) {
        this.apiKey = config.apiKey || process.env.OPENAI_API_KEY;

        if (!this.apiKey) {
            throw new Error('OPENAI_API_KEY is required. Set it in .env or pass via config.');
        }

        this.client = new OpenAI({ apiKey: this.apiKey });
        this.model = config.model || 'gpt-4-turbo-preview';
        this.reasoningLog = [];
    }

    /**
     * Core reasoning method - all AI inference flows through here
     */
    async reason(prompt, context = {}) {
        const systemPrompt = this.buildSystemPrompt(context.purpose);

        const startTime = Date.now();

        try {
            const response = await this.client.chat.completions.create({
                model: this.model,
                messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: prompt }
                ],
                temperature: context.temperature || 0.3,
                max_tokens: context.maxTokens || 4000,
                response_format: context.jsonMode ? { type: 'json_object' } : undefined
            });

            const result = {
                content: response.choices[0].message.content,
                usage: response.usage,
                duration: Date.now() - startTime
            };

            // Log reasoning for transparency
            this.reasoningLog.push({
                timestamp: new Date().toISOString(),
                purpose: context.purpose,
                promptLength: prompt.length,
                responseLength: result.content.length,
                tokens: result.usage,
                duration: result.duration
            });

            return result;

        } catch (error) {
            console.error('AI Reasoning Error:', error.message);
            throw new Error(`AI reasoning failed: ${error.message}`);
        }
    }

    /**
     * Builds context-aware system prompts
     */
    buildSystemPrompt(purpose) {
        const basePrompt = `You are an expert senior software architect and QA engineer analyzing a multi-product software system.

Your role is to provide deep technical analysis while explaining findings in ways that non-technical founders can understand.

CRITICAL PRINCIPLES:
1. Multi-product systems have distinct logical products (user apps, admin panels, partner dashboards) that share backends
2. Products are defined by USER JOURNEYS, not folder structure
3. Always identify which product and role an issue affects
4. Never suggest auto-fixing code - provide recommendations only
5. Be precise about technical details while clear about business impact

You must reason based on:
- Intent and purpose of code, not just patterns
- User journey implications
- Business risk and scaling concerns
- Security boundaries between products`;

        const purposePrompts = {
            'product-discovery': `${basePrompt}

CURRENT TASK: Product Boundary Discovery
Analyze the codebase structure, routing, authentication, and API patterns to identify distinct logical products.

A "product" is a distinct user-facing application with its own:
- User journey
- Authentication context or role
- Set of features and screens
- API surface

Common products in multi-product platforms:
- User App (customer-facing features)
- Admin Panel (internal management)
- Partner Dashboard (B2B features)
- Scanner/Operational App (field operations)
- Public Website (marketing/landing)

The Shared Backend serves all products but is NOT a product itself.

Output your analysis as structured JSON.`,

            'role-mapping': `${basePrompt}

CURRENT TASK: Role & Permission Intelligence
Analyze authentication and authorization patterns to understand:
- What roles exist in the system
- Which APIs and flows belong to which roles
- Where role boundaries may be weak or missing
- Which endpoints may be overpowered (too much access)

Focus on INTENT, not just keywords. Understand what each role SHOULD be able to do versus what the code ALLOWS.

Output your analysis as structured JSON.`,

            'api-analysis': `${basePrompt}

CURRENT TASK: API Intent & Correctness Analysis
Analyze API definitions to understand:
- The PURPOSE of each endpoint
- Whether error handling is appropriate
- Whether input validation exists
- Whether authentication/authorization is properly enforced
- Response format consistency

For each issue found, explain:
1. The technical problem
2. When it would occur (user scenario)
3. The business/user impact
4. The recommended fix`,

            'security-reasoning': `${basePrompt}

CURRENT TASK: Security Baseline Reasoning
Analyze security patterns to identify:
- Authentication weaknesses
- Authorization gaps
- Data exposure risks
- Configuration vulnerabilities

For each finding, reason about:
- Exploitability (how easy to abuse)
- Impact (what damage could occur)
- Which products and roles are affected`,

            'architecture-reasoning': `${basePrompt}

CURRENT TASK: Architecture Analysis
Analyze the system architecture to identify:
- Structural patterns and anti-patterns
- Scaling risks
- Maintainability concerns
- Technical debt indicators

Reason about how these affect the business long-term.`,

            'issue-explanation': `${basePrompt}

CURRENT TASK: Issue Explanation
You are given a technical issue. You must produce:

Layer 1 - Technical Truth:
- Exact error/condition
- File and location
- Code involved

Layer 2 - Human Explanation:
- What happens from user perspective
- When this occurs
- Who is affected

Layer 3 - Recommendation:
- Specific fix suggestion
- Scalable approach
- Best practice reference

Include severity (High/Medium/Low) with reasoning.`,

            'risk-prioritization': `${basePrompt}

CURRENT TASK: Risk Prioritization
Given a set of issues, prioritize based on:
- User impact (who is blocked/affected)
- Business impact (revenue, trust, legal)
- Scaling impact (will it get worse with growth)
- Fix complexity (quick win vs major refactor)

Provide a prioritized list with reasoning for each placement.`
        };

        return purposePrompts[purpose] || basePrompt;
    }

    /**
     * Semantic understanding of file content
     */
    async understandFile(filePath, content, purpose) {
        const truncatedContent = this.truncateForContext(content, 8000);

        const prompt = `Analyze this file: ${filePath}

\`\`\`
${truncatedContent}
\`\`\`

Purpose: ${purpose}

Provide a structured analysis based on the purpose.`;

        return this.reason(prompt, { purpose });
    }

    /**
     * Batch analysis of multiple files with context
     */
    async analyzeCodebase(files, purpose) {
        // Build a digest of the codebase for context
        const digest = files.map(f => `${f.path}:\n${this.truncateForContext(f.content, 500)}`).join('\n\n---\n\n');

        const truncatedDigest = this.truncateForContext(digest, 30000);

        const prompt = `Analyze this codebase:

${truncatedDigest}

Provide comprehensive analysis based on your understanding of the code structure, patterns, and intent.`;

        return this.reason(prompt, {
            purpose,
            jsonMode: true,
            maxTokens: 4000
        });
    }

    /**
     * Generate human explanation for a technical issue
     */
    async explainIssue(technicalIssue, context) {
        const prompt = `Given this technical issue:

Type: ${technicalIssue.type}
File: ${technicalIssue.file}
Line: ${technicalIssue.line || 'N/A'}
Code: ${technicalIssue.code || 'N/A'}
Raw Error: ${technicalIssue.rawError || 'N/A'}

Product Context: ${context.product || 'Unknown'}
Role Context: ${context.role || 'Unknown'}

Generate a complete three-layer explanation as JSON:
{
  "technical": {
    "error": "exact error description",
    "file": "file path",
    "line": line number or null,
    "code": "relevant code snippet"
  },
  "humanExplanation": {
    "whatHappens": "user-facing explanation",
    "whenItOccurs": "scenario description",
    "whoIsAffected": "affected users/roles"
  },
  "recommendation": {
    "suggestedFix": "specific fix",
    "scalableApproach": "long-term solution",
    "bestPractice": "reference or guidance"
  },
  "severity": {
    "level": "High|Medium|Low",
    "reasoning": "why this severity",
    "userImpact": "impact on users",
    "businessImpact": "impact on business",
    "scalingImpact": "impact at scale"
  }
}`;

        const result = await this.reason(prompt, {
            purpose: 'issue-explanation',
            jsonMode: true
        });

        try {
            return JSON.parse(result.content);
        } catch {
            return { raw: result.content, parseError: true };
        }
    }

    /**
     * Truncate content to fit context window
     */
    truncateForContext(content, maxChars) {
        if (content.length <= maxChars) return content;

        // Truncate intelligently - keep beginning and end
        const halfMax = Math.floor(maxChars / 2) - 50;
        return content.substring(0, halfMax) +
            '\n\n... [TRUNCATED FOR CONTEXT] ...\n\n' +
            content.substring(content.length - halfMax);
    }

    /**
     * Get reasoning log for transparency
     */
    getReasoningLog() {
        return this.reasoningLog;
    }
}

export default AIReasoningEngine;
