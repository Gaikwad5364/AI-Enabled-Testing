/**
 * Fact Schema Validator
 * 
 * ═══════════════════════════════════════════════════════════════════
 * TRUST & RELIABILITY LAYER - SCHEMA ENFORCEMENT
 * ═══════════════════════════════════════════════════════════════════
 * 
 * This validator MUST be called before ANY fact is:
 * - Stored to GCS
 * - Passed to AI
 * - Included in a report
 * 
 * Invalid facts are REJECTED, never silently passed through.
 * Schema drift is IMPOSSIBLE when this validator is used.
 */

import {
    SCHEMA_VERSION,
    FactType,
    ExtractionMethod,
    ConfidenceRanges,
    FactSchemas,
    BaseFactSchema
} from './index.js';

// ═══════════════════════════════════════════════════════════════════
// VALIDATION RESULT TYPES
// ═══════════════════════════════════════════════════════════════════

export class ValidationResult {
    constructor(isValid, errors = [], warnings = []) {
        this.isValid = isValid;
        this.errors = errors;
        this.warnings = warnings;
    }

    static valid(warnings = []) {
        return new ValidationResult(true, [], warnings);
    }

    static invalid(errors, warnings = []) {
        return new ValidationResult(false, errors, warnings);
    }
}

// ═══════════════════════════════════════════════════════════════════
// FACT VALIDATOR CLASS
// ═══════════════════════════════════════════════════════════════════

export class FactValidator {
    constructor(options = {}) {
        this.strictMode = options.strictMode !== false; // Default: strict
        this.logWarnings = options.logWarnings !== false;
        this.stats = {
            validated: 0,
            accepted: 0,
            rejected: 0,
            warnings: 0
        };
    }

    /**
     * Validate a single fact against its schema
     * Returns ValidationResult
     */
    validate(fact) {
        this.stats.validated++;
        const errors = [];
        const warnings = [];

        // ─────────────────────────────────────────────────────────────
        // 1. Check fact exists and is an object
        // ─────────────────────────────────────────────────────────────
        if (!fact || typeof fact !== 'object') {
            return this.reject(['Fact must be a non-null object'], fact);
        }

        // ─────────────────────────────────────────────────────────────
        // 2. Validate factType (REQUIRED)
        // ─────────────────────────────────────────────────────────────
        if (!fact.factType) {
            errors.push('Missing required field: factType');
        } else if (!Object.values(FactType).includes(fact.factType)) {
            errors.push(`Invalid factType: "${fact.factType}". Must be one of: ${Object.values(FactType).join(', ')}`);
        }

        // ─────────────────────────────────────────────────────────────
        // 3. Validate schemaVersion (REQUIRED)
        // ─────────────────────────────────────────────────────────────
        if (!fact.schemaVersion) {
            errors.push('Missing required field: schemaVersion');
        } else if (fact.schemaVersion !== SCHEMA_VERSION) {
            warnings.push(`Schema version mismatch: expected ${SCHEMA_VERSION}, got ${fact.schemaVersion}`);
        }

        // ─────────────────────────────────────────────────────────────
        // 4. Validate confidence (REQUIRED, NUMERIC)
        // ─────────────────────────────────────────────────────────────
        if (fact.confidence === undefined || fact.confidence === null) {
            errors.push('Missing required field: confidence');
        } else if (typeof fact.confidence !== 'number') {
            errors.push(`confidence must be a number, got ${typeof fact.confidence}`);
        } else if (fact.confidence < 0 || fact.confidence > 1) {
            errors.push(`confidence must be between 0 and 1, got ${fact.confidence}`);
        }

        // ─────────────────────────────────────────────────────────────
        // 5. Validate confidenceReason (REQUIRED, MIN LENGTH)
        // ─────────────────────────────────────────────────────────────
        if (!fact.confidenceReason) {
            errors.push('Missing required field: confidenceReason');
        } else if (typeof fact.confidenceReason !== 'string') {
            errors.push('confidenceReason must be a string');
        } else if (fact.confidenceReason.length < 10) {
            errors.push('confidenceReason must be at least 10 characters');
        }

        // ─────────────────────────────────────────────────────────────
        // 6. Validate extractionMethod (REQUIRED)
        // ─────────────────────────────────────────────────────────────
        if (!fact.extractionMethod) {
            errors.push('Missing required field: extractionMethod');
        } else if (!Object.values(ExtractionMethod).includes(fact.extractionMethod)) {
            errors.push(`Invalid extractionMethod: "${fact.extractionMethod}"`);
        }

        // ─────────────────────────────────────────────────────────────
        // 7. Validate confidence matches extraction method range
        // ─────────────────────────────────────────────────────────────
        if (fact.extractionMethod && fact.confidence !== undefined) {
            const range = ConfidenceRanges[fact.extractionMethod];
            if (range && (fact.confidence < range.min - 0.1 || fact.confidence > range.max + 0.1)) {
                warnings.push(
                    `Confidence ${fact.confidence} outside expected range [${range.min}-${range.max}] for ${fact.extractionMethod} extraction`
                );
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 8. Validate source (REQUIRED)
        // ─────────────────────────────────────────────────────────────
        if (!fact.source) {
            errors.push('Missing required field: source');
        } else if (typeof fact.source !== 'object') {
            errors.push('source must be an object');
        } else {
            if (!fact.source.repository) {
                errors.push('Missing required field: source.repository');
            }
        }

        // ─────────────────────────────────────────────────────────────
        // 9. Validate data (REQUIRED)
        // ─────────────────────────────────────────────────────────────
        if (!fact.data) {
            errors.push('Missing required field: data');
        } else if (typeof fact.data !== 'object') {
            errors.push('data must be an object');
        } else if (Object.keys(fact.data).length === 0) {
            warnings.push('data object is empty');
        }

        // ─────────────────────────────────────────────────────────────
        // 10. Validate fact-specific schema if factType is valid
        // ─────────────────────────────────────────────────────────────
        if (fact.factType && FactSchemas[fact.factType] && fact.data) {
            const specificErrors = this.validateFactSpecific(fact);
            errors.push(...specificErrors);
        }

        // ─────────────────────────────────────────────────────────────
        // Return result
        // ─────────────────────────────────────────────────────────────
        if (errors.length > 0) {
            return this.reject(errors, fact, warnings);
        }

        this.stats.accepted++;
        if (warnings.length > 0) {
            this.stats.warnings += warnings.length;
            if (this.logWarnings) {
                warnings.forEach(w => console.warn(`⚠️  Schema warning: ${w}`));
            }
        }

        return ValidationResult.valid(warnings);
    }

    /**
     * Validate fact-specific data properties
     */
    validateFactSpecific(fact) {
        const errors = [];
        const schema = FactSchemas[fact.factType];

        if (!schema || !schema.data || !schema.data.properties) {
            return errors;
        }

        const requiredFields = Object.entries(schema.data.properties)
            .filter(([_, config]) => config.required)
            .map(([key, _]) => key);

        for (const field of requiredFields) {
            if (fact.data[field] === undefined || fact.data[field] === null) {
                errors.push(`Missing required data field: data.${field} for factType ${fact.factType}`);
            }
        }

        // Type validation for specific fields
        for (const [field, config] of Object.entries(schema.data.properties)) {
            const value = fact.data[field];
            if (value === undefined || value === null) continue;

            if (config.type === 'string' && typeof value !== 'string') {
                errors.push(`data.${field} must be a string`);
            }
            if (config.type === 'number' && typeof value !== 'number') {
                errors.push(`data.${field} must be a number`);
            }
            if (config.type === 'boolean' && typeof value !== 'boolean') {
                errors.push(`data.${field} must be a boolean`);
            }
            if (config.type === 'array' && !Array.isArray(value)) {
                errors.push(`data.${field} must be an array`);
            }
            if (config.enum && !config.enum.includes(value)) {
                errors.push(`data.${field} must be one of: ${config.enum.join(', ')}`);
            }
        }

        return errors;
    }

    /**
     * Handle rejection
     */
    reject(errors, fact, warnings = []) {
        this.stats.rejected++;

        if (this.logWarnings) {
            console.error(`❌ Schema validation failed for fact:`);
            errors.forEach(e => console.error(`   - ${e}`));
            if (fact && fact.factType) {
                console.error(`   Fact type: ${fact.factType}`);
            }
        }

        return ValidationResult.invalid(errors, warnings);
    }

    /**
     * Validate an array of facts, returning only valid ones
     * Invalid facts are logged and discarded
     */
    validateBatch(facts) {
        const validFacts = [];
        const invalidCount = { total: 0, byType: {} };

        for (const fact of facts) {
            const result = this.validate(fact);
            if (result.isValid) {
                validFacts.push(fact);
            } else {
                invalidCount.total++;
                const type = fact?.factType || 'unknown';
                invalidCount.byType[type] = (invalidCount.byType[type] || 0) + 1;
            }
        }

        if (invalidCount.total > 0) {
            console.warn(`⚠️  Discarded ${invalidCount.total} invalid facts:`, invalidCount.byType);
        }

        return validFacts;
    }

    /**
     * Get validation statistics
     */
    getStats() {
        return {
            ...this.stats,
            acceptanceRate: this.stats.validated > 0
                ? (this.stats.accepted / this.stats.validated * 100).toFixed(1) + '%'
                : 'N/A'
        };
    }

    /**
     * Reset statistics
     */
    resetStats() {
        this.stats = { validated: 0, accepted: 0, rejected: 0, warnings: 0 };
    }
}

// ═══════════════════════════════════════════════════════════════════
// CONVENIENCE FUNCTION
// ═══════════════════════════════════════════════════════════════════

const defaultValidator = new FactValidator();

export function validateFact(fact) {
    return defaultValidator.validate(fact);
}

export function validateFactBatch(facts) {
    return defaultValidator.validateBatch(facts);
}

export function getValidationStats() {
    return defaultValidator.getStats();
}

export default FactValidator;
