/**
 * AI-Enhanced Static Analyzer - Multi-Repository Version
 * 
 * Analyzes code ACROSS ALL repositories in the unified index.
 * 
 * Issues include repository attribution for clarity:
 * "Found in repo X, affects product Y"
 */

import AIReasoningEngine from '../ai/AIReasoningEngine.js';

export class AIStaticAnalyzer {
    constructor(unifiedIndex, products, roleMapping, config = {}) {
        this.unifiedIndex = unifiedIndex;
        this.products = products;
        this.roleMapping = roleMapping;
        this.ai = new AIReasoningEngine(config);

        this.detectionPatterns = {
            security: {
                hardcodedSecrets: /(?:password|secret|api[_-]?key|token|auth)['":\s]*[=:]\s*['"`](?!process\.env)[^'"`]{8,}['"`]/gi,
                sqlInjection: /(?:query|execute|raw)\s*\(\s*['"`].*\$\{/gi,
                commandInjection: /exec\s*\(\s*(?:[`'"].*\$\{|.*\+)/gi,
                dangerousEval: /eval\s*\(/g
            },
            quality: {
                todoComments: /(?:TODO|FIXME|HACK|XXX|BUG):/gi,
                consoleLogs: /console\.(log|debug|info)\s*\(/g,
                emptyCatch: /catch\s*\([^)]*\)\s*\{\s*\}/g
            }
        };
    }

    /**
     * Main analysis method
     */
    async analyze() {
        console.log(`🔍 Phase 3: AI-Enhanced Static Analysis (${this.unifiedIndex.metadata.totalFiles} files across ${this.unifiedIndex.metadata.totalRepositories} repos)...`);

        // Step 1: Scan patterns across ALL repos
        const rawFindings = await this.scanAllRepos();

        // Step 2: AI reasoning for findings
        console.log('🤔 Reasoning about findings...');
        const enrichedFindings = await this.enrichWithAI(rawFindings);

        // Step 3: Map findings to products
        const mappedFindings = this.mapToProducts(enrichedFindings);

        // Step 4: Generate summary
        const summary = this.generateSummary(mappedFindings);

        console.log(`✅ Found ${mappedFindings.length} issues with AI explanations across repositories`);

        return {
            issues: mappedFindings,
            summary,
            byProduct: this.groupByProduct(mappedFindings),
            byRepository: this.groupByRepository(mappedFindings),
            bySeverity: this.groupBySeverity(mappedFindings)
        };
    }

    /**
     * Scan patterns across all repositories
     */
    async scanAllRepos() {
        const findings = [];

        for (const file of this.unifiedIndex.files) {
            const content = file.content;
            const lines = content.split('\n');

            // Scan security patterns
            for (const [patternName, pattern] of Object.entries(this.detectionPatterns.security)) {
                let match;
                const regex = new RegExp(pattern.source, pattern.flags);
                while ((match = regex.exec(content)) !== null) {
                    const lineNumber = content.substring(0, match.index).split('\n').length;
                    findings.push({
                        type: patternName,
                        category: 'security',
                        // CRITICAL: Track repository attribution
                        repository: file.repositoryName,
                        repositoryType: file.repositoryType,
                        file: file.path,
                        unifiedPath: file.unifiedPath,
                        line: lineNumber,
                        code: match[0].substring(0, 100),
                        context: lines.slice(Math.max(0, lineNumber - 2), lineNumber + 2).join('\n')
                    });
                }
            }

            // Scan quality patterns
            for (const [patternName, pattern] of Object.entries(this.detectionPatterns.quality)) {
                let match;
                const regex = new RegExp(pattern.source, pattern.flags);
                while ((match = regex.exec(content)) !== null) {
                    const lineNumber = content.substring(0, match.index).split('\n').length;
                    findings.push({
                        type: patternName,
                        category: 'quality',
                        repository: file.repositoryName,
                        repositoryType: file.repositoryType,
                        file: file.path,
                        unifiedPath: file.unifiedPath,
                        line: lineNumber,
                        code: match[0].substring(0, 100),
                        context: lines.slice(Math.max(0, lineNumber - 2), lineNumber + 2).join('\n')
                    });
                }
            }
        }

        return findings;
    }

    /**
     * Enrich findings with AI reasoning
     */
    async enrichWithAI(rawFindings) {
        const enriched = [];
        const batches = this.batchFindings(rawFindings, 10);

        for (const batch of batches) {
            const prompt = this.buildEnrichmentPrompt(batch);

            const aiResponse = await this.ai.reason(prompt, {
                purpose: 'issue-explanation',
                jsonMode: true,
                maxTokens: 3000
            });

            try {
                const explanations = JSON.parse(aiResponse.content);

                for (let i = 0; i < batch.length; i++) {
                    const finding = batch[i];
                    const explanation = explanations.issues?.[i] || {};

                    enriched.push({
                        ...finding,
                        technical: {
                            error: explanation.error || `Pattern detected: ${finding.type}`,
                            file: finding.file,
                            repository: finding.repository,
                            line: finding.line,
                            code: finding.code
                        },
                        humanExplanation: {
                            whatHappens: explanation.whatHappens || 'Issue detected in code',
                            whenItOccurs: explanation.whenItOccurs || 'During execution',
                            whoIsAffected: explanation.whoIsAffected || 'Users of this feature'
                        },
                        recommendation: {
                            suggestedFix: explanation.suggestedFix || 'Review and fix the code',
                            scalableApproach: explanation.scalableApproach || 'Follow best practices',
                            bestPractice: explanation.bestPractice || 'See documentation'
                        },
                        severity: {
                            level: explanation.severity || 'Medium',
                            reasoning: explanation.severityReasoning || 'Based on pattern type',
                            userImpact: explanation.userImpact || 'Potential issues',
                            businessImpact: explanation.businessImpact || 'Technical debt',
                            scalingImpact: explanation.scalingImpact || 'May worsen at scale'
                        }
                    });
                }
            } catch {
                for (const finding of batch) {
                    enriched.push({
                        ...finding,
                        technical: { error: finding.type, file: finding.file, repository: finding.repository, line: finding.line, code: finding.code },
                        humanExplanation: { whatHappens: 'Issue detected', whenItOccurs: 'At runtime', whoIsAffected: 'Users' },
                        recommendation: { suggestedFix: 'Review code', scalableApproach: 'Follow best practices', bestPractice: 'See docs' },
                        severity: { level: finding.category === 'security' ? 'High' : 'Medium', reasoning: 'Default severity' }
                    });
                }
            }
        }

        return enriched;
    }

    /**
     * Build enrichment prompt
     */
    buildEnrichmentPrompt(findings) {
        return `Analyze these code findings from a MULTI-REPOSITORY project.

FINDINGS:
${findings.map((f, i) => `
[${i}] Type: ${f.type}
Category: ${f.category}
Repository: ${f.repository}
File: ${f.file}
Line: ${f.line}
Code: ${f.code}
Context:
${f.context}
`).join('\n---\n')}

RESPOND WITH JSON:
{
  "issues": [
    {
      "error": "precise technical error description",
      "whatHappens": "user-facing explanation",
      "whenItOccurs": "specific scenario",
      "whoIsAffected": "impacted users/roles",
      "suggestedFix": "specific fix",
      "scalableApproach": "long-term solution",
      "bestPractice": "industry standard",
      "severity": "High|Medium|Low",
      "severityReasoning": "why this level",
      "userImpact": "how users experience",
      "businessImpact": "business consequences",
      "scalingImpact": "how worsens with growth"
    }
  ]
}`;
    }

    /**
     * Batch findings
     */
    batchFindings(findings, batchSize) {
        const batches = [];
        for (let i = 0; i < findings.length; i += batchSize) {
            batches.push(findings.slice(i, i + batchSize));
        }
        return batches;
    }

    /**
     * Map findings to products
     */
    mapToProducts(findings) {
        return findings.map(finding => {
            const product = this.inferProduct(finding);
            return { ...finding, product };
        });
    }

    /**
     * Infer which product a finding belongs to
     */
    inferProduct(finding) {
        for (const product of this.products || []) {
            // Check if finding's repo contributes to this product
            const contributes = product.contributingRepositories?.some(
                r => r.repositoryName === finding.repository
            );
            if (contributes) {
                return product.name;
            }
        }
        return 'Shared Backend';
    }

    /**
     * Group by product
     */
    groupByProduct(findings) {
        const grouped = {};
        for (const finding of findings) {
            const product = finding.product || 'Unknown';
            if (!grouped[product]) grouped[product] = [];
            grouped[product].push(finding);
        }
        return grouped;
    }

    /**
     * Group by repository
     */
    groupByRepository(findings) {
        const grouped = {};
        for (const finding of findings) {
            const repo = finding.repository || 'Unknown';
            if (!grouped[repo]) grouped[repo] = [];
            grouped[repo].push(finding);
        }
        return grouped;
    }

    /**
     * Group by severity
     */
    groupBySeverity(findings) {
        const grouped = { High: [], Medium: [], Low: [] };
        for (const finding of findings) {
            const level = finding.severity?.level || 'Medium';
            grouped[level].push(finding);
        }
        return grouped;
    }

    /**
     * Generate summary
     */
    generateSummary(findings) {
        return {
            totalIssues: findings.length,
            byCategory: {
                security: findings.filter(f => f.category === 'security').length,
                quality: findings.filter(f => f.category === 'quality').length
            },
            bySeverity: {
                high: findings.filter(f => f.severity?.level === 'High').length,
                medium: findings.filter(f => f.severity?.level === 'Medium').length,
                low: findings.filter(f => f.severity?.level === 'Low').length
            },
            byRepository: Object.entries(this.groupByRepository(findings)).map(([repo, issues]) => ({
                repository: repo,
                count: issues.length
            }))
        };
    }
}

export default AIStaticAnalyzer;
