/**
 * Central Fact Schema System
 * 
 * ═══════════════════════════════════════════════════════════════════
 * TRUST & RELIABILITY LAYER
 * ═══════════════════════════════════════════════════════════════════
 * 
 * All facts MUST conform to these schemas.
 * No fact may exist without:
 * - factType (string, required)
 * - schemaVersion (string, required)
 * - confidence (number 0-1, required)
 * - confidenceReason (string, required)
 * - extractionMethod (string, required)
 * - source (object, required)
 * - data (object, required)
 * 
 * This ensures:
 * - Schema stability
 * - Confidence traceability
 * - Trust propagation
 */

export const SCHEMA_VERSION = '1.0.0';

// ═══════════════════════════════════════════════════════════════════
// EXTRACTION METHOD CONSTANTS
// ═══════════════════════════════════════════════════════════════════

export const ExtractionMethod = {
    AST: 'ast',                    // AST parsing - highest confidence
    CONFIG: 'config',              // Config file parsing
    REGEX: 'regex',                // Regex pattern matching
    HEURISTIC: 'heuristic',        // Heuristic inference
    CROSS_REPO: 'cross-repo',      // Cross-repo assumption - lowest confidence
    IMPORT_ANALYSIS: 'import',     // Import/dependency analysis
    PATTERN: 'pattern'             // Known pattern matching
};

// ═══════════════════════════════════════════════════════════════════
// CONFIDENCE RANGES BY EXTRACTION METHOD
// ═══════════════════════════════════════════════════════════════════

export const ConfidenceRanges = {
    [ExtractionMethod.AST]: { min: 0.90, max: 0.95 },
    [ExtractionMethod.CONFIG]: { min: 0.85, max: 0.90 },
    [ExtractionMethod.IMPORT_ANALYSIS]: { min: 0.80, max: 0.85 },
    [ExtractionMethod.PATTERN]: { min: 0.70, max: 0.80 },
    [ExtractionMethod.REGEX]: { min: 0.65, max: 0.75 },
    [ExtractionMethod.HEURISTIC]: { min: 0.40, max: 0.60 },
    [ExtractionMethod.CROSS_REPO]: { min: 0.30, max: 0.50 }
};

// ═══════════════════════════════════════════════════════════════════
// FACT TYPE CONSTANTS
// ═══════════════════════════════════════════════════════════════════

export const FactType = {
    ENDPOINT: 'endpoint',
    AUTH_RULE: 'auth_rule',
    DB_ACTION: 'db_action',
    DEPENDENCY: 'dependency',
    PRODUCT_CANDIDATE: 'product_candidate',
    CROSS_REPO_RELATION: 'cross_repo_relation',
    STATIC_ISSUE: 'static_issue',
    MIDDLEWARE: 'middleware',
    ROLE_DEFINITION: 'role_definition',
    TOKEN_HANDLING: 'token_handling',
    CONFIG: 'config'
};

// ═══════════════════════════════════════════════════════════════════
// BASE FACT SCHEMA
// ═══════════════════════════════════════════════════════════════════

export const BaseFactSchema = {
    factType: { type: 'string', required: true, enum: Object.values(FactType) },
    schemaVersion: { type: 'string', required: true },
    confidence: { type: 'number', required: true, min: 0, max: 1 },
    confidenceReason: { type: 'string', required: true, minLength: 10 },
    extractionMethod: { type: 'string', required: true, enum: Object.values(ExtractionMethod) },
    source: {
        type: 'object',
        required: true,
        properties: {
            repository: { type: 'string', required: true },
            file: { type: 'string', required: false },
            line: { type: 'number', required: false }
        }
    },
    data: { type: 'object', required: true }
};

// ═══════════════════════════════════════════════════════════════════
// FACT-SPECIFIC SCHEMAS
// ═══════════════════════════════════════════════════════════════════

export const EndpointFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            endpoint: { type: 'string', required: true },
            httpMethod: { type: 'string', required: true, enum: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'] },
            path: { type: 'string', required: true },
            middleware: { type: 'array', required: true },
            roleExpected: { type: 'string', required: false },
            hasValidation: { type: 'boolean', required: true },
            hasErrorHandling: { type: 'boolean', required: true },
            dbAction: { type: 'string', required: false },
            productCandidate: { type: 'string', required: false },
            riskIndicators: { type: 'array', required: true }
        }
    }
};

export const AuthRuleFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            authMethod: { type: 'string', required: true },
            pattern: { type: 'string', required: true },
            checksRole: { type: 'boolean', required: false },
            checksToken: { type: 'boolean', required: false },
            type: { type: 'string', required: false }
        }
    }
};

export const DbActionFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            action: { type: 'string', required: true, enum: ['create', 'read', 'update', 'delete', 'unknown'] },
            model: { type: 'string', required: false },
            endpoint: { type: 'string', required: false },
            isProtected: { type: 'boolean', required: false }
        }
    }
};

export const DependencyFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            name: { type: 'string', required: true },
            version: { type: 'string', required: true },
            dependencyType: { type: 'string', required: true, enum: ['production', 'development'] },
            isSecurityRelated: { type: 'boolean', required: true },
            isFramework: { type: 'boolean', required: true }
        }
    }
};

export const ProductCandidateFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            productName: { type: 'string', required: true },
            productType: { type: 'string', required: true },
            indicators: { type: 'array', required: true },
            relatedRepositories: { type: 'array', required: false }
        }
    }
};

export const CrossRepoRelationFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            fromRepository: { type: 'string', required: true },
            toRepository: { type: 'string', required: true },
            relationType: { type: 'string', required: true, enum: ['import', 'api-call', 'shared-dependency', 'auth-flow'] },
            direction: { type: 'string', required: true, enum: ['outgoing', 'incoming', 'bidirectional'] }
        }
    }
};

export const StaticIssueFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            issueType: { type: 'string', required: true },
            severity: { type: 'string', required: true, enum: ['high', 'medium', 'low'] },
            category: { type: 'string', required: true, enum: ['security', 'quality'] },
            lineContent: { type: 'string', required: false },
            patternMatched: { type: 'string', required: false }
        }
    }
};

export const MiddlewareFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            name: { type: 'string', required: true },
            checksRole: { type: 'boolean', required: true },
            checksToken: { type: 'boolean', required: true },
            middlewareType: { type: 'string', required: true }
        }
    }
};

export const RoleDefinitionFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            role: { type: 'string', required: true },
            definitionType: { type: 'string', required: true, enum: ['object-definition', 'enum-definition', 'string-literal'] }
        }
    }
};

export const TokenHandlingFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            handlingType: { type: 'string', required: true },
            occurrences: { type: 'number', required: true }
        }
    }
};

export const ConfigFactSchema = {
    ...BaseFactSchema,
    data: {
        type: 'object',
        required: true,
        properties: {
            configFile: { type: 'string', required: true },
            configType: { type: 'string', required: true },
            facts: { type: 'array', required: true }
        }
    }
};

// ═══════════════════════════════════════════════════════════════════
// SCHEMA REGISTRY
// ═══════════════════════════════════════════════════════════════════

export const FactSchemas = {
    [FactType.ENDPOINT]: EndpointFactSchema,
    [FactType.AUTH_RULE]: AuthRuleFactSchema,
    [FactType.DB_ACTION]: DbActionFactSchema,
    [FactType.DEPENDENCY]: DependencyFactSchema,
    [FactType.PRODUCT_CANDIDATE]: ProductCandidateFactSchema,
    [FactType.CROSS_REPO_RELATION]: CrossRepoRelationFactSchema,
    [FactType.STATIC_ISSUE]: StaticIssueFactSchema,
    [FactType.MIDDLEWARE]: MiddlewareFactSchema,
    [FactType.ROLE_DEFINITION]: RoleDefinitionFactSchema,
    [FactType.TOKEN_HANDLING]: TokenHandlingFactSchema,
    [FactType.CONFIG]: ConfigFactSchema
};

export default {
    SCHEMA_VERSION,
    ExtractionMethod,
    ConfidenceRanges,
    FactType,
    BaseFactSchema,
    FactSchemas
};
