/**
 * AI Report Generator - Multi-Repository Version
 * 
 * Generates reports that:
 * - Show products as logical entities spanning repos
 * - Clearly indicate which repositories contribute to each product
 * - Maintain shared backend vs product-specific separation
 */

import fs from 'fs';
import PDFDocument from 'pdfkit';
import AIReasoningEngine from '../ai/AIReasoningEngine.js';

export class ReportGenerator {
    constructor(analysisResults, config = {}) {
        this.results = analysisResults;
        this.config = config;
        this.ai = config.apiKey ? new AIReasoningEngine(config) : null;
    }

    /**
     * Generate JSON report
     */
    generateJSON() {
        return {
            meta: {
                generatedAt: new Date().toISOString(),
                platform: 'AI Testing Intelligence Platform',
                version: '3.0.0',
                analysisId: this.config.analysisId,
                multiRepository: true
            },

            // Section 1: Project Overview (Multi-Repo)
            projectOverview: this.generateProjectOverview(),

            // Section 2: Repository Mapping
            repositoryMapping: this.generateRepositoryMapping(),

            // Section 3: Shared Backend Health (across repos)
            sharedBackendHealth: this.generateSharedBackendHealth(),

            // Sections 4+: Per-Product Sections (each may span repos)
            products: this.generateProductSections(),

            // Cross-Repo Relationships
            crossRepoAnalysis: this.generateCrossRepoAnalysis(),

            // Overall Readiness Summary
            overallReadiness: this.generateReadinessSummary()
        };
    }

    /**
     * Generate Project Overview (multi-repo aware)
     */
    generateProjectOverview() {
        const products = this.results.phases?.productDiscovery?.products || [];
        const roles = this.results.phases?.roleMapping?.roles || [];
        const repositories = this.results.meta?.repositories || [];

        return {
            projectId: this.results.meta?.projectId,
            analysisTimestamp: this.results.meta?.startTime,
            analysisStatus: this.results.meta?.status,

            // Repository summary
            repositories: repositories.map(r => ({
                name: r.name,
                type: r.type,
                path: r.path
            })),
            totalRepositories: repositories.length,

            // Products (logical, may span repos)
            productsIdentified: products.map(p => ({
                name: p.name,
                type: p.type,
                description: p.description,
                roles: p.roles,
                contributingRepositories: p.contributingRepositories,
                confidence: p.confidence
            })),

            // Roles across all repos
            rolesIdentified: roles.map(r => ({
                name: r.name,
                type: r.type,
                description: r.description,
                definedIn: r.definedIn,
                usedIn: r.usedIn
            })),

            // Cross-repo relationships
            crossRepoRelationships: this.results.phases?.productDiscovery?.crossRepoRelationships || [],

            aiInsight: this.results.phases?.productDiscovery?.reasoning || 'Analysis complete'
        };
    }

    /**
     * Generate Repository Mapping section
     */
    generateRepositoryMapping() {
        const mapping = this.results.phases?.productDiscovery?.repositoryMapping || {};

        return {
            repositories: Object.entries(mapping).map(([name, info]) => ({
                name,
                primaryRole: info.primaryRole,
                contributesTo: info.contributes,
                framework: this.results.phases?.productDiscovery?.unifiedIndex?.metadata?.frameworks?.find(f => f.repo === name)?.framework
            })),

            summary: `Project contains ${Object.keys(mapping).length} repositories contributing to ${this.results.phases?.productDiscovery?.products?.length || 0} logical products.`
        };
    }

    /**
     * Generate Shared Backend Health section
     */
    generateSharedBackendHealth() {
        const staticAnalysis = this.results.phases?.staticAnalysis || {};
        const apiAnalysis = this.results.phases?.apiAnalysis || {};
        const security = this.results.phases?.securityBaseline || {};
        const architecture = this.results.phases?.architecture || {};

        return {
            staticAnalysis: {
                filesAnalyzed: staticAnalysis.summary?.totalIssues !== undefined ? 'Complete' : 'N/A',
                securityIssues: staticAnalysis.summary?.byCategory?.security || 0,
                qualityIssues: staticAnalysis.summary?.byCategory?.quality || 0,
                bySeverity: staticAnalysis.summary?.bySeverity || { high: 0, medium: 0, low: 0 },
                byRepository: staticAnalysis.summary?.byRepository || []
            },

            apiCorrectness: {
                endpointsAnalyzed: apiAnalysis.endpoints?.length || 0,
                issuesFound: apiAnalysis.summary?.issuesFound || 0,
                crossRepoApiCalls: apiAnalysis.crossRepoApiCalls || [],
                patterns: apiAnalysis.patterns || {}
            },

            securityBaseline: {
                overallScore: security.overallScore || 0,
                authentication: security.categories?.authentication || {},
                authorization: security.categories?.authorization || {},
                crossRepoSecurity: security.categories?.crossRepoSecurity || {},
                dataProtection: security.categories?.dataProtection || {},
                configuration: security.categories?.configuration || {}
            },

            architectureHealth: {
                repoStrategy: architecture.patterns?.repoStrategy || 'Unknown',
                style: architecture.patterns?.architectureStyle || 'Unknown',
                multiRepoDesign: architecture.multiRepoDesign || {},
                technicalDebt: architecture.technicalDebt?.level || 'Unknown',
                scalability: architecture.scalability?.readiness || 'Unknown',
                maintainability: architecture.maintainability?.score || 'Unknown'
            },

            globalRisks: this.getGlobalRisks(),

            aiInsight: security.summary || architecture.summary || 'Backend analysis complete'
        };
    }

    /**
     * Generate per-product sections (multi-repo aware)
     */
    generateProductSections() {
        const products = this.results.phases?.productDiscovery?.products || [];
        const flowTesting = this.results.phases?.flowTesting?.products || {};
        const sections = {};

        for (const product of products) {
            const productKey = product.type || product.name.toLowerCase().replace(/\s+/g, '');
            const productFlows = flowTesting[product.type] || flowTesting[product.name] || {};

            sections[productKey] = {
                name: product.name,
                type: product.type,
                description: product.description,
                roles: product.roles,

                // CRITICAL: Show which repos contribute
                contributingRepositories: product.contributingRepositories || [],

                // Flows (may span repos)
                flows: productFlows.flows || [],
                crossRepoFlows: productFlows.crossRepoFlows || [],

                // Issues
                issues: this.getProductIssues(product),

                // Role access
                roleAccess: productFlows.roleAccess || {},

                // Summary
                summary: productFlows.summary || 'Analysis complete',

                // Issue counts
                issueCounts: this.countProductIssues(product)
            };
        }

        return sections;
    }

    /**
     * Generate Cross-Repo Analysis section
     */
    generateCrossRepoAnalysis() {
        return {
            crossRepoRelationships: this.results.summary?.crossRepoRelationships || [],
            crossRepoAuthFlow: this.results.phases?.roleMapping?.crossRepoAuthFlow || {},
            crossRepoConnections: this.results.phases?.flowTesting?.crossRepoConnections || [],
            crossProductIsolation: this.results.phases?.flowTesting?.crossProductIsolation || {},
            crossRepoConcerns: this.results.phases?.performanceRisk?.crossRepoConcerns || []
        };
    }

    /**
     * Get issues specific to a product
     */
    getProductIssues(product) {
        const issues = [];
        const productName = product.name;
        const productType = product.type;

        // Flow testing issues
        const flowIssues = this.results.phases?.flowTesting?.products?.[productType]?.issues || [];
        issues.push(...flowIssues);

        // Static analysis issues for this product
        const staticByProduct = this.results.phases?.staticAnalysis?.byProduct?.[productName] || [];
        issues.push(...staticByProduct);

        return issues.map(issue => ({
            type: issue.type,
            severity: issue.severity?.level || issue.severity,
            repository: issue.repository,
            repositories: issue.repositories,

            technical: issue.technical || { error: issue.description || issue.type },
            humanExplanation: issue.humanExplanation || { whatHappens: issue.description },
            recommendation: issue.recommendation || { suggestedFix: 'Review and address' }
        }));
    }

    /**
     * Count issues for a product
     */
    countProductIssues(product) {
        const issues = this.getProductIssues(product);
        return {
            high: issues.filter(i => (i.severity?.level || i.severity) === 'High').length,
            medium: issues.filter(i => (i.severity?.level || i.severity) === 'Medium').length,
            low: issues.filter(i => (i.severity?.level || i.severity) === 'Low').length
        };
    }

    /**
     * Get global backend risks
     */
    getGlobalRisks() {
        const risks = [];

        for (const finding of this.results.phases?.securityBaseline?.findings || []) {
            if ((finding.severity?.level || finding.severity) === 'High') {
                risks.push({
                    source: 'Security',
                    type: finding.type,
                    description: finding.description,
                    affectedRepositories: finding.affectedRepositories,
                    severity: 'High'
                });
            }
        }

        for (const risk of this.results.phases?.performanceRisk?.risks || []) {
            if ((risk.severity?.level || risk.severity) === 'High') {
                risks.push({
                    source: 'Performance',
                    type: risk.type,
                    description: risk.description,
                    repository: risk.repository,
                    severity: 'High'
                });
            }
        }

        return risks.slice(0, 5);
    }

    /**
     * Generate Overall Readiness Summary
     */
    generateReadinessSummary() {
        const summary = this.results.summary || {};

        return {
            // Project info
            project: summary.project || {
                repositories: [],
                totalRepos: 0
            },

            // Scores
            scores: summary.scores || {
                security: 0,
                codeQuality: 0,
                architecture: 0,
                performance: 0
            },

            // Health
            overallHealth: this.calculateOverallHealth(summary.scores),

            // Readiness
            readinessLevel: summary.readinessLevel || 'Unknown',

            // Critical issues
            criticalIssues: (summary.criticalIssues || []).map(issue => ({
                source: issue.source,
                type: issue.type,
                description: issue.description || issue.technical?.error,
                repository: issue.repository,
                affectedRepositories: issue.affectedRepositories,
                humanExplanation: issue.humanExplanation?.whatHappens,
                recommendation: issue.recommendation?.suggestedFix,
                severity: {
                    level: 'High',
                    userImpact: issue.severity?.userImpact,
                    businessImpact: issue.severity?.businessImpact
                }
            })),

            // Warnings
            warnings: (summary.warnings || []).slice(0, 10).map(w => ({
                type: w.type,
                description: w.humanExplanation?.whatHappens || w.description,
                repository: w.repository,
                recommendation: w.recommendation?.suggestedFix
            })),

            // Recommendations
            recommendations: summary.recommendations || [],

            // Executive summary
            executiveSummary: this.generateExecutiveSummary(),

            // Safe areas
            safeAreas: this.identifySafeAreas(),

            // Must fix
            mustFix: this.identifyMustFix()
        };
    }

    /**
     * Calculate overall health
     */
    calculateOverallHealth(scores) {
        if (!scores) return 'Unknown';
        const avg = (scores.security + scores.codeQuality + scores.architecture + scores.performance) / 4;

        if (avg >= 80) return 'Healthy';
        if (avg >= 60) return 'Moderate';
        if (avg >= 40) return 'Concerning';
        return 'Critical';
    }

    /**
     * Generate executive summary
     */
    generateExecutiveSummary() {
        const products = this.results.phases?.productDiscovery?.products || [];
        const repos = this.results.meta?.repositories || [];
        const issueCounts = this.results.summary?.issueCounts || { High: 0, Medium: 0, Low: 0 };
        const readiness = this.results.summary?.readinessLevel || 'Unknown';

        return `
This platform consists of ${repos.length} repository(ies) forming ${products.length} logical product(s).

Repositories: ${repos.map(r => r.name).join(', ')}
Products: ${products.map(p => `${p.name} (spans ${p.contributingRepositories?.length || 0} repos)`).join(', ')}

Analysis found ${issueCounts.High} critical issues, ${issueCounts.Medium} warnings, and ${issueCounts.Low} minor items.

Current assessment: ${readiness}

${issueCounts.High > 0 ? 'Critical issues require immediate attention.' : 'No critical blockers identified.'}
${issueCounts.Medium > 5 ? 'Multiple warnings suggest technical debt.' : ''}

Review prioritized recommendations below.
    `.trim();
    }

    /**
     * Identify safe areas
     */
    identifySafeAreas() {
        const safe = [];
        const scores = this.results.summary?.scores || {};

        if (scores.security >= 80) safe.push('Security baseline is solid');
        if (scores.codeQuality >= 80) safe.push('Code quality is good');
        if (scores.architecture >= 80) safe.push('Multi-repo architecture is well-structured');
        if (scores.performance >= 80) safe.push('No significant performance risks');

        if (safe.length === 0) {
            safe.push('All areas require attention - see recommendations');
        }

        return safe;
    }

    /**
     * Identify what must be fixed
     */
    identifyMustFix() {
        return (this.results.summary?.criticalIssues || []).slice(0, 5).map(issue => ({
            area: issue.source || issue.type,
            repository: issue.repository,
            issue: issue.humanExplanation?.whatHappens || issue.description,
            fix: issue.recommendation?.suggestedFix || 'Review and address'
        }));
    }

    /**
     * Generate PDF report
     */
    async generatePDF(outputPath) {
        const report = this.generateJSON();
        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        const stream = fs.createWriteStream(outputPath);

        doc.pipe(stream);

        // Title Page
        doc.fontSize(24).fillColor('#6366f1').text('AI Testing Intelligence', { align: 'center' });
        doc.fontSize(14).fillColor('#666').text('Multi-Repository Analysis Report', { align: 'center' });
        doc.moveDown();
        doc.fontSize(10).fillColor('#333').text(`Generated: ${report.meta.generatedAt}`, { align: 'center' });
        doc.text(`Repositories: ${report.projectOverview.totalRepositories}`, { align: 'center' });
        doc.addPage();

        // Executive Summary
        this.addPDFSection(doc, 'Executive Summary', report.overallReadiness.executiveSummary);
        doc.moveDown();

        // Repositories
        doc.fontSize(14).fillColor('#333').text('Repositories Analyzed');
        doc.moveDown(0.5);
        for (const repo of report.projectOverview.repositories) {
            doc.fontSize(10).fillColor('#666').text(`• ${repo.name} (${repo.type})`);
        }
        doc.moveDown();

        // Products
        doc.fontSize(14).fillColor('#333').text('Products Identified');
        doc.moveDown(0.5);
        for (const product of report.projectOverview.productsIdentified) {
            doc.fontSize(11).fillColor('#333').text(`• ${product.name}`);
            doc.fontSize(9).fillColor('#666').text(`  Repos: ${product.contributingRepositories?.map(r => r.repositoryName).join(', ') || 'N/A'}`);
        }
        doc.moveDown();

        // Scores
        doc.addPage();
        doc.fontSize(14).fillColor('#333').text('Health Scores');
        doc.moveDown(0.5);
        const scores = report.overallReadiness.scores;
        doc.fontSize(10).fillColor('#666');
        doc.text(`Security: ${scores.security}/100`);
        doc.text(`Code Quality: ${scores.codeQuality}/100`);
        doc.text(`Architecture: ${scores.architecture}/100`);
        doc.text(`Performance: ${scores.performance}/100`);
        doc.moveDown();

        // Critical Issues
        if (report.overallReadiness.criticalIssues.length > 0) {
            doc.addPage();
            this.addPDFSection(doc, 'Critical Issues', '');
            for (const issue of report.overallReadiness.criticalIssues) {
                doc.fontSize(10).fillColor('#ef4444').text(`🔴 ${issue.type}`);
                if (issue.repository || issue.affectedRepositories) {
                    doc.fontSize(8).fillColor('#999').text(`Repo: ${issue.repository || issue.affectedRepositories?.join(', ')}`);
                }
                doc.fontSize(9).fillColor('#333').text(issue.humanExplanation || issue.description);
                doc.fontSize(9).fillColor('#10b981').text(`Fix: ${issue.recommendation}`);
                doc.moveDown(0.5);
            }
        }

        // Footer
        doc.addPage();
        doc.fontSize(10).fillColor('#666').text('DISCLAIMER', { align: 'center' });
        doc.moveDown(0.5);
        doc.fontSize(8).text(
            'This report provides diagnostics and recommendations only. ' +
            'This platform never modifies code, pushes commits, creates PRs, or deploys anything.',
            { align: 'center' }
        );

        doc.end();

        return new Promise((resolve, reject) => {
            stream.on('finish', resolve);
            stream.on('error', reject);
        });
    }

    /**
     * Add PDF section
     */
    addPDFSection(doc, title, content) {
        doc.fontSize(16).fillColor('#6366f1').text(title);
        doc.moveDown(0.5);
        if (content) {
            doc.fontSize(10).fillColor('#333').text(content);
        }
        doc.moveDown();
    }
}

export default ReportGenerator;
