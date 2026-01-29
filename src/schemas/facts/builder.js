/**
 * Fact Builder Utility
 * 
 * ═══════════════════════════════════════════════════════════════════
 * TRUST & RELIABILITY LAYER - FACT CONSTRUCTION
 * ═══════════════════════════════════════════════════════════════════
 * 
 * This utility ensures all facts are constructed with:
 * - Correct structure
 * - Required metadata
 * - Proper confidence calculation
 * - Schema version
 * 
 * Extractors MUST use this builder to create facts.
 */

import {
    SCHEMA_VERSION,
    FactType,
    ExtractionMethod,
    ConfidenceRanges
} from './index.js';

import { FactValidator } from './validator.js';

// ═══════════════════════════════════════════════════════════════════
// FACT BUILDER CLASS
// ═══════════════════════════════════════════════════════════════════

export class FactBuilder {
    constructor() {
        this.validator = new FactValidator({ strictMode: true, logWarnings: true });
    }

    /**
     * Calculate confidence based on extraction method and optional modifiers
     * 
     * @param {string} extractionMethod - Method used for extraction
     * @param {object} modifiers - Optional modifiers
     * @param {number} modifiers.certaintyBoost - Add 0 to 0.05 for very clear matches
     * @param {number} modifiers.uncertaintyPenalty - Subtract 0 to 0.1 for ambiguous matches
     * @param {boolean} modifiers.crossRepo - Apply cross-repo penalty
     */
    calculateConfidence(extractionMethod, modifiers = {}) {
        const range = ConfidenceRanges[extractionMethod];
        if (!range) {
            console.warn(`Unknown extraction method: ${extractionMethod}, using heuristic range`);
            return 0.5;
        }

        // Start at midpoint of range
        let confidence = (range.min + range.max) / 2;

        // Apply modifiers
        if (modifiers.certaintyBoost) {
            confidence = Math.min(range.max, confidence + modifiers.certaintyBoost);
        }
        if (modifiers.uncertaintyPenalty) {
            confidence = Math.max(range.min, confidence - modifiers.uncertaintyPenalty);
        }
        if (modifiers.crossRepo) {
            // Cross-repo inferences are inherently less certain
            confidence = Math.max(0.3, confidence - 0.2);
        }

        // Round to 2 decimal places
        return Math.round(confidence * 100) / 100;
    }

    /**
     * Build an endpoint fact
     */
    buildEndpointFact(options) {
        const {
            endpoint,
            httpMethod,
            path,
            middleware = [],
            roleExpected = null,
            hasValidation,
            hasErrorHandling,
            dbAction = null,
            productCandidate = null,
            riskIndicators = [],
            repository,
            file,
            line,
            extractionMethod,
            confidenceModifiers = {}
        } = options;

        const confidence = this.calculateConfidence(extractionMethod, confidenceModifiers);

        return this.buildFact({
            factType: FactType.ENDPOINT,
            extractionMethod,
            confidence,
            confidenceReason: this.buildConfidenceReason(extractionMethod, 'endpoint route', confidenceModifiers),
            source: { repository, file, line },
            data: {
                endpoint,
                httpMethod,
                path,
                middleware,
                roleExpected,
                hasValidation,
                hasErrorHandling,
                dbAction,
                productCandidate,
                riskIndicators
            }
        });
    }

    /**
     * Build an auth rule fact
     */
    buildAuthRuleFact(options) {
        const {
            authMethod,
            pattern,
            checksRole = false,
            checksToken = false,
            type = 'unknown',
            repository,
            file,
            line,
            extractionMethod,
            confidenceModifiers = {}
        } = options;

        const confidence = this.calculateConfidence(extractionMethod, confidenceModifiers);

        return this.buildFact({
            factType: FactType.AUTH_RULE,
            extractionMethod,
            confidence,
            confidenceReason: this.buildConfidenceReason(extractionMethod, 'authentication pattern', confidenceModifiers),
            source: { repository, file, line },
            data: {
                authMethod,
                pattern,
                checksRole,
                checksToken,
                type
            }
        });
    }

    /**
     * Build a static issue fact
     */
    buildStaticIssueFact(options) {
        const {
            issueType,
            severity,
            category,
            lineContent = '',
            patternMatched = '',
            repository,
            file,
            line,
            extractionMethod,
            confidenceModifiers = {}
        } = options;

        const confidence = this.calculateConfidence(extractionMethod, confidenceModifiers);

        return this.buildFact({
            factType: FactType.STATIC_ISSUE,
            extractionMethod,
            confidence,
            confidenceReason: this.buildConfidenceReason(extractionMethod, `${category} pattern`, confidenceModifiers),
            source: { repository, file, line },
            data: {
                issueType,
                severity,
                category,
                lineContent,
                patternMatched
            }
        });
    }

    /**
     * Build a middleware fact
     */
    buildMiddlewareFact(options) {
        const {
            name,
            checksRole,
            checksToken,
            middlewareType,
            repository,
            file,
            line,
            extractionMethod,
            confidenceModifiers = {}
        } = options;

        const confidence = this.calculateConfidence(extractionMethod, confidenceModifiers);

        return this.buildFact({
            factType: FactType.MIDDLEWARE,
            extractionMethod,
            confidence,
            confidenceReason: this.buildConfidenceReason(extractionMethod, 'middleware definition', confidenceModifiers),
            source: { repository, file, line },
            data: {
                name,
                checksRole,
                checksToken,
                middlewareType
            }
        });
    }

    /**
     * Build a role definition fact
     */
    buildRoleDefinitionFact(options) {
        const {
            role,
            definitionType,
            repository,
            file,
            line,
            extractionMethod,
            confidenceModifiers = {}
        } = options;

        const confidence = this.calculateConfidence(extractionMethod, confidenceModifiers);

        return this.buildFact({
            factType: FactType.ROLE_DEFINITION,
            extractionMethod,
            confidence,
            confidenceReason: this.buildConfidenceReason(extractionMethod, 'role definition', confidenceModifiers),
            source: { repository, file, line },
            data: {
                role,
                definitionType
            }
        });
    }

    /**
     * Build a token handling fact
     */
    buildTokenHandlingFact(options) {
        const {
            handlingType,
            occurrences,
            repository,
            file,
            line,
            extractionMethod,
            confidenceModifiers = {}
        } = options;

        const confidence = this.calculateConfidence(extractionMethod, confidenceModifiers);

        return this.buildFact({
            factType: FactType.TOKEN_HANDLING,
            extractionMethod,
            confidence,
            confidenceReason: this.buildConfidenceReason(extractionMethod, 'token handling pattern', confidenceModifiers),
            source: { repository, file, line },
            data: {
                handlingType,
                occurrences
            }
        });
    }

    /**
     * Build a product candidate fact
     */
    buildProductCandidateFact(options) {
        const {
            productName,
            productType,
            indicators,
            relatedRepositories = [],
            repository,
            extractionMethod,
            confidenceModifiers = {}
        } = options;

        const confidence = this.calculateConfidence(extractionMethod, confidenceModifiers);

        return this.buildFact({
            factType: FactType.PRODUCT_CANDIDATE,
            extractionMethod,
            confidence,
            confidenceReason: this.buildConfidenceReason(extractionMethod, 'product boundary', confidenceModifiers),
            source: { repository },
            data: {
                productName,
                productType,
                indicators,
                relatedRepositories
            }
        });
    }

    /**
     * Build a cross-repo relation fact
     */
    buildCrossRepoRelationFact(options) {
        const {
            fromRepository,
            toRepository,
            relationType,
            direction,
            extractionMethod,
            confidenceModifiers = {}
        } = options;

        const confidence = this.calculateConfidence(extractionMethod, {
            ...confidenceModifiers,
            crossRepo: true
        });

        return this.buildFact({
            factType: FactType.CROSS_REPO_RELATION,
            extractionMethod,
            confidence,
            confidenceReason: this.buildConfidenceReason(extractionMethod, 'cross-repo relationship', { crossRepo: true }),
            source: { repository: fromRepository },
            data: {
                fromRepository,
                toRepository,
                relationType,
                direction
            }
        });
    }

    /**
     * Build a dependency fact
     */
    buildDependencyFact(options) {
        const {
            name,
            version,
            dependencyType,
            isSecurityRelated,
            isFramework,
            repository,
            file,
            extractionMethod,
            confidenceModifiers = {}
        } = options;

        const confidence = this.calculateConfidence(extractionMethod, confidenceModifiers);

        return this.buildFact({
            factType: FactType.DEPENDENCY,
            extractionMethod,
            confidence,
            confidenceReason: this.buildConfidenceReason(extractionMethod, 'dependency declaration', confidenceModifiers),
            source: { repository, file },
            data: {
                name,
                version,
                dependencyType,
                isSecurityRelated,
                isFramework
            }
        });
    }

    /**
     * Core fact builder - adds metadata and validates
     */
    buildFact(options) {
        const fact = {
            factType: options.factType,
            schemaVersion: SCHEMA_VERSION,
            confidence: options.confidence,
            confidenceReason: options.confidenceReason,
            extractionMethod: options.extractionMethod,
            source: options.source,
            data: options.data
        };

        // Validate before returning
        const result = this.validator.validate(fact);
        if (!result.isValid) {
            console.error('❌ Failed to build valid fact:', result.errors);
            return null;
        }

        return fact;
    }

    /**
     * Build human-readable confidence reason
     */
    buildConfidenceReason(extractionMethod, subject, modifiers = {}) {
        const methodDescriptions = {
            [ExtractionMethod.AST]: 'AST parsing',
            [ExtractionMethod.CONFIG]: 'configuration file parsing',
            [ExtractionMethod.REGEX]: 'regex pattern matching',
            [ExtractionMethod.HEURISTIC]: 'heuristic inference',
            [ExtractionMethod.CROSS_REPO]: 'cross-repository analysis',
            [ExtractionMethod.IMPORT_ANALYSIS]: 'import/dependency analysis',
            [ExtractionMethod.PATTERN]: 'pattern matching'
        };

        let reason = `Detected ${subject} via ${methodDescriptions[extractionMethod] || extractionMethod}`;

        if (modifiers.certaintyBoost) {
            reason += '; exact match found';
        }
        if (modifiers.uncertaintyPenalty) {
            reason += '; partial/ambiguous match';
        }
        if (modifiers.crossRepo) {
            reason += '; lower confidence due to cross-repo inference';
        }

        return reason;
    }

    /**
     * Get validation statistics
     */
    getStats() {
        return this.validator.getStats();
    }
}

// ═══════════════════════════════════════════════════════════════════
// SINGLETON INSTANCE
// ═══════════════════════════════════════════════════════════════════

export const factBuilder = new FactBuilder();

export default FactBuilder;
