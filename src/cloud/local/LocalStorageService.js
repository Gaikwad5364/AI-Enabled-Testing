/**
 * Local Storage Service
 * 
 * Pure local filesystem implementation.
 * ZERO Google Cloud imports.
 * Used when USE_LOCAL_STORAGE=true
 * 
 * This class is completely offline and requires:
 * - No GCP Project ID
 * - No credentials
 * - No network access
 */

import fs from 'fs';
import path from 'path';

export class LocalStorageService {
    constructor(config = {}) {
        this.localStoragePath = config.storagePath || path.join(process.cwd(), 'local-storage');

        // Ensure base directory exists
        if (!fs.existsSync(this.localStoragePath)) {
            fs.mkdirSync(this.localStoragePath, { recursive: true });
        }

        console.log(`📁 LocalStorageService initialized at: ${this.localStoragePath}`);
    }

    /**
     * Get the base path for a project
     */
    getProjectPath(projectId) {
        return `projects/${projectId}`;
    }

    /**
     * Upload JSON data
     */
    async uploadJSON(filePath, data) {
        const fullPath = path.join(this.localStoragePath, filePath);
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        const jsonData = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
        fs.writeFileSync(fullPath, jsonData);
        return { path: filePath, size: jsonData.length };
    }

    /**
     * Store facts (deterministic analysis output)
     */
    async storeFacts(projectId, factType, facts) {
        const filePath = `${this.getProjectPath(projectId)}/facts/${factType}.json`;
        const data = JSON.stringify(facts, null, 2);
        return this.storeLocal(filePath, data);
    }

    /**
     * Retrieve facts
     */
    async getFacts(projectId, factType) {
        const filePath = `${this.getProjectPath(projectId)}/facts/${factType}.json`;
        return this.getLocal(filePath);
    }

    /**
     * Get all facts for a project
     */
    async getAllFacts(projectId) {
        const factTypes = [
            'api-facts',
            'auth-facts',
            'role-facts',
            'db-actions',
            'static-analysis-facts',
            'cross-repo-facts',
            'dependency-facts',
            'config-facts'
        ];

        const facts = {};
        for (const factType of factTypes) {
            const data = await this.getFacts(projectId, factType);
            if (data) {
                facts[factType] = data;
            }
        }

        return facts;
    }

    /**
     * Store AI-generated summary
     */
    async storeSummary(projectId, summaryType, summary) {
        const filePath = `${this.getProjectPath(projectId)}/summaries/${summaryType}.json`;
        const data = JSON.stringify(summary, null, 2);
        return this.storeLocal(filePath, data);
    }

    /**
     * Get summary
     */
    async getSummary(projectId, summaryType) {
        const filePath = `${this.getProjectPath(projectId)}/summaries/${summaryType}.json`;
        return this.getLocal(filePath);
    }

    /**
     * Store final report
     */
    async storeReport(projectId, report, format = 'json') {
        const filePath = `${this.getProjectPath(projectId)}/reports/final-report.${format}`;
        const data = format === 'json' ? JSON.stringify(report, null, 2) : report;
        return this.storeLocal(filePath, data);
    }

    /**
     * Get report
     */
    async getReport(projectId, format = 'json') {
        const filePath = `${this.getProjectPath(projectId)}/reports/final-report.${format}`;
        return this.getLocal(filePath);
    }

    /**
     * Store repository metadata
     */
    async storeRepoMetadata(projectId, repoId, metadata) {
        const filePath = `${this.getProjectPath(projectId)}/repos/${repoId}/metadata.json`;
        const data = JSON.stringify(metadata, null, 2);
        return this.storeLocal(filePath, data);
    }

    /**
     * Check if facts exist and are fresh
     */
    async areFactsFresh(projectId, factType, maxAgeMs = 24 * 60 * 60 * 1000) {
        const filePath = `${this.getProjectPath(projectId)}/facts/${factType}.json`;
        const localPath = path.join(this.localStoragePath, filePath);

        if (!fs.existsSync(localPath)) return false;

        const stats = fs.statSync(localPath);
        return (Date.now() - stats.mtimeMs) < maxAgeMs;
    }

    /**
     * Generate download URL (returns local API path)
     */
    async getReportDownloadUrl(projectId, format = 'json') {
        return `/api/reports/${projectId}/${format}`;
    }

    /**
     * Store data locally
     */
    async storeLocal(filePath, data) {
        const fullPath = path.join(this.localStoragePath, filePath);
        fs.mkdirSync(path.dirname(fullPath), { recursive: true });
        fs.writeFileSync(fullPath, data);
        console.log(`📁 Stored locally: ${filePath}`);
        return { path: filePath, size: data.length };
    }

    /**
     * Get data from local storage
     */
    async getLocal(filePath) {
        const fullPath = path.join(this.localStoragePath, filePath);

        if (!fs.existsSync(fullPath)) {
            return null;
        }

        const data = fs.readFileSync(fullPath, 'utf-8');
        try {
            return JSON.parse(data);
        } catch {
            return data;
        }
    }

    /**
     * List files in directory
     */
    async listFiles(prefix) {
        const dirPath = path.join(this.localStoragePath, prefix);

        if (!fs.existsSync(dirPath)) {
            return [];
        }

        const files = [];
        const entries = fs.readdirSync(dirPath, { withFileTypes: true });

        for (const entry of entries) {
            if (entry.isFile()) {
                files.push(path.join(prefix, entry.name));
            }
        }

        return files;
    }

    /**
     * Delete file
     */
    async deleteFile(filePath) {
        const fullPath = path.join(this.localStoragePath, filePath);

        if (fs.existsSync(fullPath)) {
            fs.unlinkSync(fullPath);
            return true;
        }

        return false;
    }
}

export default LocalStorageService;
