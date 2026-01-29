/**
 * GCP Cloud Storage Service
 * 
 * ═══════════════════════════════════════════════════════════════════
 * PURE CLOUD IMPLEMENTATION - NO LOCAL FALLBACK
 * ═══════════════════════════════════════════════════════════════════
 * 
 * This class ONLY runs on Google Cloud Platform.
 * If this class is instantiated, it is assumed to be running in cloud.
 * 
 * CRITICAL RULES:
 * - NO useLocalFallback
 * - NO conditional logic for local
 * - NO filesystem operations
 * - ONLY GCS operations
 * 
 * Bucket Structure:
 * gs://testing-intelligence-platform/
 *   /projects/{projectId}/
 *     /repos/
 *       {repoId}/
 *         metadata.json
 *     /facts/
 *       api-facts.json
 *       auth-facts.json
 *       role-facts.json
 *       db-actions.json
 *       static-analysis-facts.json
 *       cross-repo-facts.json
 *     /summaries/
 *       repo-summary.json
 *       product-summary.json
 *       security-summary.json
 *     /reports/
 *       final-report.json
 *       final-report.pdf
 */

import { Storage } from '@google-cloud/storage';

export class GCPStorageService {
    constructor(config = {}) {
        this.bucketName = config.bucketName || process.env.GCS_BUCKET || 'testing-intelligence-platform';
        this.projectId = config.gcpProjectId || process.env.GCP_PROJECT_ID;

        // Initialize storage client
        // In Cloud Run, credentials are automatic via service account
        this.storage = new Storage({
            projectId: this.projectId
        });

        this.bucket = this.storage.bucket(this.bucketName);

        console.log(`☁️  GCPStorageService initialized: bucket=${this.bucketName}, project=${this.projectId}`);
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
        const jsonData = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
        const file = this.bucket.file(filePath);

        await file.save(jsonData, {
            contentType: 'application/json',
            metadata: {
                cacheControl: 'private, max-age=0',
                custom: {
                    timestamp: new Date().toISOString()
                }
            }
        });

        console.log(`📦 Uploaded to GCS: ${filePath}`);
        return { path: filePath, size: jsonData.length };
    }

    /**
     * Store facts (deterministic analysis output)
     */
    async storeFacts(projectId, factType, facts) {
        const filePath = `${this.getProjectPath(projectId)}/facts/${factType}.json`;
        const data = JSON.stringify(facts, null, 2);

        const file = this.bucket.file(filePath);
        await file.save(data, {
            contentType: 'application/json',
            metadata: {
                cacheControl: 'private, max-age=0',
                custom: {
                    factType,
                    projectId,
                    timestamp: new Date().toISOString()
                }
            }
        });

        console.log(`📦 Stored facts: ${factType} for project ${projectId}`);
        return { path: filePath, size: data.length };
    }

    /**
     * Retrieve facts
     */
    async getFacts(projectId, factType) {
        const filePath = `${this.getProjectPath(projectId)}/facts/${factType}.json`;

        try {
            const file = this.bucket.file(filePath);
            const [contents] = await file.download();
            return JSON.parse(contents.toString());
        } catch (error) {
            if (error.code === 404) {
                return null;
            }
            throw error;
        }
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

        const file = this.bucket.file(filePath);
        await file.save(data, {
            contentType: 'application/json',
            metadata: {
                custom: {
                    summaryType,
                    projectId,
                    timestamp: new Date().toISOString(),
                    aiGenerated: 'true'
                }
            }
        });

        console.log(`📝 Stored summary: ${summaryType} for project ${projectId}`);
        return { path: filePath, size: data.length };
    }

    /**
     * Get summary (check cache before regenerating)
     */
    async getSummary(projectId, summaryType) {
        const filePath = `${this.getProjectPath(projectId)}/summaries/${summaryType}.json`;

        try {
            const file = this.bucket.file(filePath);
            const [contents] = await file.download();
            return JSON.parse(contents.toString());
        } catch (error) {
            if (error.code === 404) {
                return null;
            }
            throw error;
        }
    }

    /**
     * Store final report
     */
    async storeReport(projectId, report, format = 'json') {
        const filePath = `${this.getProjectPath(projectId)}/reports/final-report.${format}`;
        const data = format === 'json' ? JSON.stringify(report, null, 2) : report;
        const contentType = format === 'json' ? 'application/json' : 'application/pdf';

        const file = this.bucket.file(filePath);
        await file.save(data, {
            contentType,
            metadata: {
                custom: {
                    projectId,
                    timestamp: new Date().toISOString(),
                    format
                }
            }
        });

        console.log(`📊 Stored report: ${format} for project ${projectId}`);
        return { path: filePath, size: data.length };
    }

    /**
     * Get report
     */
    async getReport(projectId, format = 'json') {
        const filePath = `${this.getProjectPath(projectId)}/reports/final-report.${format}`;

        try {
            const file = this.bucket.file(filePath);
            const [contents] = await file.download();

            if (format === 'json') {
                return JSON.parse(contents.toString());
            }
            return contents;
        } catch (error) {
            if (error.code === 404) {
                return null;
            }
            throw error;
        }
    }

    /**
     * Store repository metadata
     */
    async storeRepoMetadata(projectId, repoId, metadata) {
        const filePath = `${this.getProjectPath(projectId)}/repos/${repoId}/metadata.json`;
        const data = JSON.stringify(metadata, null, 2);

        const file = this.bucket.file(filePath);
        await file.save(data, {
            contentType: 'application/json'
        });

        return { path: filePath };
    }

    /**
     * Check if facts exist and are fresh (for incremental analysis)
     */
    async areFactsFresh(projectId, factType, maxAgeMs = 24 * 60 * 60 * 1000) {
        const filePath = `${this.getProjectPath(projectId)}/facts/${factType}.json`;

        try {
            const file = this.bucket.file(filePath);
            const [metadata] = await file.getMetadata();
            const updated = new Date(metadata.updated).getTime();
            return (Date.now() - updated) < maxAgeMs;
        } catch {
            return false;
        }
    }

    /**
     * Generate signed URL for report download
     */
    async getReportDownloadUrl(projectId, format = 'json', expiresInMinutes = 60) {
        const filePath = `${this.getProjectPath(projectId)}/reports/final-report.${format}`;

        const file = this.bucket.file(filePath);
        const [url] = await file.getSignedUrl({
            action: 'read',
            expires: Date.now() + expiresInMinutes * 60 * 1000
        });

        return url;
    }

    /**
     * List files with prefix
     */
    async listFiles(prefix) {
        const [files] = await this.bucket.getFiles({ prefix });
        return files.map(file => file.name);
    }

    /**
     * Delete file
     */
    async deleteFile(filePath) {
        try {
            await this.bucket.file(filePath).delete();
            return true;
        } catch {
            return false;
        }
    }
}

export default GCPStorageService;
