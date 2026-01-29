/**
 * Reports API Routes
 */

import express from 'express';
import path from 'path';
import fs from 'fs';
import ReportGenerator from '../../reports/ReportGenerator.js';

const router = express.Router();

// Store analyses for report generation (reference from analysis routes)
const getAnalysis = (id) => {
    // In production, use a proper store
    return global.activeAnalyses?.get(id);
};

/**
 * Generate JSON report
 */
router.get('/json/:analysisId', async (req, res) => {
    try {
        const analysisId = req.params.analysisId;

        // For demo, generate from stored results
        const resultsPath = path.join(process.cwd(), 'results', `${analysisId}.json`);

        if (fs.existsSync(resultsPath)) {
            const results = JSON.parse(fs.readFileSync(resultsPath, 'utf-8'));
            const generator = new ReportGenerator(results);
            res.json(generator.generateJSON());
        } else {
            res.status(404).json({ error: 'Analysis results not found' });
        }
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Generate PDF report
 */
router.get('/pdf/:analysisId', async (req, res) => {
    try {
        const analysisId = req.params.analysisId;
        const resultsPath = path.join(process.cwd(), 'results', `${analysisId}.json`);

        if (!fs.existsSync(resultsPath)) {
            return res.status(404).json({ error: 'Analysis results not found' });
        }

        const results = JSON.parse(fs.readFileSync(resultsPath, 'utf-8'));
        const generator = new ReportGenerator(results);

        const pdfPath = path.join(process.cwd(), 'results', `${analysisId}-report.pdf`);
        await generator.generatePDF(pdfPath);

        res.download(pdfPath, `testing-intelligence-report-${analysisId}.pdf`);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

/**
 * Get report summary (quick view)
 */
router.get('/summary/:analysisId', async (req, res) => {
    try {
        const analysisId = req.params.analysisId;
        const resultsPath = path.join(process.cwd(), 'results', `${analysisId}.json`);

        if (!fs.existsSync(resultsPath)) {
            return res.status(404).json({ error: 'Analysis results not found' });
        }

        const results = JSON.parse(fs.readFileSync(resultsPath, 'utf-8'));

        res.json({
            analysisId,
            summary: results.summary,
            products: results.products?.map(p => p.name) || [],
            generatedAt: new Date().toISOString()
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

export default router;
