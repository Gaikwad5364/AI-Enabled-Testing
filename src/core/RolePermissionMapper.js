/**
 * AI Role & Permission Mapper - Multi-Repository Version
 * 
 * Phase 2 of Analysis - Depends on Phase 1 completing successfully.
 * 
 * Maps roles and permissions ACROSS repositories:
 * - Auth defined in repo A may protect APIs in repo B
 * - Frontend roles in repo C may call backend in repo D
 * 
 * Uses unified index to reason about the complete permission structure.
 */

import AIReasoningEngine from '../ai/AIReasoningEngine.js';

export class AIRolePermissionMapper {
  constructor(unifiedIndex, products, config = {}) {
    this.unifiedIndex = unifiedIndex;
    this.products = products;
    this.config = config;
    this.ai = new AIReasoningEngine(config);
  }

  /**
   * Main mapping method - AI-inferred role and permission structure across repos
   */
  async map() {
    console.log(`🔐 Phase 2: AI-Based Role & Permission Mapping (across ${this.unifiedIndex.metadata.totalRepositories} repos)...`);

    // Get auth-related files from ALL repos
    const authFiles = this.unifiedIndex.files.filter(f => f.category === 'auth');
    const apiFiles = this.unifiedIndex.files.filter(f => f.category === 'api');
    const routingFiles = this.unifiedIndex.files.filter(f => f.category === 'routing');

    // Build cross-repo context for AI
    const context = this.buildCrossRepoRoleContext(authFiles, apiFiles, routingFiles);

    // Construct the reasoning prompt
    const prompt = this.buildCrossRepoRoleMappingPrompt(context);

    // AI reasoning
    console.log('🤔 Reasoning about roles and permissions across repositories...');
    const aiResponse = await this.ai.reason(prompt, {
      purpose: 'role-mapping',
      jsonMode: true,
      maxTokens: 4000,
      temperature: 0.2
    });

    // Parse response
    let result;
    try {
      result = JSON.parse(aiResponse.content);
    } catch (error) {
      throw new Error('AI role mapping failed: Invalid response format');
    }

    // Validate structure
    this.validateRoleStructure(result);

    console.log(`✅ Identified ${result.roles.length} roles with ${result.apiPermissions.length} API permission mappings across repos`);

    return {
      roles: result.roles,
      apiPermissions: result.apiPermissions,
      overpoweredEndpoints: result.overpoweredEndpoints,
      crossProductApis: result.crossProductApis,
      crossRepoAuthFlow: result.crossRepoAuthFlow,
      securityConcerns: result.securityConcerns,
      reasoning: result.reasoning,
      aiUsage: aiResponse.usage
    };
  }

  /**
   * Build context from auth, API, and routing files across all repos
   */
  buildCrossRepoRoleContext(authFiles, apiFiles, routingFiles) {
    const truncate = (content, max) => content.substring(0, max);

    return {
      repositories: this.unifiedIndex.metadata.repositories,
      authFiles: authFiles.slice(0, 20).map(f => ({
        repository: f.repositoryName,
        path: f.path,
        content: truncate(f.content, 2500)
      })),
      apiFiles: apiFiles.slice(0, 25).map(f => ({
        repository: f.repositoryName,
        path: f.path,
        content: truncate(f.content, 2000)
      })),
      routingFiles: routingFiles.slice(0, 20).map(f => ({
        repository: f.repositoryName,
        path: f.path,
        content: truncate(f.content, 2000)
      })),
      products: this.products
    };
  }

  /**
   * Build the cross-repo role mapping prompt
   */
  buildCrossRepoRoleMappingPrompt(context) {
    return `Analyze this MULTI-REPOSITORY codebase to understand the ROLE and PERMISSION structure.

CRITICAL: Auth may be defined in one repo and consumed in another.

REPOSITORIES:
${JSON.stringify(context.repositories, null, 2)}

DETECTED PRODUCTS:
${JSON.stringify(context.products, null, 2)}

AUTHENTICATION & AUTHORIZATION FILES (across all repos):
${context.authFiles.map(f => `
--- [${f.repository}] ${f.path} ---
${f.content}
`).join('\n')}

API DEFINITION FILES (across all repos):
${context.apiFiles.map(f => `
--- [${f.repository}] ${f.path} ---
${f.content}
`).join('\n')}

ROUTING FILES (across all repos):
${context.routingFiles.map(f => `
--- [${f.repository}] ${f.path} ---
${f.content}
`).join('\n')}

TASK: Analyze the role and permission structure ACROSS ALL REPOSITORIES.

CROSS-REPO CONSIDERATIONS:
1. Auth service in one repo (e.g., auth-service) may issue tokens verified in another (e.g., backend-api)
2. Frontend roles in one repo may map to backend permissions in another
3. Shared middleware in one repo may be imported by multiple API repos
4. JWT/token validation may happen in a different repo than where tokens are issued

You must identify:
1. What ROLES exist across the entire system
2. What each role is INTENDED to access
3. Which APIs belong to which roles (tracking which repo each API is in)
4. APIs that are SHARED across products
5. OVERPOWERED endpoints (endpoints with more access than they should have)
6. CROSS-REPO AUTH FLOW (how auth flows between repos)

RESPOND WITH THIS EXACT JSON STRUCTURE:
{
  "roles": [
    {
      "name": "role name",
      "type": "user|admin|partner|operator|internal|public",
      "description": "what this role represents",
      "products": ["which products this role uses"],
      "definedIn": ["repos where this role is defined"],
      "usedIn": ["repos where this role is checked"],
      "inferredFrom": ["code evidence across repos"],
      "capabilities": ["what this role can do"]
    }
  ],
  "apiPermissions": [
    {
      "endpoint": "/api/path or pattern",
      "method": "GET|POST|PUT|DELETE|*",
      "repository": "which repo contains this API",
      "intendedRoles": ["roles that should access this"],
      "actualProtection": "description of current protection",
      "product": "which product owns this API",
      "concernLevel": "none|low|medium|high",
      "concern": "description of any concern"
    }
  ],
  "overpoweredEndpoints": [
    {
      "endpoint": "/api/path",
      "repository": "which repo",
      "issue": "what makes it overpowered",
      "risk": "what could go wrong",
      "recommendation": "how to fix"
    }
  ],
  "crossProductApis": [
    {
      "endpoint": "/api/path",
      "repository": "which repo contains it",
      "usedBy": ["list of products"],
      "consideration": "any multi-product concerns"
    }
  ],
  "crossRepoAuthFlow": {
    "authProvider": "repo that issues/validates auth",
    "consumers": ["repos that consume auth"],
    "tokenType": "JWT|session|cookie|etc",
    "flowDescription": "how auth flows between repos"
  },
  "securityConcerns": [
    {
      "type": "missing-auth|weak-auth|role-confusion|data-exposure|cross-repo-leak|other",
      "description": "what the concern is",
      "affectedRepos": ["repos affected"],
      "affectedEndpoints": ["endpoints affected"],
      "severity": "high|medium|low",
      "recommendation": "how to address"
    }
  ],
  "reasoning": "Explain your cross-repo analysis and key findings"
}`;
  }

  /**
   * Validate the role structure
   */
  validateRoleStructure(result) {
    if (!result.roles || !Array.isArray(result.roles)) {
      result.roles = [];
    }
    if (!result.apiPermissions || !Array.isArray(result.apiPermissions)) {
      result.apiPermissions = [];
    }
    if (!result.overpoweredEndpoints) {
      result.overpoweredEndpoints = [];
    }
    if (!result.crossProductApis) {
      result.crossProductApis = [];
    }
    if (!result.crossRepoAuthFlow) {
      result.crossRepoAuthFlow = {
        authProvider: 'unknown',
        consumers: [],
        tokenType: 'unknown',
        flowDescription: 'Could not determine auth flow'
      };
    }
    if (!result.securityConcerns) {
      result.securityConcerns = [];
    }
  }
}

export default AIRolePermissionMapper;
