/**
 * Auth Fact Extractor (DETERMINISTIC - NO AI)
 * 
 * ═══════════════════════════════════════════════════════════════════
 * TRUST & RELIABILITY LAYER COMPLIANT
 * ═══════════════════════════════════════════════════════════════════
 * 
 * Extracts authentication and authorization facts:
 * - Auth methods (JWT, session, passport, etc.)
 * - Role definitions
 * - Middleware definitions
 * - Token handling patterns
 * 
 * All facts include:
 * - Numeric confidence (0-1)
 * - Confidence reasoning
 * - Extraction method
 * - Schema version
 * 
 * THIS EXTRACTOR NEVER CALLS AI.
 */

import fs from 'fs';
import path from 'path';

import { FactBuilder } from '../schemas/facts/builder.js';
import { FactValidator } from '../schemas/facts/validator.js';
import { ExtractionMethod, FactType, SCHEMA_VERSION } from '../schemas/facts/index.js';

export class AuthFactExtractor {
    constructor() {
        this.factBuilder = new FactBuilder();
        this.validator = new FactValidator({ strictMode: true, logWarnings: true });

        this.authPatterns = {
            jwt: ['jwt', 'jsonwebtoken', 'jose', 'jws'],
            session: ['session', 'express-session', 'cookie-session'],
            passport: ['passport', 'passport-local', 'passport-jwt'],
            oauth: ['oauth', 'oauth2', 'openid', 'oidc'],
            basic: ['basic-auth', 'http-auth']
        };

        this.roleKeywords = [
            'role', 'roles', 'permission', 'permissions', 'access',
            'authorize', 'isAdmin', 'isUser', 'canAccess', 'hasRole',
            'requireRole', 'checkRole', 'verifyRole'
        ];
    }

    /**
     * Extract auth facts from all repositories
     */
    async extractFromRepositories(repositories) {
        console.log('🔐 Extracting auth facts (schema-compliant, no AI)...');

        const allFacts = {
            extractedAt: new Date().toISOString(),
            schemaVersion: SCHEMA_VERSION,
            byRepository: {},
            facts: [],
            crossRepoAuthFlow: null,
            summary: {
                authMethodsUsed: [],
                rolesFound: [],
                authFilesCount: 0,
                hasJWT: false,
                hasSession: false,
                hasPassport: false,
                hasOAuth: false,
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

        // Detect cross-repo auth flow
        allFacts.crossRepoAuthFlow = this.detectCrossRepoAuthFlow(allFacts.facts, repositories);

        // Build summary
        this.buildSummary(allFacts);

        // Validate all facts
        const validFacts = this.validator.validateBatch(allFacts.facts);
        allFacts.facts = validFacts;
        allFacts.validationStats = this.validator.getStats();

        console.log(`✅ Extracted ${allFacts.facts.length} auth facts`);
        console.log(`   Avg confidence: ${(allFacts.summary.averageConfidence * 100).toFixed(1)}%`);

        return allFacts;
    }

    /**
     * Extract from a single repository
     */
    async extractFromRepository(repo) {
        const facts = [];

        // Find auth-related files
        const files = this.findAuthFiles(repo.path);

        for (const file of files) {
            try {
                const content = fs.readFileSync(file, 'utf-8');
                const relativePath = path.relative(repo.path, file).replace(/\\/g, '/');

                // Extract different types of auth facts
                facts.push(...this.extractAuthMethods(content, relativePath, repo));
                facts.push(...this.extractRoleDefinitions(content, relativePath, repo));
                facts.push(...this.extractMiddlewareDefinitions(content, relativePath, repo));
                facts.push(...this.extractTokenHandling(content, relativePath, repo));
            } catch {
                continue;
            }
        }

        return facts.filter(f => f !== null);
    }

    /**
     * Find auth-related files
     */
    findAuthFiles(basePath) {
        const files = [];
        const authPathPatterns = ['auth', 'middleware', 'security', 'permission', 'role', 'guard'];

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
                        if (['.js', '.ts'].includes(ext)) {
                            const nameLower = entry.name.toLowerCase();
                            const pathLower = fullPath.toLowerCase();

                            const isAuthFile = authPathPatterns.some(p =>
                                nameLower.includes(p) || pathLower.includes(p)
                            );

                            if (isAuthFile) {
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
     * Extract auth method facts
     * Uses import/pattern analysis - confidence 0.80-0.85
     */
    extractAuthMethods(content, filePath, repo) {
        const facts = [];
        const lower = content.toLowerCase();

        for (const [method, patterns] of Object.entries(this.authPatterns)) {
            for (const pattern of patterns) {
                if (lower.includes(pattern)) {
                    // Check if it's an import (higher confidence) or just a reference
                    const isImport = lower.includes(`require('${pattern}')`) ||
                        lower.includes(`from '${pattern}'`) ||
                        lower.includes(`require("${pattern}")`) ||
                        lower.includes(`from "${pattern}"`);

                    const extractionMethod = isImport ? ExtractionMethod.IMPORT_ANALYSIS : ExtractionMethod.PATTERN;

                    const fact = this.factBuilder.buildAuthRuleFact({
                        authMethod: method,
                        pattern,
                        checksRole: this.roleKeywords.some(k => lower.includes(k.toLowerCase())),
                        checksToken: lower.includes('token') || lower.includes('bearer'),
                        type: this.categorizeAuthMethod(method, content),
                        repository: repo.name,
                        file: filePath,
                        line: this.findLineNumber(content, pattern),
                        extractionMethod,
                        confidenceModifiers: isImport ? { certaintyBoost: 0.03 } : { uncertaintyPenalty: 0.05 }
                    });

                    if (fact) {
                        facts.push(fact);
                        break; // Only add once per auth method
                    }
                }
            }
        }

        return facts;
    }

    /**
     * Extract role definitions
     * Uses pattern/regex matching - confidence 0.65-0.80
     */
    extractRoleDefinitions(content, filePath, repo) {
        const facts = [];
        const foundRoles = new Set();

        // Pattern 1: const ROLES = { admin: ..., user: ... }
        // Higher confidence - explicit definition
        const rolesObjectRegex = /(?:const|let|var)\s+(?:ROLES|roles|Roles|userRoles)\s*=\s*\{([^}]+)\}/;
        const match = content.match(rolesObjectRegex);
        if (match) {
            const roleNames = match[1].match(/(\w+)\s*:/g)?.map(r => r.replace(/\s*:/g, '')) || [];
            for (const role of roleNames) {
                if (!foundRoles.has(role.toLowerCase())) {
                    foundRoles.add(role.toLowerCase());
                    const fact = this.factBuilder.buildRoleDefinitionFact({
                        role: role.toLowerCase(),
                        definitionType: 'object-definition',
                        repository: repo.name,
                        file: filePath,
                        line: this.findLineNumber(content, role),
                        extractionMethod: ExtractionMethod.PATTERN,
                        confidenceModifiers: { certaintyBoost: 0.05 } // Explicit definition
                    });
                    if (fact) facts.push(fact);
                }
            }
        }

        // Pattern 2: enum Role { ADMIN = 'admin', USER = 'user' }
        // Higher confidence - explicit enum
        const enumRegex = /enum\s+\w*[Rr]ole\w*\s*\{([^}]+)\}/;
        const enumMatch = content.match(enumRegex);
        if (enumMatch) {
            const roleNames = enumMatch[1].match(/(\w+)\s*=/g)?.map(r => r.replace(/\s*=/g, '')) || [];
            for (const role of roleNames) {
                if (!foundRoles.has(role.toLowerCase())) {
                    foundRoles.add(role.toLowerCase());
                    const fact = this.factBuilder.buildRoleDefinitionFact({
                        role: role.toLowerCase(),
                        definitionType: 'enum-definition',
                        repository: repo.name,
                        file: filePath,
                        line: this.findLineNumber(content, role),
                        extractionMethod: ExtractionMethod.PATTERN,
                        confidenceModifiers: { certaintyBoost: 0.05 }
                    });
                    if (fact) facts.push(fact);
                }
            }
        }

        // Pattern 3: String literals (lower confidence - heuristic)
        const roleStrings = content.match(/['"`](admin|user|owner|manager|operator|partner|staff|moderator|superadmin)['"`]/gi);
        if (roleStrings) {
            for (const roleStr of [...new Set(roleStrings)]) {
                const role = roleStr.replace(/['"`]/g, '').toLowerCase();
                if (!foundRoles.has(role)) {
                    foundRoles.add(role);
                    const fact = this.factBuilder.buildRoleDefinitionFact({
                        role,
                        definitionType: 'string-literal',
                        repository: repo.name,
                        file: filePath,
                        line: this.findLineNumber(content, role),
                        extractionMethod: ExtractionMethod.HEURISTIC,
                        confidenceModifiers: { uncertaintyPenalty: 0.1 } // String literal is less certain
                    });
                    if (fact) facts.push(fact);
                }
            }
        }

        return facts;
    }

    /**
     * Extract middleware definitions
     * Uses regex/pattern matching - confidence 0.70-0.80
     */
    extractMiddlewareDefinitions(content, filePath, repo) {
        const facts = [];

        const middlewareRegex = /(?:function|const|let|var)\s+(\w*(?:auth|Auth|middleware|Middleware|guard|Guard|require|Require)\w*)\s*(?:=|)\s*(?:\(|async\s*\()/g;

        let match;
        while ((match = middlewareRegex.exec(content)) !== null) {
            const name = match[1];
            const lineNumber = content.substring(0, match.index).split('\n').length;

            const contextStart = match.index;
            const contextEnd = Math.min(content.length, match.index + 500);
            const context = content.substring(contextStart, contextEnd);

            const checksRole = this.roleKeywords.some(k => context.toLowerCase().includes(k.toLowerCase()));
            const checksToken = context.toLowerCase().includes('token') ||
                context.toLowerCase().includes('jwt') ||
                context.toLowerCase().includes('bearer');

            const fact = this.factBuilder.buildMiddlewareFact({
                name,
                checksRole,
                checksToken,
                middlewareType: this.categorizeMiddleware(name, context),
                repository: repo.name,
                file: filePath,
                line: lineNumber,
                extractionMethod: ExtractionMethod.REGEX,
                confidenceModifiers: {}
            });

            if (fact) facts.push(fact);
        }

        return facts;
    }

    /**
     * Extract token handling patterns
     * Uses regex matching - confidence 0.65-0.75
     */
    extractTokenHandling(content, filePath, repo) {
        const facts = [];

        const patterns = [
            { name: 'jwt-sign', regex: /jwt\.sign\s*\(/gi },
            { name: 'jwt-verify', regex: /jwt\.verify\s*\(/gi },
            { name: 'jwt-decode', regex: /jwt\.decode\s*\(/gi },
            { name: 'bearer-extract', regex: /authorization.*bearer/gi },
            { name: 'cookie-set', regex: /res\.cookie\s*\(/gi },
            { name: 'session-set', regex: /req\.session\s*\./gi },
            { name: 'refresh-token', regex: /refresh.*token/gi }
        ];

        for (const pattern of patterns) {
            const matches = content.match(pattern.regex);
            if (matches) {
                const lineNumber = content.search(pattern.regex);
                const line = content.substring(0, lineNumber).split('\n').length;

                const fact = this.factBuilder.buildTokenHandlingFact({
                    handlingType: pattern.name,
                    occurrences: matches.length,
                    repository: repo.name,
                    file: filePath,
                    line,
                    extractionMethod: ExtractionMethod.REGEX,
                    confidenceModifiers: {}
                });

                if (fact) facts.push(fact);
            }
        }

        return facts;
    }

    /**
     * Detect cross-repo auth flow
     */
    detectCrossRepoAuthFlow(facts, repositories) {
        const flow = {
            authProvider: null,
            authConsumers: [],
            tokenIssuedIn: null,
            tokenVerifiedIn: [],
            roleDefinedIn: null,
            roleCheckedIn: [],
            confidence: 0,
            confidenceReason: ''
        };

        const repoFacts = {};
        for (const repo of repositories) {
            repoFacts[repo.name] = facts.filter(f => f.source?.repository === repo.name);
        }

        for (const [repoName, rFacts] of Object.entries(repoFacts)) {
            const signsTokens = rFacts.some(f =>
                f.factType === FactType.TOKEN_HANDLING && f.data?.handlingType === 'jwt-sign'
            );
            if (signsTokens) {
                flow.tokenIssuedIn = repoName;
                flow.authProvider = repoName;
            }

            const verifiesTokens = rFacts.some(f =>
                f.factType === FactType.TOKEN_HANDLING && f.data?.handlingType === 'jwt-verify'
            );
            if (verifiesTokens) {
                flow.tokenVerifiedIn.push(repoName);
                if (repoName !== flow.authProvider) {
                    flow.authConsumers.push(repoName);
                }
            }

            const hasRoleDefinitions = rFacts.some(f => f.factType === FactType.ROLE_DEFINITION);
            if (hasRoleDefinitions && !flow.roleDefinedIn) {
                flow.roleDefinedIn = repoName;
            }

            const checksRoles = rFacts.some(f =>
                f.factType === FactType.MIDDLEWARE && f.data?.checksRole
            );
            if (checksRoles) {
                flow.roleCheckedIn.push(repoName);
            }
        }

        // Calculate cross-repo flow confidence
        if (flow.authProvider && flow.authConsumers.length > 0) {
            flow.confidence = 0.45; // Cross-repo inferences are inherently uncertain
            flow.confidenceReason = 'Cross-repo auth flow inferred from token sign/verify pattern; requires verification';
        } else if (flow.authProvider) {
            flow.confidence = 0.60;
            flow.confidenceReason = 'Single auth provider detected; no cross-repo flow observed';
        } else {
            flow.confidence = 0.30;
            flow.confidenceReason = 'Auth flow unclear; patterns may exist outside analyzed files';
        }

        return flow;
    }

    /**
     * Categorize auth method
     */
    categorizeAuthMethod(method, content) {
        const lower = content.toLowerCase();
        if (method === 'jwt' && lower.includes('bearer')) return 'bearer-jwt';
        if (method === 'session' && lower.includes('cookie')) return 'cookie-session';
        return method;
    }

    /**
     * Categorize middleware type
     */
    categorizeMiddleware(name, context) {
        const lower = name.toLowerCase();
        const contextLower = context.toLowerCase();

        if (lower.includes('admin') || contextLower.includes("role === 'admin'")) {
            return 'admin-only';
        }
        if (lower.includes('role') || contextLower.includes('hasrole')) {
            return 'role-check';
        }
        if (lower.includes('token') || lower.includes('jwt')) {
            return 'token-validation';
        }
        if (lower.includes('auth')) {
            return 'authentication';
        }

        return 'unknown';
    }

    /**
     * Find line number for a pattern
     */
    findLineNumber(content, pattern) {
        const index = content.toLowerCase().indexOf(pattern.toLowerCase());
        if (index === -1) return 0;
        return content.substring(0, index).split('\n').length;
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

        const authMethods = new Set();
        const roles = new Set();

        for (const fact of allFacts.facts) {
            if (!fact) continue;

            confidenceSum += fact.confidence || 0;

            // Track confidence levels
            const conf = fact.confidence || 0;
            if (conf >= 0.8) {
                allFacts.summary.byConfidence.high++;
            } else if (conf >= 0.5) {
                allFacts.summary.byConfidence.medium++;
            } else {
                allFacts.summary.byConfidence.low++;
            }

            // Collect auth methods and roles
            if (fact.factType === FactType.AUTH_RULE && fact.data?.authMethod) {
                authMethods.add(fact.data.authMethod);
            }
            if (fact.factType === FactType.ROLE_DEFINITION && fact.data?.role) {
                roles.add(fact.data.role);
            }
        }

        allFacts.summary.authMethodsUsed = [...authMethods];
        allFacts.summary.rolesFound = [...roles];
        allFacts.summary.hasJWT = authMethods.has('jwt');
        allFacts.summary.hasSession = authMethods.has('session');
        allFacts.summary.hasPassport = authMethods.has('passport');
        allFacts.summary.hasOAuth = authMethods.has('oauth');
        allFacts.summary.averageConfidence = allFacts.facts.length > 0
            ? Math.round((confidenceSum / allFacts.facts.length) * 100) / 100
            : 0;
    }
}

export default AuthFactExtractor;
