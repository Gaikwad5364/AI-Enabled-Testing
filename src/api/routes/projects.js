/**
 * Projects API Routes
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import simpleGit from 'simple-git';

const router = express.Router();

/**
 * Validate a repository URL
 */
router.post('/validate', async (req, res) => {
    try {
        const { repoUrl } = req.body;

        if (!repoUrl) {
            return res.status(400).json({ error: 'repoUrl is required' });
        }

        const git = simpleGit();

        // Check if it's a valid git URL
        try {
            await git.listRemote([repoUrl]);
            res.json({ valid: true, repoUrl });
        } catch {
            res.json({ valid: false, error: 'Cannot access repository' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Validate a local path
 */
router.post('/validate-local', (req, res) => {
    try {
        const { localPath } = req.body;

        if (!localPath) {
            return res.status(400).json({ error: 'localPath is required' });
        }

        const exists = fs.existsSync(localPath);
        const hasPackageJson = fs.existsSync(path.join(localPath, 'package.json'));
        const isDirectory = exists && fs.statSync(localPath).isDirectory();

        res.json({
            valid: exists && isDirectory,
            exists,
            isDirectory,
            hasPackageJson,
            localPath
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get project info preview
 */
router.post('/preview', (req, res) => {
    try {
        const { localPath } = req.body;

        if (!localPath || !fs.existsSync(localPath)) {
            return res.status(400).json({ error: 'Valid path required' });
        }

        const preview = {
            path: localPath,
            hasPackageJson: false,
            name: path.basename(localPath),
            possibleProducts: [],
            fileCount: 0
        };

        // Check for package.json
        const pkgPath = path.join(localPath, 'package.json');
        if (fs.existsSync(pkgPath)) {
            preview.hasPackageJson = true;
            const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf-8'));
            preview.name = pkg.name || preview.name;
        }

        // Scan top-level directories for product hints
        const entries = fs.readdirSync(localPath, { withFileTypes: true });
        const productHints = ['admin', 'partner', 'app', 'client', 'api', 'backend', 'scanner'];

        for (const entry of entries) {
            if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
                const nameL = entry.name.toLowerCase();
                if (productHints.some(h => nameL.includes(h))) {
                    preview.possibleProducts.push(entry.name);
                }
            }
            if (entry.isFile()) {
                preview.fileCount++;
            }
        }

        res.json(preview);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
