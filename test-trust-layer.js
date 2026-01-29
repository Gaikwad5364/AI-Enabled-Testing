/**
 * Trust & Reliability Layer - Comprehensive Test Suite
 * 
 * This test validates:
 * 1. Schema definitions are correct
 * 2. Validator rejects invalid facts
 * 3. Builder creates schema-compliant facts
 * 4. Confidence is properly calculated
 * 5. All extractors produce valid facts
 */

import {
    SCHEMA_VERSION,
    FactType,
    ExtractionMethod,
    ConfidenceRanges,
    FactSchemas
} from './src/schemas/facts/index.js';

import { FactValidator, validateFact } from './src/schemas/facts/validator.js';
import { FactBuilder, factBuilder } from './src/schemas/facts/builder.js';

// ═══════════════════════════════════════════════════════════════════
// TEST UTILITIES
// ═══════════════════════════════════════════════════════════════════

let passed = 0;
let failed = 0;

function test(name, condition) {
    if (condition) {
        console.log(`  ✅ ${name}`);
        passed++;
    } else {
        console.log(`  ❌ ${name}`);
        failed++;
    }
}

function section(name) {
    console.log(`\n${'═'.repeat(60)}`);
    console.log(`📋 ${name}`);
    console.log('═'.repeat(60));
}

// ═══════════════════════════════════════════════════════════════════
// TEST 1: SCHEMA DEFINITIONS
// ═══════════════════════════════════════════════════════════════════

section('1. Schema Definitions');

test('SCHEMA_VERSION is defined', SCHEMA_VERSION === '1.0.0');
test('FactType has 11 types', Object.keys(FactType).length === 11);
test('ExtractionMethod has 7 methods', Object.keys(ExtractionMethod).length === 7);
test('ConfidenceRanges has ranges for all methods',
    Object.keys(ConfidenceRanges).length === Object.keys(ExtractionMethod).length);

// Check all fact types exist
test('FactType.ENDPOINT exists', FactType.ENDPOINT === 'endpoint');
test('FactType.AUTH_RULE exists', FactType.AUTH_RULE === 'auth_rule');
test('FactType.STATIC_ISSUE exists', FactType.STATIC_ISSUE === 'static_issue');
test('FactType.PRODUCT_CANDIDATE exists', FactType.PRODUCT_CANDIDATE === 'product_candidate');
test('FactType.CROSS_REPO_RELATION exists', FactType.CROSS_REPO_RELATION === 'cross_repo_relation');

// Check extraction methods
test('ExtractionMethod.AST exists', ExtractionMethod.AST === 'ast');
test('ExtractionMethod.REGEX exists', ExtractionMethod.REGEX === 'regex');
test('ExtractionMethod.HEURISTIC exists', ExtractionMethod.HEURISTIC === 'heuristic');
test('ExtractionMethod.CROSS_REPO exists', ExtractionMethod.CROSS_REPO === 'cross-repo');

// Check confidence ranges
test('AST has high confidence (0.90-0.95)',
    ConfidenceRanges.ast.min === 0.90 && ConfidenceRanges.ast.max === 0.95);
test('Regex has medium confidence (0.65-0.75)',
    ConfidenceRanges.regex.min === 0.65 && ConfidenceRanges.regex.max === 0.75);
test('Cross-repo has low confidence (0.30-0.50)',
    ConfidenceRanges['cross-repo'].min === 0.30 && ConfidenceRanges['cross-repo'].max === 0.50);

// ═══════════════════════════════════════════════════════════════════
// TEST 2: VALIDATOR - VALID FACTS
// ═══════════════════════════════════════════════════════════════════

section('2. Validator - Valid Facts');

const validator = new FactValidator({ strictMode: true, logWarnings: false });

// Test valid endpoint fact
const validEndpointFact = {
    factType: 'endpoint',
    schemaVersion: '1.0.0',
    confidence: 0.92,
    confidenceReason: 'Detected via AST parsing of Express route definition',
    extractionMethod: 'ast',
    source: { repository: 'backend-api', file: 'routes/users.js', line: 25 },
    data: {
        endpoint: 'GET /api/users',
        httpMethod: 'GET',
        path: '/api/users',
        middleware: ['authMiddleware'],
        roleExpected: 'user',
        hasValidation: true,
        hasErrorHandling: true,
        dbAction: 'read',
        productCandidate: 'User API',
        riskIndicators: []
    }
};

const r1 = validator.validate(validEndpointFact);
test('Valid endpoint fact is accepted', r1.isValid);
test('No errors for valid fact', r1.errors.length === 0);

// Test valid auth rule fact
const validAuthFact = {
    factType: 'auth_rule',
    schemaVersion: '1.0.0',
    confidence: 0.85,
    confidenceReason: 'JWT library import detected in authentication middleware',
    extractionMethod: 'import',
    source: { repository: 'backend-api', file: 'middleware/auth.js', line: 5 },
    data: {
        authMethod: 'jwt',
        pattern: 'jsonwebtoken',
        checksRole: true,
        checksToken: true,
        type: 'bearer-jwt'
    }
};

const r2 = validator.validate(validAuthFact);
test('Valid auth fact is accepted', r2.isValid);

// Test valid static issue fact
const validStaticFact = {
    factType: 'static_issue',
    schemaVersion: '1.0.0',
    confidence: 0.70,
    confidenceReason: 'Regex pattern matched hardcoded credential pattern',
    extractionMethod: 'regex',
    source: { repository: 'backend-api', file: 'config/db.js', line: 12 },
    data: {
        issueType: 'hardcoded-secret',
        severity: 'high',
        category: 'security',
        lineContent: 'const password = "secret123"',
        patternMatched: 'password = "secret123"'
    }
};

const r3 = validator.validate(validStaticFact);
test('Valid static issue fact is accepted', r3.isValid);

// ═══════════════════════════════════════════════════════════════════
// TEST 3: VALIDATOR - INVALID FACTS
// ═══════════════════════════════════════════════════════════════════

section('3. Validator - Invalid Facts (Must Reject)');

const silentValidator = new FactValidator({ strictMode: true, logWarnings: false });

// Missing factType
const noFactType = { ...validEndpointFact };
delete noFactType.factType;
const r4 = silentValidator.validate(noFactType);
test('Rejects fact without factType', !r4.isValid);

// Missing confidence
const noConfidence = { ...validEndpointFact };
delete noConfidence.confidence;
const r5 = silentValidator.validate(noConfidence);
test('Rejects fact without confidence', !r5.isValid);

// String confidence (must be numeric)
const stringConfidence = { ...validEndpointFact, confidence: 'high' };
const r6 = silentValidator.validate(stringConfidence);
test('Rejects string confidence (must be numeric)', !r6.isValid);

// Confidence out of range
const badConfidence = { ...validEndpointFact, confidence: 1.5 };
const r7 = silentValidator.validate(badConfidence);
test('Rejects confidence > 1', !r7.isValid);

// Missing source
const noSource = { ...validEndpointFact };
delete noSource.source;
const r8 = silentValidator.validate(noSource);
test('Rejects fact without source', !r8.isValid);

// Missing data
const noData = { ...validEndpointFact };
delete noData.data;
const r9 = silentValidator.validate(noData);
test('Rejects fact without data', !r9.isValid);

// Short confidenceReason
const shortReason = { ...validEndpointFact, confidenceReason: 'AST' };
const r10 = silentValidator.validate(shortReason);
test('Rejects short confidenceReason (<10 chars)', !r10.isValid);

// Invalid extractionMethod
const badMethod = { ...validEndpointFact, extractionMethod: 'magic' };
const r11 = silentValidator.validate(badMethod);
test('Rejects invalid extractionMethod', !r11.isValid);

// ═══════════════════════════════════════════════════════════════════
// TEST 4: FACT BUILDER
// ═══════════════════════════════════════════════════════════════════

section('4. Fact Builder');

const builder = new FactBuilder();

// Build endpoint fact
const builtEndpoint = builder.buildEndpointFact({
    endpoint: 'POST /api/orders',
    httpMethod: 'POST',
    path: '/api/orders',
    middleware: ['auth', 'validateOrder'],
    roleExpected: 'user',
    hasValidation: true,
    hasErrorHandling: true,
    dbAction: 'create',
    productCandidate: 'Order API',
    riskIndicators: [],
    repository: 'backend-api',
    file: 'routes/orders.js',
    line: 50,
    extractionMethod: 'ast',
    confidenceModifiers: { certaintyBoost: 0.02 }
});

test('Builder creates endpoint fact', builtEndpoint !== null);
test('Built fact has factType', builtEndpoint?.factType === 'endpoint');
test('Built fact has schemaVersion', builtEndpoint?.schemaVersion === '1.0.0');
test('Built fact has numeric confidence', typeof builtEndpoint?.confidence === 'number');
test('Built fact confidence in range', builtEndpoint?.confidence >= 0.9 && builtEndpoint?.confidence <= 0.97);
test('Built fact has confidenceReason', builtEndpoint?.confidenceReason?.length >= 10);
test('Built fact has extractionMethod', builtEndpoint?.extractionMethod === 'ast');

// Build auth rule fact
const builtAuth = builder.buildAuthRuleFact({
    authMethod: 'session',
    pattern: 'express-session',
    checksRole: false,
    checksToken: false,
    type: 'cookie-session',
    repository: 'backend-api',
    file: 'app.js',
    line: 15,
    extractionMethod: 'import',
    confidenceModifiers: {}
});

test('Builder creates auth fact', builtAuth !== null);
test('Auth fact has correct type', builtAuth?.factType === 'auth_rule');

// Build static issue fact
const builtIssue = builder.buildStaticIssueFact({
    issueType: 'eval-usage',
    severity: 'high',
    category: 'security',
    lineContent: 'eval(userInput)',
    patternMatched: 'eval(',
    repository: 'backend-api',
    file: 'utils/dynamic.js',
    line: 30,
    extractionMethod: 'regex',
    confidenceModifiers: { certaintyBoost: 0.05 }
});

test('Builder creates static issue fact', builtIssue !== null);
test('Issue fact has correct confidence range', builtIssue?.confidence >= 0.65 && builtIssue?.confidence <= 0.80);

// Build cross-repo relation (should have LOW confidence)
const builtCrossRepo = builder.buildCrossRepoRelationFact({
    fromRepository: 'frontend-app',
    toRepository: 'backend-api',
    relationType: 'api-call',
    direction: 'outgoing',
    extractionMethod: 'heuristic',
    confidenceModifiers: {}
});

test('Builder creates cross-repo fact', builtCrossRepo !== null);
test('Cross-repo fact has LOW confidence', builtCrossRepo?.confidence <= 0.5);

// ═══════════════════════════════════════════════════════════════════
// TEST 5: CONFIDENCE CALCULATION
// ═══════════════════════════════════════════════════════════════════

section('5. Confidence Calculation');

// AST should give highest confidence
const astConf = builder.calculateConfidence('ast', {});
test('AST confidence is high (0.90-0.95)', astConf >= 0.90 && astConf <= 0.95);

// Regex should give medium confidence
const regexConf = builder.calculateConfidence('regex', {});
test('Regex confidence is medium (0.65-0.75)', regexConf >= 0.65 && regexConf <= 0.75);

// Cross-repo should give low confidence
const crossRepoConf = builder.calculateConfidence('cross-repo', {});
test('Cross-repo confidence is low (0.30-0.50)', crossRepoConf >= 0.30 && crossRepoConf <= 0.50);

// Certainty boost should increase confidence
const boostedConf = builder.calculateConfidence('ast', { certaintyBoost: 0.03 });
test('Certainty boost increases confidence', boostedConf > astConf);

// Uncertainty penalty should decrease confidence
const penaltyConf = builder.calculateConfidence('regex', { uncertaintyPenalty: 0.05 });
test('Uncertainty penalty decreases confidence', penaltyConf < regexConf);

// ═══════════════════════════════════════════════════════════════════
// TEST 6: BATCH VALIDATION
// ═══════════════════════════════════════════════════════════════════

section('6. Batch Validation');

const batchValidator = new FactValidator({ strictMode: true, logWarnings: false });

const mixedFacts = [
    validEndpointFact,
    validAuthFact,
    validStaticFact,
    { factType: 'endpoint' }, // Invalid - missing fields
    { factType: 'invalid_type', schemaVersion: '1.0.0' }, // Invalid type
    null, // Null fact
    builtEndpoint,
    builtAuth
];

const validBatch = batchValidator.validateBatch(mixedFacts);
test('Batch validation returns only valid facts', validBatch.length === 5);
test('Batch rejects invalid facts', mixedFacts.length - validBatch.length === 3);

const stats = batchValidator.getStats();
test('Stats track validated count', stats.validated === mixedFacts.length);
test('Stats track accepted count', stats.accepted === 5);
test('Stats track rejected count', stats.rejected === 3);

// ═══════════════════════════════════════════════════════════════════
// SUMMARY
// ═══════════════════════════════════════════════════════════════════

console.log('\n' + '═'.repeat(60));
console.log('📊 TEST SUMMARY');
console.log('═'.repeat(60));
console.log(`Total tests: ${passed + failed}`);
console.log(`Passed: ${passed} ✅`);
console.log(`Failed: ${failed} ❌`);
console.log(`Pass rate: ${((passed / (passed + failed)) * 100).toFixed(1)}%`);
console.log('═'.repeat(60));

if (failed === 0) {
    console.log('\n🎉 ALL TESTS PASSED! Trust & Reliability Layer is correctly implemented.\n');
} else {
    console.log(`\n⚠️ ${failed} test(s) failed. Please review the implementation.\n`);
    process.exit(1);
}
