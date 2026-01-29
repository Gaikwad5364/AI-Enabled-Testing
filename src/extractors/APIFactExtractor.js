/**
 * API Fact Extractor (DETERMINISTIC - NO AI)
 * 
 * ═══════════════════════════════════════════════════════════════════
 * TRUST & RELIABILITY LAYER COMPLIANT
 * ═══════════════════════════════════════════════════════════════════
 * 
 * This extractor:
 * - Produces schema-compliant facts
 * - Assigns numeric confidence based on extraction method
 * - Includes confidence reasoning
 * - NEVER calls AI
 * 
 * Confidence Guidelines:
 * - AST parsing: 0.90 - 0.95
 * - Regex pattern: 0.65 - 0.75
 * - Heuristic inference: 0.40 - 0.60
 */

import * as acorn from 'acorn';
import * as walk from 'acorn-walk';
import fs from 'fs';
import path from 'path';

import { FactBuilder } from '../schemas/facts/builder.js';
import { FactValidator } from '../schemas/facts/validator.js';
import { ExtractionMethod } from '../schemas/facts/index.js';

export class APIFactExtractor {
    constructor() {
        this.factBuilder = new FactBuilder();
        this.validator = new FactValidator({ strictMode: true, logWarnings: true });

        this.httpMethods = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];
        this.authMiddlewarePatterns = [
            'auth', 'authenticate', 'requireAuth', 'isAuthenticated',
            'passport', 'jwt', 'verify', 'token', 'session', 'login'
        ];
        this.rolePatterns = [
            'admin', 'user', 'owner', 'manager', 'operator', 'superadmin',
            'partner', 'staff', 'moderator', 'guest', 'public'
        ];
        this.validationPatterns = [
            'validate', 'joi', 'yup', 'zod', 'express-validator', 'check', 'body', 'param', 'query'
        ];
        this.dbActionPatterns = {
            create: ['create', 'insert', 'add', 'save', 'new'],
            read: ['find', 'get', 'fetch', 'load', 'select', 'query', 'list'],
            update: ['update', 'modify', 'edit', 'patch', 'set'],
            delete: ['delete', 'remove', 'destroy', 'drop']
        };
    }

    /**
     * Extract API facts from all repositories
     */
    async extractFromRepositories(repositories) {
        console.log('🔍 Extracting API facts (schema-compliant, no AI)...');

        const allFacts = {
            extractedAt: new Date().toISOString(),
            schemaVersion: '1.0.0',
            totalEndpoints: 0,
            byRepository: {},
            facts: [],  // Schema-compliant facts
            summary: {
                byMethod: {},
                byProtection: { protected: 0, unprotected: 0 },
                byRole: {},
                byProductCandidate: {},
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
            allFacts.totalEndpoints += repoFacts.length;
        }

        // Build summary with confidence breakdown
        this.buildSummary(allFacts);

        // Validate all facts before returning
        const validFacts = this.validator.validateBatch(allFacts.facts);
        allFacts.facts = validFacts;
        allFacts.validationStats = this.validator.getStats();

        console.log(`✅ Extracted ${allFacts.totalEndpoints} endpoint facts`);
        console.log(`   Avg confidence: ${(allFacts.summary.averageConfidence * 100).toFixed(1)}%`);

        return allFacts;
    }

    /**
     * Extract from a single repository
     */
    async extractFromRepository(repo) {
        const facts = [];

        // Find route files
        const routePatterns = ['routes', 'api', 'controllers', 'handlers', 'endpoints'];
        const files = this.findFiles(repo.path, ['.js', '.ts'], routePatterns);

        for (const file of files) {
            try {
                const content = fs.readFileSync(file, 'utf-8');
                const relativePath = path.relative(repo.path, file).replace(/\\/g, '/');
                const fileFacts = this.extractEndpointsFromFile(content, relativePath, repo);
                facts.push(...fileFacts.filter(f => f !== null));
            } catch (error) {
                // Skip files that can't be parsed
                continue;
            }
        }

        return facts;
    }

    /**
     * Find files matching patterns
     */
    findFiles(basePath, extensions, pathPatterns) {
        const files = [];

        const walkDir = (dir) => {
            try {
                const entries = fs.readdirSync(dir, { withFileTypes: true });
                for (const entry of entries) {
                    const fullPath = path.join(dir, entry.name);

                    if (entry.name === 'node_modules' || entry.name.startsWith('.')) {
                        continue;
                    }

                    if (entry.isDirectory()) {
                        walkDir(fullPath);
                    } else if (entry.isFile()) {
                        const ext = path.extname(entry.name).toLowerCase();
                        if (extensions.includes(ext)) {
                            const relativePath = path.relative(basePath, fullPath).toLowerCase();
                            const matchesPattern = pathPatterns.some(p => relativePath.includes(p));
                            if (matchesPattern || this.looksLikeRouteFile(entry.name)) {
                                files.push(fullPath);
                            }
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
     * Check if file looks like a route file
     */
    looksLikeRouteFile(filename) {
        const lower = filename.toLowerCase();
        return lower.includes('route') || lower.includes('api') ||
            lower.includes('controller') || lower.includes('handler');
    }

    /**
     * Extract endpoints from a single file using AST + regex
     */
    extractEndpointsFromFile(content, filePath, repo) {
        const facts = [];
        const lines = content.split('\n');

        // Method 1: AST-based extraction (higher confidence)
        try {
            const astFacts = this.extractWithAST(content, lines, filePath, repo);
            facts.push(...astFacts);
        } catch {
            // AST parsing failed, fall back to regex
        }

        // Method 2: Regex-based extraction (lower confidence)
        const regexFacts = this.extractWithRegex(content, lines, filePath, repo, facts);
        facts.push(...regexFacts);

        return facts;
    }

    /**
     * AST-based endpoint extraction (HIGH CONFIDENCE: 0.90-0.95)
     */
    extractWithAST(content, lines, filePath, repo) {
        const facts = [];

        // Remove TypeScript syntax for acorn
        const jsContent = content
            .replace(/:\s*\w+(\[\])?(\s*[,)])/g, '$2')
            .replace(/:\s*\w+(\[\])?(\s*=)/g, '$2')
            .replace(/<[^>]+>/g, '')
            .replace(/import\s+type\s+/g, 'import ');

        let ast;
        try {
            ast = acorn.parse(jsContent, {
                ecmaVersion: 'latest',
                sourceType: 'module',
                allowHashBang: true,
                locations: true
            });
        } catch {
            return facts;
        }

        walk.simple(ast, {
            CallExpression: (node) => {
                if (node.callee.type === 'MemberExpression' &&
                    node.callee.property.type === 'Identifier') {
                    const method = node.callee.property.name.toLowerCase();

                    if (this.httpMethods.includes(method) && node.arguments.length > 0) {
                        const firstArg = node.arguments[0];
                        if (firstArg.type === 'Literal' && typeof firstArg.value === 'string') {
                            const routePath = firstArg.value;
                            const lineNumber = node.loc?.start?.line || 0;
                            const contextStart = Math.max(0, lineNumber - 2);
                            const contextEnd = Math.min(lines.length, lineNumber + 5);
                            const context = lines.slice(contextStart, contextEnd).join('\n');

                            const fact = this.buildEndpointFact(
                                method.toUpperCase(),
                                routePath,
                                context,
                                filePath,
                                lineNumber,
                                repo,
                                ExtractionMethod.AST,
                                { certaintyBoost: 0.02 } // AST is very reliable
                            );

                            if (fact) facts.push(fact);
                        }
                    }
                }
            }
        });

        return facts;
    }

    /**
     * Regex-based endpoint extraction (MEDIUM CONFIDENCE: 0.65-0.75)
     */
    extractWithRegex(content, lines, filePath, repo, existingFacts) {
        const facts = [];

        const routeRegex = /(?:router|app|route)\s*\.\s*(get|post|put|patch|delete|head|options)\s*\(\s*['"`]([^'"`]+)['"`]/gi;

        let match;
        while ((match = routeRegex.exec(content)) !== null) {
            const method = match[1].toUpperCase();
            const routePath = match[2];

            // Skip if already detected by AST
            const alreadyExists = existingFacts.some(f =>
                f.data?.path === routePath && f.data?.httpMethod === method
            );
            if (alreadyExists) continue;

            const lineNumber = content.substring(0, match.index).split('\n').length;
            const contextStart = Math.max(0, lineNumber - 1);
            const contextEnd = Math.min(lines.length, lineNumber + 5);
            const context = lines.slice(contextStart, contextEnd).join('\n');

            const fact = this.buildEndpointFact(
                method,
                routePath,
                context,
                filePath,
                lineNumber,
                repo,
                ExtractionMethod.REGEX,
                { uncertaintyPenalty: 0.05 } // Regex is less reliable
            );

            if (fact) facts.push(fact);
        }

        return facts;
    }

    /**
     * Build schema-compliant endpoint fact
     */
    buildEndpointFact(method, routePath, context, filePath, lineNumber, repo, extractionMethod, modifiers = {}) {
        const middleware = this.detectMiddleware(context);
        const roleExpected = this.detectRole(context, middleware);
        const hasValidation = this.hasValidation(context);
        const hasErrorHandling = this.hasErrorHandling(context);
        const dbAction = this.detectDbAction(context, method);
        const productCandidate = this.inferProductCandidate(routePath, middleware, roleExpected);
        const riskIndicators = this.assessRiskIndicators(method, middleware, roleExpected, dbAction);

        return this.factBuilder.buildEndpointFact({
            endpoint: `${method} ${routePath}`,
            httpMethod: method,
            path: routePath,
            middleware,
            roleExpected,
            hasValidation,
            hasErrorHandling,
            dbAction,
            productCandidate,
            riskIndicators,
            repository: repo.name,
            file: filePath,
            line: lineNumber,
            extractionMethod,
            confidenceModifiers: modifiers
        });
    }

    /**
     * Detect middleware from context
     */
    detectMiddleware(context) {
        const found = [];
        const lower = context.toLowerCase();

        for (const pattern of this.authMiddlewarePatterns) {
            if (lower.includes(pattern.toLowerCase())) {
                found.push(pattern);
            }
        }

        return [...new Set(found)];
    }

    /**
     * Detect expected role
     */
    detectRole(context, middleware) {
        const lower = context.toLowerCase();

        for (const role of this.rolePatterns) {
            if (lower.includes(role)) {
                return role;
            }
        }

        for (const mw of middleware) {
            const mwLower = mw.toLowerCase();
            for (const role of this.rolePatterns) {
                if (mwLower.includes(role)) {
                    return role;
                }
            }
        }

        return null;
    }

    /**
     * Check for validation
     */
    hasValidation(context) {
        const lower = context.toLowerCase();
        return this.validationPatterns.some(p => lower.includes(p));
    }

    /**
     * Check for error handling
     */
    hasErrorHandling(context) {
        const lower = context.toLowerCase();
        return lower.includes('catch') || lower.includes('try') ||
            lower.includes('error') || lower.includes('next(');
    }

    /**
     * Detect database action
     */
    detectDbAction(context, method) {
        const lower = context.toLowerCase();

        for (const [action, patterns] of Object.entries(this.dbActionPatterns)) {
            for (const pattern of patterns) {
                if (lower.includes(pattern)) {
                    return action;
                }
            }
        }

        const methodActions = { POST: 'create', GET: 'read', PUT: 'update', PATCH: 'update', DELETE: 'delete' };
        return methodActions[method] || 'unknown';
    }

    /**
     * Infer product candidate
     */
    inferProductCandidate(routePath, middleware, roleExpected) {
        const pathLower = routePath.toLowerCase();

        if (pathLower.includes('/admin') || roleExpected === 'admin' || roleExpected === 'superadmin') {
            return 'Admin Panel';
        }
        if (pathLower.includes('/partner') || roleExpected === 'partner') {
            return 'Partner Dashboard';
        }
        if (pathLower.includes('/scan') || pathLower.includes('/operator') || roleExpected === 'operator') {
            return 'Scanner App';
        }
        if (pathLower.includes('/auth') || pathLower.includes('/login') || pathLower.includes('/register')) {
            return 'Shared Auth';
        }
        if (pathLower.includes('/public') || pathLower.includes('/landing')) {
            return 'Public Website';
        }
        if (pathLower.includes('/api/user') || roleExpected === 'user') {
            return 'User App';
        }

        return 'Unknown Product';
    }

    /**
     * Assess risk indicators
     */
    assessRiskIndicators(method, middleware, roleExpected, dbAction) {
        const risks = [];

        if (['DELETE', 'PUT', 'PATCH'].includes(method) && middleware.length === 0) {
            risks.push('destructive-without-auth');
        }
        if (dbAction === 'delete' && !roleExpected) {
            risks.push('delete-without-role');
        }
        if (middleware.length === 0) {
            risks.push('no-middleware');
        }

        return risks;
    }

    /**
     * Calculate average confidence for a set of facts
     */
    calculateAverageConfidence(facts) {
        if (facts.length === 0) return 0;
        const sum = facts.reduce((acc, f) => acc + (f?.confidence || 0), 0);
        return Math.round((sum / facts.length) * 100) / 100;
    }

    /**
     * Build summary statistics with confidence breakdown
     */
    buildSummary(allFacts) {
        let confidenceSum = 0;

        for (const fact of allFacts.facts) {
            if (!fact || !fact.data) continue;

            // By method
            const method = fact.data.httpMethod;
            allFacts.summary.byMethod[method] = (allFacts.summary.byMethod[method] || 0) + 1;

            // By protection
            if (fact.data.middleware?.length > 0) {
                allFacts.summary.byProtection.protected++;
            } else {
                allFacts.summary.byProtection.unprotected++;
            }

            // By role
            if (fact.data.roleExpected) {
                allFacts.summary.byRole[fact.data.roleExpected] =
                    (allFacts.summary.byRole[fact.data.roleExpected] || 0) + 1;
            }

            // By product
            if (fact.data.productCandidate) {
                allFacts.summary.byProductCandidate[fact.data.productCandidate] =
                    (allFacts.summary.byProductCandidate[fact.data.productCandidate] || 0) + 1;
            }

            // By confidence level
            const conf = fact.confidence || 0;
            confidenceSum += conf;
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

export default APIFactExtractor;
