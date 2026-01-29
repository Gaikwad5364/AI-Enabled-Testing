/**
 * Cloud Report Generator
 * 
 * ═══════════════════════════════════════════════════════════════════
 * TRUST & RELIABILITY LAYER COMPLIANT
 * ═══════════════════════════════════════════════════════════════════
 * 
 * Generates founder-readable reports with:
 * - Clear confidence labels on ALL findings
 * - Verified vs Inferred distinction
 * - Low-confidence warnings prominently displayed
 * - Honest uncertainty communication
 * 
 * Report Structure:
 * 1. Platform Overview
 * 2. Trust Statement (NEW)
 * 3. Shared Backend Health
 * 4. Per-Product Sections
 * 5. Overall Readiness Summary
 * 6. Findings Requiring Verification (NEW)
 */

import { SCHEMA_VERSION } from '../schemas/facts/index.js';

// ═══════════════════════════════════════════════════════════════════
// CONFIDENCE DISPLAY HELPERS
// ═══════════════════════════════════════════════════════════════════

const ConfidenceLabels = {
    HIGH: { emoji: '🟢', label: 'High Confidence', description: 'Verified through reliable detection' },
    MEDIUM: { emoji: '🟡', label: 'Medium Confidence', description: 'Likely accurate but verify if critical' },
    LOW: { emoji: '🔴', label: 'Low Confidence', description: 'Requires developer verification' }
};

function getConfidenceDisplay(confidence) {
    if (confidence >= 0.8) return ConfidenceLabels.HIGH;
    if (confidence >= 0.5) return ConfidenceLabels.MEDIUM;
    return ConfidenceLabels.LOW;
}

function formatConfidencePercentage(confidence) {
    return `${(confidence * 100).toFixed(0)}%`;
}

// ═══════════════════════════════════════════════════════════════════
// REPORT GENERATOR CLASS
// ═══════════════════════════════════════════════════════════════════

export class CloudReportGenerator {
    constructor(facts, aiInsights, config = {}) {
        this.facts = facts;
        this.insights = aiInsights;
        this.config = config;
    }

    /**
     * Generate the complete report
     */
    generate() {
        return {
            meta: this.generateMeta(),

            // Section 1: Trust Statement (MANDATORY)
            trustStatement: this.generateTrustStatement(),

            // Section 2: Platform Overview
            platformOverview: this.generatePlatformOverview(),

            // Section 3: Shared Backend Health
            sharedBackendHealth: this.generateSharedBackendHealth(),

            // Section 4+: Per-Product Sections
            products: this.generateProductSections(),

            // Section: Overall Readiness Summary
            overallReadiness: this.generateOverallReadiness(),

            // Section: Findings Requiring Verification (MANDATORY)
            requiresVerification: this.generateVerificationSection(),

            // Appendix
            appendix: this.generateAppendix()
        };
    }

    /**
     * Generate metadata
     */
    generateMeta() {
        return {
            generatedAt: new Date().toISOString(),
            platform: 'AI Testing Intelligence Platform',
            version: '4.0.0-cloud-trust',
            architecture: 'ai-for-thinking-only',
            schemaVersion: SCHEMA_VERSION,
            projectId: this.config.projectId,
            analysisId: this.config.analysisId,
            trustCompliant: true
        };
    }

    /**
     * Generate Trust Statement (MANDATORY)
     * This section clearly communicates what is certain vs uncertain
     */
    generateTrustStatement() {
        const exec = this.insights.executive || {};
        const security = this.insights.security || {};
        const products = this.insights.products?.products || [];

        // Calculate overall confidence
        const productConfidences = products.map(p => p.confidence || 0);
        const securityConfidences = (security.findings || []).map(f => f.confidence || 0);
        const allConfidences = [...productConfidences, ...securityConfidences];

        const avgConfidence = allConfidences.length > 0
            ? allConfidences.reduce((a, b) => a + b, 0) / allConfidences.length
            : 0;

        const highConfidenceCount = allConfidences.filter(c => c >= 0.8).length;
        const lowConfidenceCount = allConfidences.filter(c => c < 0.5).length;

        return {
            // Main trust statement
            statement: exec.trustStatement || this.buildTrustStatement(avgConfidence, highConfidenceCount, lowConfidenceCount),

            // Confidence overview
            confidenceOverview: {
                averageConfidence: Math.round(avgConfidence * 100) / 100,
                confidenceLabel: getConfidenceDisplay(avgConfidence).label,
                confidenceEmoji: getConfidenceDisplay(avgConfidence).emoji,
                highConfidenceFindings: highConfidenceCount,
                mediumConfidenceFindings: allConfidences.filter(c => c >= 0.5 && c < 0.8).length,
                lowConfidenceFindings: lowConfidenceCount
            },

            // What we know for sure
            verifiedFindings: this.getVerifiedFindings(),

            // What needs verification
            inferredFindings: this.getInferredFindings(),

            // Explicit uncertainties
            uncertainties: [
                ...(exec.requiresVerification || []),
                ...(security.lowConfidenceWarnings || [])
            ],

            // Founder guidance
            founderGuidance: this.buildFounderGuidance(avgConfidence, lowConfidenceCount)
        };
    }

    /**
     * Build trust statement text
     */
    buildTrustStatement(avgConfidence, highConfCount, lowConfCount) {
        if (avgConfidence >= 0.8 && lowConfCount === 0) {
            return 'This analysis is based on high-confidence facts. All findings have been reliably detected and can be acted upon with confidence.';
        }
        if (avgConfidence >= 0.6) {
            return `This analysis contains ${highConfCount} high-confidence findings and ${lowConfCount} findings that require developer verification. We recommend reviewing low-confidence items before taking action.`;
        }
        return `This analysis has significant uncertainty (${formatConfidencePercentage(avgConfidence)} average confidence). Many findings are inferred rather than verified. Developer verification is strongly recommended before taking action.`;
    }

    /**
     * Build founder guidance based on confidence
     */
    buildFounderGuidance(avgConfidence, lowConfCount) {
        const guidance = [];

        if (avgConfidence >= 0.8) {
            guidance.push('✅ You can confidently share these findings with your technical team.');
        } else if (avgConfidence >= 0.6) {
            guidance.push('⚠️ Review findings marked with 🟡 or 🔴 with your technical team before acting.');
            guidance.push('✅ Findings marked 🟢 can be acted upon immediately.');
        } else {
            guidance.push('⚠️ This analysis has significant uncertainty. Schedule a review with your technical team.');
            guidance.push('❌ Do not make major decisions based solely on low-confidence findings.');
        }

        if (lowConfCount > 0) {
            guidance.push(`📋 ${lowConfCount} finding(s) require developer verification before action.`);
        }

        return guidance;
    }

    /**
     * Get verified (high confidence) findings
     */
    getVerifiedFindings() {
        const security = this.insights.security?.findings || [];
        const api = this.insights.apiQuality?.findings || [];

        return [...security, ...api]
            .filter(f => f.confidence >= 0.8 || f.verificationLevel === 'verified')
            .map(f => ({
                type: f.type,
                title: f.title || f.humanExplanation?.substring(0, 50),
                confidence: f.confidence,
                confidenceLabel: '🟢 High Confidence'
            }));
    }

    /**
     * Get inferred (low confidence) findings
     */
    getInferredFindings() {
        const security = this.insights.security?.findings || [];
        const api = this.insights.apiQuality?.findings || [];

        return [...security, ...api]
            .filter(f => f.confidence < 0.7 || f.verificationLevel === 'inferred')
            .map(f => ({
                type: f.type,
                title: f.title || f.humanExplanation?.substring(0, 50),
                confidence: f.confidence,
                confidenceLabel: f.confidence < 0.5 ? '🔴 Low Confidence' : '🟡 Medium Confidence',
                requiresVerification: true
            }));
    }

    /**
     * Generate Platform Overview section
     */
    generatePlatformOverview() {
        const products = this.insights.products?.products || [];
        const repos = this.facts.crossRepoFacts?.repositories || [];

        return {
            summary: this.insights.products?.platformSummary || 'Platform analysis complete',

            repositories: repos.map(r => ({
                name: r.name,
                type: r.type
            })),
            totalRepositories: repos.length,

            products: products.map(p => ({
                name: p.name,
                type: p.type,
                description: p.description,
                roles: p.roles,
                contributingRepositories: p.contributingRepositories,
                // MANDATORY: Confidence display
                confidence: p.confidence,
                confidenceDisplay: getConfidenceDisplay(p.confidence),
                confidencePercentage: formatConfidencePercentage(p.confidence),
                verificationLevel: p.verificationLevel,
                confidenceReason: p.confidenceReason
            })),
            totalProducts: products.length,

            crossProductRelationships: this.insights.products?.crossProductRelationships || [],

            rolesIdentified: this.facts.authFacts?.summary?.rolesFound || [],

            authMethods: this.facts.authFacts?.summary?.authMethodsUsed || []
        };
    }

    /**
     * Generate Shared Backend Health section
     */
    generateSharedBackendHealth() {
        const security = this.insights.security || {};
        const apiQuality = this.insights.apiQuality || {};
        const staticFacts = this.facts.staticFacts || {};

        return {
            // Security analysis with confidence
            securityScore: security.score || 0,
            securityRiskLevel: security.overallRiskLevel || 'unknown',
            securityFindings: (security.findings || []).map(f => this.formatFindingWithConfidence(f)),
            securityPositives: security.positives || [],

            // API quality with confidence
            apiQualityScore: apiQuality.score || 0,
            apiQuality: apiQuality.overallQuality || 'unknown',
            apiFindings: (apiQuality.findings || []).map(f => this.formatFindingWithConfidence(f)),
            apiPatterns: apiQuality.patterns || {},

            // Static analysis summary with confidence
            staticAnalysis: {
                totalIssues: staticFacts.summary?.totalIssues || 0,
                bySeverity: staticFacts.summary?.bySeverity || {},
                byCategory: staticFacts.summary?.byCategory || {},
                byConfidence: staticFacts.summary?.byConfidence || {},
                averageConfidence: staticFacts.summary?.averageConfidence || 0
            },

            // Cross-repo auth flow with confidence
            crossRepoAuthFlow: {
                ...this.facts.authFacts?.crossRepoAuthFlow,
                confidenceDisplay: getConfidenceDisplay(this.facts.authFacts?.crossRepoAuthFlow?.confidence || 0.5)
            },

            // Shared dependencies
            sharedDependencies: (this.facts.crossRepoFacts?.sharedDependencies || []).slice(0, 10)
        };
    }

    /**
     * Format a finding with confidence display (MANDATORY)
     */
    formatFindingWithConfidence(finding) {
        const confidenceDisplay = getConfidenceDisplay(finding.confidence || 0.5);

        return {
            // Core finding data
            type: finding.type,
            severity: finding.severity,
            title: finding.title,
            humanExplanation: finding.humanExplanation,
            technicalDetail: finding.technicalDetail,
            affectedRepositories: finding.affectedRepositories,
            affectedEndpoints: finding.affectedEndpoints,
            recommendation: finding.recommendation,

            // MANDATORY: Confidence information
            confidence: finding.confidence,
            confidencePercentage: formatConfidencePercentage(finding.confidence || 0),
            confidenceEmoji: confidenceDisplay.emoji,
            confidenceLabel: confidenceDisplay.label,
            confidenceDescription: confidenceDisplay.description,
            confidenceReason: finding.confidenceReason,

            // MANDATORY: Verification level
            verificationLevel: finding.verificationLevel || (finding.confidence >= 0.7 ? 'verified' : 'inferred'),
            requiresVerification: finding.requiresVerification || finding.confidence < 0.7,

            // Verification message for low confidence
            verificationMessage: finding.confidence < 0.7
                ? '⚠️ This finding requires developer verification before action.'
                : null
        };
    }

    /**
     * Generate per-product sections
     */
    generateProductSections() {
        const products = this.insights.products?.products || [];
        const apiByProduct = this.insights.apiQuality?.byProduct || {};
        const sections = {};

        for (const product of products) {
            const productKey = product.type || product.name.toLowerCase().replace(/\s+/g, '-');
            const confidenceDisplay = getConfidenceDisplay(product.confidence || 0.5);

            // Get endpoints for this product
            const productEndpoints = (this.facts.apiFacts?.facts || [])
                .filter(f => f.data?.productCandidate === product.name ||
                    (product.roles || []).includes(f.data?.roleExpected))
                .map(f => ({
                    endpoint: f.data?.endpoint,
                    httpMethod: f.data?.httpMethod,
                    repository: f.source?.repository,
                    hasValidation: f.data?.hasValidation,
                    roleExpected: f.data?.roleExpected,
                    riskIndicators: f.data?.riskIndicators,
                    // Include fact confidence
                    confidence: f.confidence,
                    confidenceEmoji: getConfidenceDisplay(f.confidence).emoji
                }));

            // Get issues for this product
            const productIssues = (this.insights.security?.findings || [])
                .filter(f => (f.affectedRepositories || []).some(r =>
                    (product.contributingRepositories || []).some(cr => cr.repositoryName === r)
                ))
                .map(f => this.formatFindingWithConfidence(f));

            sections[productKey] = {
                name: product.name,
                type: product.type,
                description: product.description,
                roles: product.roles,

                // MANDATORY: Product-level confidence
                confidence: product.confidence,
                confidencePercentage: formatConfidencePercentage(product.confidence || 0),
                confidenceDisplay,
                verificationLevel: product.verificationLevel,
                reasoning: product.confidenceReason || product.reasoning,

                contributingRepositories: product.contributingRepositories || [],

                endpoints: productEndpoints.slice(0, 20),
                endpointCount: productEndpoints.length,

                issues: productIssues,

                quality: apiByProduct[product.name] || {}
            };
        }

        return sections;
    }

    /**
     * Generate Overall Readiness Summary
     */
    generateOverallReadiness() {
        const exec = this.insights.executive || {};
        const security = this.insights.security || {};
        const apiQuality = this.insights.apiQuality || {};

        return {
            headline: exec.headline || 'Analysis complete',

            assessment: exec.assessment || '',

            workingWell: exec.workingWell || [],

            // Actions with confidence
            immediateActions: (exec.immediateActions || []).map(a => ({
                ...a,
                confidenceEmoji: getConfidenceDisplay(a.confidence || 0.7).emoji,
                requiresVerification: a.requiresVerification || a.confidence < 0.7
            })),

            businessRisk: {
                ...exec.businessRisk,
                confidenceCaveat: exec.businessRisk?.confidenceCaveat || null
            },

            overallScores: exec.overallScores || {
                security: security.score || 0,
                codeQuality: apiQuality.score || 0,
                architecture: 0,
                readiness: 'unknown'
            },

            priorities: security.priorities || [],

            // Critical issues with confidence
            criticalIssues: (security.findings || [])
                .filter(f => f.severity === 'High')
                .map(f => this.formatFindingWithConfidence(f)),

            // Warnings with confidence
            warnings: (security.findings || [])
                .filter(f => f.severity === 'Medium')
                .slice(0, 10)
                .map(f => this.formatFindingWithConfidence(f)),

            executiveSummary: this.generateExecutiveSummaryText(exec)
        };
    }

    /**
     * Generate Findings Requiring Verification section (MANDATORY)
     */
    generateVerificationSection() {
        const security = this.insights.security?.findings || [];
        const api = this.insights.apiQuality?.findings || [];
        const products = this.insights.products?.products || [];

        const lowConfidenceFindings = [...security, ...api]
            .filter(f => f.confidence < 0.7 || f.requiresVerification)
            .map(f => this.formatFindingWithConfidence(f));

        const lowConfidenceProducts = products
            .filter(p => p.confidence < 0.7)
            .map(p => ({
                name: p.name,
                confidence: p.confidence,
                confidencePercentage: formatConfidencePercentage(p.confidence),
                reason: p.confidenceReason
            }));

        return {
            // Header warning
            warning: lowConfidenceFindings.length > 0
                ? '⚠️ The following findings have lower confidence and require developer verification before taking action.'
                : '✅ All findings have high confidence. No mandatory verification required.',

            // Count
            totalRequiringVerification: lowConfidenceFindings.length + lowConfidenceProducts.length,

            // Low confidence findings
            findings: lowConfidenceFindings,

            // Low confidence products
            products: lowConfidenceProducts,

            // Verification guidance
            guidance: [
                'Review each low-confidence finding with a developer who knows the codebase.',
                'Low confidence often means the detection was based on patterns rather than explicit code.',
                'Some findings may be false positives - verification helps filter these out.',
                'Do not take action on low-confidence findings without verification.'
            ]
        };
    }

    /**
     * Generate executive summary text
     */
    generateExecutiveSummaryText(exec) {
        const products = this.insights.products?.products || [];
        const repos = this.facts.crossRepoFacts?.repositories || [];
        const security = this.insights.security || {};

        const avgConfidence = products.length > 0
            ? products.reduce((a, p) => a + (p.confidence || 0), 0) / products.length
            : 0;

        return `
PLATFORM OVERVIEW
This platform consists of ${repos.length} repository(ies) forming ${products.length} logical product(s).
Products: ${products.map(p => `${p.name} (${formatConfidencePercentage(p.confidence || 0)})`).join(', ')}

ANALYSIS CONFIDENCE: ${formatConfidencePercentage(avgConfidence)}
${avgConfidence < 0.7 ? '⚠️ Some findings require verification. See "Requires Verification" section.' : ''}

${exec.headline || ''}

${exec.assessment || 'Analysis complete.'}

SECURITY ASSESSMENT
Risk Level: ${security.overallRiskLevel || 'Unknown'}
Security Score: ${security.score || 0}/100
Critical Issues: ${(security.findings || []).filter(f => f.severity === 'High').length}
Issues Requiring Verification: ${(security.findings || []).filter(f => f.confidence < 0.7).length}

WHAT'S WORKING WELL
${(exec.workingWell || ['Analysis complete']).map(w => `• ${w}`).join('\n')}

IMMEDIATE ACTIONS REQUIRED
${(exec.immediateActions || []).map((a, i) => `${i + 1}. ${a.action}${a.requiresVerification ? ' ⚠️' : ''}
   Impact: ${a.businessImpact}
   Confidence: ${formatConfidencePercentage(a.confidence || 0.7)}`).join('\n\n')}

TRUST STATEMENT
${exec.trustStatement || 'Review findings with your technical team.'}
    `.trim();
    }

    /**
     * Generate appendix
     */
    generateAppendix() {
        return {
            methodology: {
                architecture: 'AI for thinking only, not for reading',
                factExtractionMethod: 'Deterministic AST parsing and pattern matching',
                aiUsage: 'Reasoning on structured facts with confidence scores',
                codeAccess: 'AI never sees raw source code',
                schemaVersion: SCHEMA_VERSION,
                confidencePropagation: 'End-to-end from extraction to report'
            },

            confidenceExplanation: {
                high: {
                    range: '80-100%',
                    emoji: '🟢',
                    meaning: 'Detected through reliable methods (AST parsing, config files)',
                    action: 'Can be acted upon with confidence'
                },
                medium: {
                    range: '50-79%',
                    emoji: '🟡',
                    meaning: 'Detected through pattern matching or regex',
                    action: 'Verify if critical before acting'
                },
                low: {
                    range: '0-49%',
                    emoji: '🔴',
                    meaning: 'Inferred through heuristics or cross-repo analysis',
                    action: 'MUST be verified by a developer before action'
                }
            },

            extractionMethods: {
                ast: { confidence: '90-95%', description: 'Abstract Syntax Tree parsing' },
                config: { confidence: '85-90%', description: 'Configuration file parsing' },
                import: { confidence: '80-85%', description: 'Import/dependency analysis' },
                pattern: { confidence: '70-80%', description: 'Known pattern matching' },
                regex: { confidence: '65-75%', description: 'Regular expression matching' },
                heuristic: { confidence: '40-60%', description: 'Heuristic inference' },
                crossRepo: { confidence: '30-50%', description: 'Cross-repository assumption' }
            },

            safetyGuarantees: {
                neverModifiesCode: true,
                neverPushesCommits: true,
                neverCreatesPRs: true,
                neverDeploys: true,
                readOnlyAnalysis: true,
                neverFabricatesCertainty: true,
                alwaysShowsConfidence: true
            },

            disclaimer: 'This report provides diagnostics and recommendations only. ' +
                'Findings should be verified by human reviewers before taking action. ' +
                'Low-confidence findings (🔴) MUST be verified before action. ' +
                'This platform prioritizes trust over completeness - we will never overstate certainty.'
        };
    }
}

export default CloudReportGenerator;
