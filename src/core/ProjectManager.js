/**
 * Project Manager
 * 
 * Top-level concept for managing multi-repository projects.
 * 
 * A PROJECT is a collection of repositories that together form a single platform.
 * Product boundaries are detected AFTER all repositories are indexed together.
 * 
 * Structure:
 * 
 * Project
 *  ├── Repository 1 (e.g., frontend)
 *  ├── Repository 2 (e.g., backend-api)
 *  ├── Repository 3 (e.g., auth-service)
 *       ↓
 *  Unified codebase index (cross-repo)
 *       ↓
 *  AI reasoning context (all repos visible)
 *       ↓
 *  Product boundary detection (logical products spanning repos)
 *       ↓
 *  Testing & reporting
 */

import fs from 'fs';
import path from 'path';
import simpleGit from 'simple-git';
import { v4 as uuidv4 } from 'uuid';

export class ProjectManager {
    constructor(projectId = null) {
        this.projectId = projectId || uuidv4();
        this.repositories = [];
        this.projectDir = path.join(process.cwd(), 'projects', this.projectId);
        this.metadata = {
            id: this.projectId,
            name: null,
            description: null,
            createdAt: new Date().toISOString(),
            repositories: []
        };
    }

    /**
     * Initialize project directory
     */
    async initialize() {
        fs.mkdirSync(this.projectDir, { recursive: true });
        return this;
    }

    /**
     * Add a repository to the project
     */
    async addRepository(config) {
        const repoId = uuidv4().substring(0, 8);
        const repoInfo = {
            id: repoId,
            name: config.name || this.extractRepoName(config.url || config.localPath),
            type: config.type || 'unknown', // frontend, backend, auth, shared, etc.
            url: config.url || null,
            localPath: config.localPath || null,
            clonedPath: null,
            status: 'pending'
        };

        // Clone if URL provided
        if (config.url) {
            const clonePath = path.join(this.projectDir, 'repos', repoId);
            fs.mkdirSync(clonePath, { recursive: true });

            const git = simpleGit();
            try {
                await git.clone(config.url, clonePath, ['--depth', '1']);
                repoInfo.clonedPath = clonePath;
                repoInfo.status = 'ready';
            } catch (error) {
                repoInfo.status = 'failed';
                repoInfo.error = error.message;
                throw new Error(`Failed to clone ${config.url}: ${error.message}`);
            }
        } else if (config.localPath) {
            // Validate local path exists
            if (!fs.existsSync(config.localPath)) {
                throw new Error(`Local path does not exist: ${config.localPath}`);
            }
            repoInfo.clonedPath = config.localPath;
            repoInfo.status = 'ready';
        }

        this.repositories.push(repoInfo);
        this.metadata.repositories.push(repoInfo);

        return repoInfo;
    }

    /**
     * Add multiple repositories at once
     */
    async addRepositories(configs) {
        const results = [];
        for (const config of configs) {
            try {
                const result = await this.addRepository(config);
                results.push(result);
            } catch (error) {
                results.push({
                    ...config,
                    status: 'failed',
                    error: error.message
                });
            }
        }
        return results;
    }

    /**
     * Get all repository paths for unified indexing
     */
    getRepositoryPaths() {
        return this.repositories
            .filter(r => r.status === 'ready')
            .map(r => ({
                id: r.id,
                name: r.name,
                type: r.type,
                path: r.clonedPath
            }));
    }

    /**
     * Get repository count
     */
    getRepositoryCount() {
        return this.repositories.length;
    }

    /**
     * Check if all repositories are ready
     */
    isReady() {
        return this.repositories.length > 0 &&
            this.repositories.every(r => r.status === 'ready');
    }

    /**
     * Extract repository name from URL or path
     */
    extractRepoName(source) {
        if (!source) return 'unknown';
        const parts = source.split(/[/\\]/).filter(Boolean);
        let name = parts[parts.length - 1];
        return name.replace(/\.git$/, '');
    }

    /**
     * Set project metadata
     */
    setMetadata(name, description) {
        this.metadata.name = name;
        this.metadata.description = description;
    }

    /**
     * Save project state to disk
     */
    async save() {
        const metaPath = path.join(this.projectDir, 'project.json');
        fs.writeFileSync(metaPath, JSON.stringify(this.metadata, null, 2));
    }

    /**
     * Load project from disk
     */
    static async load(projectId) {
        const projectDir = path.join(process.cwd(), 'projects', projectId);
        const metaPath = path.join(projectDir, 'project.json');

        if (!fs.existsSync(metaPath)) {
            throw new Error(`Project not found: ${projectId}`);
        }

        const metadata = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
        const project = new ProjectManager(projectId);
        project.metadata = metadata;
        project.repositories = metadata.repositories;

        return project;
    }

    /**
     * Clean up project directory
     */
    async cleanup() {
        if (fs.existsSync(this.projectDir)) {
            fs.rmSync(this.projectDir, { recursive: true, force: true });
        }
    }
}

export default ProjectManager;
