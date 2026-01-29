/**
 * Static Fact Extractor (DETERMINISTIC - NO AI)
 * 
 * ═══════════════════════════════════════════════════════════════════
 * TRUST & RELIABILITY LAYER COMPLIANT
 * ═══════════════════════════════════════════════════════════════════
 * 
 * Detects static code patterns:
 * - Security anti-patterns
 * - Code quality issues
 * - Dependencies
 * - Configurations
 * 
 * All facts include numeric confidence and reasoning.
 * THIS EXTRACTOR NEVER CALLS AI.
 */

import fs from 'fs';
import path from 'path';

import { FactBuilder } from '../schemas/facts/builder.js';
import { FactValidator } from '../schemas/facts/validator.js';
import { ExtractionMethod, FactType, SCHEMA_VERSION } from '../schemas/facts/index.js';

export class StaticFactExtractor {
    constructor() {
        this.factBuilder = new FactBuilder();
        this.validator = new FactValidator({ strictMode: true, logWarnings: true });

        // Security patterns with severity
        this.securityPatterns = [
            { name: 'eval-usage', pattern: /\beval\s*\(/g, severity: 'high', category: 'security' },
            { name: 'hardcoded-secret', pattern: /(password|secret|apikey|api_key|token)\s*[:=]\s*['"`][^'"`]{8,}/gi, severity: 'high', category: 'security' },
            { name: 'sql-injection', pattern: /\$\{.*\}.*(?:SELECT|INSERT|UPDATE|DELETE|FROM|WHERE)/gi, severity: 'high', category: 'security' },
            { name: 'command-injection', pattern: /exec\(|spawn\(|execSync\(/g, severity: 'medium', category: 'security' },
            { name: 'insecure-random', pattern: /Math\.random\s*\(/g, severity: 'low', category: 'security' },
            { name: 'cors-wildcard', pattern: /cors\(\s*\{[^}]*origin:\s*['"`]\*['"`]/g, severity: 'medium', category: 'security' },
            { name: 'disabled-security', pattern: /helmet.*disable|security.*false/gi, severity: 'medium', category: 'security' },
            { name: 'http-only-false', pattern: /httpOnly\s*:\s*false/g, severity: 'medium', category: 'security' },
            { name: 'secure-false', pattern: /secure\s*:\s*false/g, severity: 'low', category: 'security' }
        ];

        // Quality patterns
        this.qualityPatterns = [
            { name: 'console-log', pattern: /console\.(log|debug|info)\s*\(/g, severity: 'low', category: 'quality' },
            { name: 'todo-comment', pattern: /\/\/\s*(TODO|FIXME|HACK|XXX)/gi, severity: 'low', category: 'quality' },
            { name: 'empty-catch', pattern: /catch\s*\([^)]*\)\s*\{\s*\}/g, severity: 'medium', category: 'quality' },
            { name: 'debugger-statement', pattern: /\bdebugger\b/g, severity: 'medium', category: 'quality' },
            { name: 'commented-code', pattern: /\/\/\s*(?:const|let|var|function|return|if|for|while)/g, severity: 'low', category: 'quality' }
        ];

        // Security-related dependencies
        this.securityDependencies = [
            'helmet', 'cors', 'express-rate-limit', 'bcrypt', 'bcryptjs',
            'jsonwebtoken', 'passport', 'express-validator', 'joi', 'yup',
            'zod', 'crypto', 'crypto-js', 'node-forge'
        ];
    }

    /**
     * Extract static analysis facts from all repositories
     */
    async extractFromRepositories(repositories) {
        console.log('🔍 Extracting static analysis facts (schema-compliant, no AI)...');

        const allFacts = {
            extractedAt: new Date().toISOString(),
            schemaVersion: SCHEMA_VERSION,
            byRepository: {},
            facts: [],
            summary: {
                totalIssues: 0,
                bySeverity: { high: 0, medium: 0, low: 0 },
                byCategory: { security: 0, quality: 0 },
                byRepository: {},
                byConfidence: { high: 0, medium: 0, low: 0 },
                averageConfidence: 0
            }
        };

        for (const repo of repositories) {
            if (!repo.path || !fs.existsSync(repo.path)) {
                console.log(`  ⚠️ Skipping ${repo.name}: path not found`);
                continue;
            }
            console.log(`  📁 Processing: ${repo.name}`);
            const repoFacts = await this.extractFromRepository(repo);
            allFacts.byRepository[repo.name] = {
                factCount: repoFacts.length,
                averageConfidence: this.calculateAverageConfidence(repoFacts)
            };
            allFacts.facts.push(...repoFacts);
        }

        // Build summary
        this.buildSummary(allFacts);

        // Validate all facts
        const validFacts = this.validator.validateBatch(allFacts.facts);
        allFacts.facts = validFacts;
        allFacts.validationStats = this.validator.getStats();

        console.log(`✅ Extracted ${allFacts.facts.length} static analysis facts`);
        console.log(`   Security: ${allFacts.summary.byCategory.security}, Quality: ${allFacts.summary.byCategory.quality}`);
        console.log(`   Avg confidence: ${(allFacts.summary.averageConfidence * 100).toFixed(1)}%`);

        return allFacts;
    }

    /**
     * Extract from a single repository
     */
    async extractFromRepository(repo) {
        const facts = [];

        // Find source files
        const files = this.findSourceFiles(repo.path);

        for (const file of files) {
            try {
                const content = fs.readFileSync(file, 'utf-8');
                const relativePath = path.relative(repo.path, file).replace(/\\/g, '/');

                // Extract security and quality issues
                facts.push(...this.extractIssuesFromFile(content, relativePath, repo));
            } catch {
                continue;
            }
        }

        // Extract dependencies from package.json
        facts.push(...this.extractDependencies(repo));

        return facts.filter(f => f !== null);
    }

    /**
     * Find source files
     */
    findSourceFiles(basePath) {
        const files = [];
        const extensions = ['.js', '.ts', '.jsx', '.tsx'];

        const walkDir = (dir) => {
            try {
                const entries = fs.readdirSync(dir, { withFileTypes: true });
                for (const entry of entries) {
                    const fullPath = path.join(dir, entry.name);

                    if (entry.name === 'node_modules' || entry.name.startsWith('.') ||
                        entry.name === 'dist' || entry.name === 'build') {
                        continue;
                    }

                    if (entry.isDirectory()) {
                        walkDir(fullPath);
                    } else if (entry.isFile()) {
                        const ext = path.extname(entry.name).toLowerCase();
                        if (extensions.includes(ext)) {
                            files.push(fullPath);
                        }
                    }
                }
            } catch {
                // Skip inaccessible directories
            }
        };

        walkDir(basePath);
        return files;
    }

    /**
     * Extract issues from a single file
     * Regex-based detection - confidence 0.65-0.75
     */
    extractIssuesFromFile(content, filePath, repo) {
        const facts = [];
        const lines = content.split('\n');

        // Check security patterns
        for (const pattern of this.securityPatterns) {
            const matches = [...content.matchAll(pattern.pattern)];

            for (const match of matches) {
                const lineNumber = content.substring(0, match.index).split('\n').length;
                const lineContent = lines[lineNumber - 1]?.trim().substring(0, 100) || '';

                // Adjust confidence based on pattern specificity
                const confidenceModifiers = this.getConfidenceModifiers(pattern.name, match[0], lineContent);

                const fact = this.factBuilder.buildStaticIssueFact({
                    issueType: pattern.name,
                    severity: pattern.severity,
                    category: pattern.category,
                    lineContent,
                    patternMatched: match[0].substring(0, 50),
                    repository: repo.name,
                    file: filePath,
                    line: lineNumber,
                    extractionMethod: ExtractionMethod.REGEX,
                    confidenceModifiers
                });

                if (fact) facts.push(fact);
            }
        }

        // Check quality patterns
        for (const pattern of this.qualityPatterns) {
            const matches = [...content.matchAll(pattern.pattern)];

            for (const match of matches) {
                const lineNumber = content.substring(0, match.index).split('\n').length;
                const lineContent = lines[lineNumber - 1]?.trim().substring(0, 100) || '';

                const fact = this.factBuilder.buildStaticIssueFact({
                    issueType: pattern.name,
                    severity: pattern.severity,
                    category: pattern.category,
                    lineContent,
                    patternMatched: match[0].substring(0, 50),
                    repository: repo.name,
                    file: filePath,
                    line: lineNumber,
                    extractionMethod: ExtractionMethod.REGEX,
                    confidenceModifiers: { uncertaintyPenalty: 0.05 } // Quality issues are less certain
                });

                if (fact) facts.push(fact);
            }
        }

        return facts;
    }

    /**
     * Get confidence modifiers based on pattern specificity
     */
    getConfidenceModifiers(patternName, matchedText, lineContent) {
        const modifiers = {};

        // High confidence for specific patterns
        if (patternName === 'eval-usage' && matchedText.includes('eval(')) {
            modifiers.certaintyBoost = 0.05;
        }

        // Lower confidence for patterns that could be false positives
        if (patternName === 'hardcoded-secret') {
            // Could be a placeholder or example
            if (lineContent.includes('example') || lineContent.includes('placeholder') ||
                lineContent.includes('TODO') || lineContent.includes('xxx')) {
                modifiers.uncertaintyPenalty = 0.15;
            }
        }

        if (patternName === 'sql-injection') {
            // Could be using parameterized queries elsewhere
            modifiers.uncertaintyPenalty = 0.1;
        }

        if (patternName === 'console-log') {
            // Very common, lower severity
            modifiers.uncertaintyPenalty = 0.1;
        }

        return modifiers;
    }

    /**
     * Extract dependencies from package.json
     * Config file parsing - confidence 0.85-0.90
     */
    extractDependencies(repo) {
        const facts = [];

        const packageJsonPath = path.join(repo.path, 'package.json');
        if (!fs.existsSync(packageJsonPath)) {
            return facts;
        }

        try {
            const content = JSON.parse(fs.readFileSync(packageJsonPath, 'utf-8'));

            const allDeps = {
                ...content.dependencies,
                ...content.devDependencies
            };

            for (const [name, version] of Object.entries(allDeps)) {
                const isSecurityRelated = this.securityDependencies.includes(name) ||
                    name.includes('auth') || name.includes('security') ||
                    name.includes('crypt') || name.includes('helmet');

                const isFramework = ['express', 'fastify', 'koa', 'hapi', 'react', 'vue', 'angular', 'next'].includes(name);

                const dependencyType = content.devDependencies?.[name] ? 'development' : 'production';

                const fact = this.factBuilder.buildDependencyFact({
                    name,
                    version: version || 'unknown',
                    dependencyType,
                    isSecurityRelated,
                    isFramework,
                    repository: repo.name,
                    file: 'package.json',
                    extractionMethod: ExtractionMethod.CONFIG,
                    confidenceModifiers: { certaintyBoost: 0.02 } // Config files are reliable
                });

                if (fact) facts.push(fact);
            }
        } catch {
            // Invalid package.json
        }

        return facts;
    }

    /**
     * Calculate average confidence
     */
    calculateAverageConfidence(facts) {
        if (facts.length === 0) return 0;
        const sum = facts.reduce((acc, f) => acc + (f?.confidence || 0), 0);
        return Math.round((sum / facts.length) * 100) / 100;
    }

    /**
     * Build summary
     */
    buildSummary(allFacts) {
        let confidenceSum = 0;

        for (const fact of allFacts.facts) {
            if (!fact) continue;

            allFacts.summary.totalIssues++;
            confidenceSum += fact.confidence || 0;

            // By severity
            const severity = fact.data?.severity || 'low';
            allFacts.summary.bySeverity[severity] = (allFacts.summary.bySeverity[severity] || 0) + 1;

            // By category
            const category = fact.data?.category || 'quality';
            allFacts.summary.byCategory[category] = (allFacts.summary.byCategory[category] || 0) + 1;

            // By repository
            const repo = fact.source?.repository || 'unknown';
            allFacts.summary.byRepository[repo] = (allFacts.summary.byRepository[repo] || 0) + 1;

            // By confidence level
            const conf = fact.confidence || 0;
            if (conf >= 0.8) {
                allFacts.summary.byConfidence.high++;
            } else if (conf >= 0.5) {
                allFacts.summary.byConfidence.medium++;
            } else {
                allFacts.summary.byConfidence.low++;
            }
        }

        allFacts.summary.averageConfidence = allFacts.facts.length > 0
            ? Math.round((confidenceSum / allFacts.facts.length) * 100) / 100
            : 0;
    }
}

export default StaticFactExtractor;
