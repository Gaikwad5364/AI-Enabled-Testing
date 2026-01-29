/**
 * Unified Codebase Indexer
 * 
 * Indexes MULTIPLE repositories into a SINGLE unified context.
 * 
 * This is critical for multi-repo analysis:
 * - All repositories are indexed together
 * - Cross-repo relationships are tracked
 * - AI reasoning sees the COMPLETE system
 * 
 * Structure:
 * 
 * Repository 1 (frontend)
 *    └── files
 * Repository 2 (backend)
 *    └── files
 * Repository 3 (auth)
 *    └── files
 *        ↓
 * Unified Index
 *    └── All files with repo attribution
 *    └── Cross-repo relationship hints
 *    └── Merged structure view
 */

import fs from 'fs';
import path from 'path';
import { glob } from 'glob';

export class UnifiedCodebaseIndexer {
    constructor(repositories) {
        // repositories: [{ id, name, type, path }, ...]
        this.repositories = repositories;
        this.unifiedIndex = {
            repositories: [],
            files: [],
            structure: {},
            metadata: {},
            crossRepoHints: []
        };

        this.fileCategories = {
            routing: ['**/route*.{js,ts,jsx,tsx}', '**/router*.{js,ts}', '**/pages/**/*.{js,ts,jsx,tsx}', '**/app/**/page.{js,ts,jsx,tsx}'],
            api: ['**/api/**/*.{js,ts}', '**/controllers/**/*.{js,ts}', '**/handlers/**/*.{js,ts}'],
            auth: ['**/*auth*.{js,ts}', '**/*login*.{js,ts}', '**/*session*.{js,ts}', '**/*guard*.{js,ts}', '**/*middleware*.{js,ts}'],
            models: ['**/models/**/*.{js,ts}', '**/schemas/**/*.{js,ts}', '**/entities/**/*.{js,ts}'],
            config: ['**/*config*.{js,ts,json}', '**/.*rc', '**/*.config.{js,ts}'],
            components: ['**/components/**/*.{jsx,tsx}', '**/views/**/*.{jsx,tsx}'],
            services: ['**/services/**/*.{js,ts}', '**/lib/**/*.{js,ts}', '**/utils/**/*.{js,ts}']
        };
    }

    /**
     * Build unified index across all repositories
     */
    async buildUnifiedIndex() {
        console.log(`📂 Building unified index across ${this.repositories.length} repositories...`);

        // Index each repository
        for (const repo of this.repositories) {
            console.log(`  Indexing: ${repo.name} (${repo.type})`);
            const repoIndex = await this.indexRepository(repo);
            this.unifiedIndex.repositories.push(repoIndex);
            this.unifiedIndex.files.push(...repoIndex.files);
        }

        // Build unified structure
        this.unifiedIndex.structure = this.buildUnifiedStructure();

        // Detect cross-repo relationships
        this.unifiedIndex.crossRepoHints = this.detectCrossRepoRelationships();

        // Merge metadata
        this.unifiedIndex.metadata = this.mergeMetadata();

        console.log(`✅ Unified index: ${this.unifiedIndex.files.length} files across ${this.repositories.length} repos`);

        return this.unifiedIndex;
    }

    /**
     * Index a single repository
     */
    async indexRepository(repo) {
        const repoIndex = {
            id: repo.id,
            name: repo.name,
            type: repo.type,
            path: repo.path,
            files: [],
            metadata: null
        };

        try {
            const allFiles = await glob('**/*.{js,jsx,ts,tsx,json}', {
                cwd: repo.path,
                ignore: [
                    '**/node_modules/**',
                    '**/dist/**',
                    '**/build/**',
                    '**/.next/**',
                    '**/coverage/**',
                    '**/*.min.js',
                    '**/package-lock.json',
                    '**/yarn.lock'
                ]
            });

            for (const file of allFiles) {
                const filePath = path.join(repo.path, file);
                const stats = fs.statSync(filePath);

                if (stats.size > 500000) continue;

                const content = fs.readFileSync(filePath, 'utf-8');
                const category = this.categorizeFile(file);

                repoIndex.files.push({
                    // CRITICAL: Track repository attribution
                    repositoryId: repo.id,
                    repositoryName: repo.name,
                    repositoryType: repo.type,

                    path: file,
                    absolutePath: filePath,
                    // Unified path for cross-repo references
                    unifiedPath: `${repo.name}/${file}`,
                    size: stats.size,
                    category: category,
                    content: content,
                    lineCount: content.split('\n').length
                });
            }

            // Extract package.json metadata
            const pkgPath = path.join(repo.path, 'package.json');
            if (fs.existsSync(pkgPath)) {
                try {
                    repoIndex.metadata = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
                } catch { }
            }

        } catch (error) {
            console.error(`  Error indexing ${repo.name}:`, error.message);
        }

        return repoIndex;
    }

    /**
     * Categorize file based on patterns
     */
    categorizeFile(filePath) {
        const pathLower = filePath.toLowerCase();

        for (const [category, patterns] of Object.entries(this.fileCategories)) {
            for (const pattern of patterns) {
                const simplePattern = pattern.replace(/\*\*/g, '').replace(/\*/g, '').replace(/\{[^}]+\}/g, '');
                if (pathLower.includes(simplePattern.replace(/\./g, ''))) {
                    return category;
                }
            }
        }

        return 'other';
    }

    /**
     * Build unified structure view
     */
    buildUnifiedStructure() {
        const structure = {};

        for (const repo of this.unifiedIndex.repositories) {
            structure[repo.name] = {
                type: repo.type,
                files: repo.files.length,
                hasPackageJson: !!repo.metadata,
                framework: this.detectFramework(repo.metadata),
                children: {}
            };

            for (const file of repo.files) {
                const parts = file.path.split('/');
                let current = structure[repo.name].children;

                for (let i = 0; i < parts.length - 1; i++) {
                    if (!current[parts[i]]) {
                        current[parts[i]] = { type: 'directory', children: {} };
                    }
                    current = current[parts[i]].children;
                }

                current[parts[parts.length - 1]] = {
                    type: 'file',
                    category: file.category,
                    size: file.size
                };
            }
        }

        return structure;
    }

    /**
     * Detect cross-repository relationships
     */
    detectCrossRepoRelationships() {
        const hints = [];

        // Find API imports/references
        const apiPatterns = [];
        for (const file of this.unifiedIndex.files) {
            // Look for API URL patterns
            const apiUrlMatches = file.content.match(/['"`](https?:\/\/[^'"`]+|\/api\/[^'"`]+)['"`]/g) || [];
            for (const match of apiUrlMatches) {
                apiPatterns.push({
                    sourceRepo: file.repositoryName,
                    sourceFile: file.path,
                    pattern: match,
                    type: 'api-reference'
                });
            }

            // Look for environment variable references to other services
            const envMatches = file.content.match(/process\.env\.([\w_]+_URL|[\w_]+_API|[\w_]+_SERVICE)/g) || [];
            for (const match of envMatches) {
                hints.push({
                    sourceRepo: file.repositoryName,
                    sourceFile: file.path,
                    pattern: match,
                    type: 'service-reference'
                });
            }
        }

        // Detect frontend-backend relationships
        const frontendRepos = this.repositories.filter(r =>
            r.type === 'frontend' || r.name.toLowerCase().includes('frontend') || r.name.toLowerCase().includes('client')
        );
        const backendRepos = this.repositories.filter(r =>
            r.type === 'backend' || r.name.toLowerCase().includes('backend') || r.name.toLowerCase().includes('api')
        );

        if (frontendRepos.length > 0 && backendRepos.length > 0) {
            hints.push({
                type: 'frontend-backend-pair',
                frontendRepos: frontendRepos.map(r => r.name),
                backendRepos: backendRepos.map(r => r.name),
                relationship: 'Client-server architecture detected'
            });
        }

        // Detect shared auth/services
        const authRepos = this.repositories.filter(r =>
            r.type === 'auth' || r.name.toLowerCase().includes('auth') || r.name.toLowerCase().includes('shared')
        );

        if (authRepos.length > 0) {
            hints.push({
                type: 'shared-service',
                repos: authRepos.map(r => r.name),
                relationship: 'Shared authentication/service layer detected'
            });
        }

        return hints;
    }

    /**
     * Detect framework from package.json
     */
    detectFramework(metadata) {
        if (!metadata?.dependencies) return null;
        const deps = metadata.dependencies;

        if (deps['next']) return 'Next.js';
        if (deps['react']) return 'React';
        if (deps['vue']) return 'Vue';
        if (deps['angular']) return 'Angular';
        if (deps['express']) return 'Express';
        if (deps['fastify']) return 'Fastify';
        if (deps['@nestjs/core']) return 'NestJS';
        if (deps['koa']) return 'Koa';

        return null;
    }

    /**
     * Merge metadata from all repositories
     */
    mergeMetadata() {
        return {
            totalRepositories: this.repositories.length,
            totalFiles: this.unifiedIndex.files.length,
            repositories: this.repositories.map(r => ({
                id: r.id,
                name: r.name,
                type: r.type
            })),
            frameworks: this.unifiedIndex.repositories
                .map(r => ({ repo: r.name, framework: this.detectFramework(r.metadata) }))
                .filter(f => f.framework)
        };
    }

    /**
     * Get files by category across all repos
     */
    getFilesByCategory(category) {
        return this.unifiedIndex.files.filter(f => f.category === category);
    }

    /**
     * Get files by repository
     */
    getFilesByRepository(repoName) {
        return this.unifiedIndex.files.filter(f => f.repositoryName === repoName);
    }

    /**
     * Get unified digest for AI reasoning
     */
    getUnifiedDigestForAI(maxFilesPerRepo = 20, maxContentPerFile = 2000) {
        const priorityOrder = ['routing', 'api', 'auth', 'config', 'models', 'services', 'components', 'other'];

        const selectedFiles = [];

        // Select proportionally from each repo
        for (const repo of this.unifiedIndex.repositories) {
            const repoFiles = [...repo.files].sort((a, b) => {
                const aIdx = priorityOrder.indexOf(a.category);
                const bIdx = priorityOrder.indexOf(b.category);
                return aIdx - bIdx;
            });

            const selected = repoFiles.slice(0, maxFilesPerRepo);
            selectedFiles.push(...selected);
        }

        return {
            projectOverview: {
                totalRepositories: this.repositories.length,
                repositories: this.repositories.map(r => ({
                    name: r.name,
                    type: r.type,
                    framework: this.detectFramework(
                        this.unifiedIndex.repositories.find(ri => ri.id === r.id)?.metadata
                    ),
                    fileCount: this.unifiedIndex.repositories.find(ri => ri.id === r.id)?.files.length || 0
                }))
            },
            crossRepoHints: this.unifiedIndex.crossRepoHints,
            structure: this.getStructureSummary(),
            files: selectedFiles.map(f => ({
                repository: f.repositoryName,
                repositoryType: f.repositoryType,
                path: f.path,
                unifiedPath: f.unifiedPath,
                category: f.category,
                content: f.content.substring(0, maxContentPerFile)
            }))
        };
    }

    /**
     * Get structure summary for AI context
     */
    getStructureSummary() {
        const summary = [];

        for (const [repoName, repoStructure] of Object.entries(this.unifiedIndex.structure)) {
            summary.push(`\n=== ${repoName} (${repoStructure.type || 'unknown'}) ===`);
            if (repoStructure.framework) {
                summary.push(`Framework: ${repoStructure.framework}`);
            }
            summary.push(`Files: ${repoStructure.files}`);

            const walk = (node, prefix = '') => {
                const entries = Object.entries(node);
                if (entries.length > 15) {
                    summary.push(`${prefix}[${entries.length} items]`);
                    return;
                }
                for (const [name, child] of entries) {
                    if (child.type === 'directory') {
                        summary.push(`${prefix}${name}/`);
                        walk(child.children, prefix + '  ');
                    }
                }
            };

            walk(repoStructure.children);
        }

        return summary.join('\n');
    }
}

export default UnifiedCodebaseIndexer;
