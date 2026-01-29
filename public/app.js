/**
 * AI Testing Intelligence Platform - Frontend v3
 * Multi-Repository Support
 */

class AITestingApp {
    constructor() {
        this.repositories = [];
        this.currentAnalysisId = null;
        this.pollInterval = null;

        this.init();
    }

    init() {
        this.bindEvents();
        this.checkAIStatus();
        this.updateRepoList();
    }

    bindEvents() {
        // Add repository button
        document.getElementById('addRepoBtn').addEventListener('click', () => this.showRepoModal());

        // Modal close
        document.getElementById('closeModal').addEventListener('click', () => this.hideRepoModal());
        document.getElementById('cancelRepo').addEventListener('click', () => this.hideRepoModal());

        // Source toggle
        document.querySelectorAll('.source-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.toggleSource(e.target.dataset.source));
        });

        // Confirm add repo
        document.getElementById('confirmRepo').addEventListener('click', () => this.addRepository());

        // Start analysis
        document.getElementById('startAnalysis').addEventListener('click', () => this.startAnalysis());

        // New analysis
        document.getElementById('newAnalysis').addEventListener('click', () => this.resetToInput());

        // Download buttons
        document.getElementById('downloadJson').addEventListener('click', () => this.downloadJson());
        document.getElementById('downloadPdf').addEventListener('click', () => this.downloadPdf());

        // Keyboard shortcuts
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') this.hideRepoModal();
        });
    }

    async checkAIStatus() {
        try {
            const response = await fetch('/api/health');
            const data = await response.json();

            const statusEl = document.getElementById('aiStatus');
            if (data.aiEnabled) {
                statusEl.innerHTML = `
          <span class="status-dot status-active"></span>
          <span class="status-text">AI Ready</span>
        `;
            } else {
                statusEl.innerHTML = `
          <span class="status-dot status-inactive"></span>
          <span class="status-text">AI Disabled</span>
        `;
            }
        } catch (error) {
            console.error('Failed to check AI status:', error);
        }
    }

    showRepoModal() {
        document.getElementById('repoModal').classList.add('active');
        document.getElementById('repoUrl').focus();
    }

    hideRepoModal() {
        document.getElementById('repoModal').classList.remove('active');
        this.clearModalInputs();
    }

    clearModalInputs() {
        document.getElementById('repoUrl').value = '';
        document.getElementById('localPath').value = '';
        document.getElementById('repoName').value = '';
        document.getElementById('repoType').value = 'unknown';
    }

    toggleSource(source) {
        document.querySelectorAll('.source-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.source === source);
        });

        document.getElementById('urlInput').classList.toggle('hidden', source !== 'url');
        document.getElementById('localInput').classList.toggle('hidden', source !== 'local');
    }

    addRepository() {
        const activeSource = document.querySelector('.source-btn.active').dataset.source;
        const url = document.getElementById('repoUrl').value.trim();
        const localPath = document.getElementById('localPath').value.trim();
        const type = document.getElementById('repoType').value;
        const name = document.getElementById('repoName').value.trim();

        const repo = {
            type,
            name: name || this.extractRepoName(activeSource === 'url' ? url : localPath)
        };

        if (activeSource === 'url') {
            if (!url) {
                alert('Please enter a Git repository URL');
                return;
            }
            repo.url = url;
        } else {
            if (!localPath) {
                alert('Please enter a local path');
                return;
            }
            repo.localPath = localPath;
        }

        this.repositories.push(repo);
        this.hideRepoModal();
        this.updateRepoList();
    }

    extractRepoName(source) {
        if (!source) return 'Unknown';
        const parts = source.split(/[/\\]/).filter(Boolean);
        let name = parts[parts.length - 1];
        return name.replace(/\.git$/, '');
    }

    removeRepository(index) {
        this.repositories.splice(index, 1);
        this.updateRepoList();
    }

    updateRepoList() {
        const listEl = document.getElementById('repoList');
        const emptyEl = document.getElementById('repoEmpty');
        const startBtn = document.getElementById('startAnalysis');
        const buttonText = document.getElementById('analysisButtonText');
        const analysisHint = document.getElementById('analysisHint');
        const analysisTitle = document.getElementById('analysisTitle');
        const analysisSubtitle = document.getElementById('analysisSubtitle');

        if (this.repositories.length === 0) {
            listEl.innerHTML = '';
            emptyEl.classList.remove('hidden');
            startBtn.disabled = true;
            buttonText.textContent = 'Start Analysis';
            analysisHint.textContent = 'Add at least one repository to begin';
            analysisTitle.textContent = 'Repository Analysis';
            analysisSubtitle.textContent = 'Analyze one or more repositories. Add a single repo for solo analysis, or multiple repos for cross-repository insights.';
            return;
        }

        emptyEl.classList.add('hidden');
        startBtn.disabled = false;

        // Adapt UI based on single vs multi-repo
        const isSingleRepo = this.repositories.length === 1;

        if (isSingleRepo) {
            buttonText.textContent = 'Start Single-Repo Analysis';
            analysisHint.textContent = 'Analyzing one repository. Add more for cross-repo insights.';
            analysisTitle.textContent = 'Single Repository Analysis';
            analysisSubtitle.textContent = 'Analyzing a single repository. Cross-repo analysis is disabled. Add more repositories to enable multi-repo insights.';
        } else {
            buttonText.textContent = `Start Multi-Repo Analysis (${this.repositories.length} repos)`;
            analysisHint.textContent = 'Cross-repository analysis enabled. All repos will be analyzed as a unified system.';
            analysisTitle.textContent = 'Multi-Repository Analysis';
            analysisSubtitle.textContent = 'Analyzing multiple repositories as a unified system. Products are detected as logical entities spanning repos.';
        }

        listEl.innerHTML = this.repositories.map((repo, i) => `
      <div class="repo-item">
        <div class="repo-info">
          <span class="repo-type-badge">${repo.type}</span>
          <span class="repo-name">${repo.name}</span>
          <span class="repo-source">${repo.url || repo.localPath}</span>
        </div>
        <button class="repo-remove" onclick="app.removeRepository(${i})">×</button>
      </div>
    `).join('');
    }

    async startAnalysis() {
        if (this.repositories.length === 0) return;

        try {
            const response = await fetch('/api/analysis/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    repositories: this.repositories,
                    projectName: `Analysis - ${new Date().toISOString()}`
                })
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to start analysis');
            }

            this.currentAnalysisId = data.analysisId;
            this.showProgress(data.repositories);
            this.startPolling();

        } catch (error) {
            alert(`Error: ${error.message}`);
        }
    }

    showProgress(repoCount) {
        document.getElementById('inputSection').classList.add('hidden');
        document.getElementById('progressSection').classList.remove('hidden');
        document.getElementById('resultsSection').classList.add('hidden');

        const isSingleRepo = this.repositories.length === 1;
        document.getElementById('repoCount').textContent = isSingleRepo
            ? '1 repository (single-repo mode)'
            : `${repoCount} repositories (multi-repo mode)`;

        // Show repo badges
        const repoNames = this.repositories.map(r => r.name);
        document.getElementById('progressRepos').innerHTML = repoNames.map(name => `
      <span class="repo-badge">${name}</span>
    `).join('');

        // Generate phases based on analysis mode
        const phaseList = document.getElementById('phaseList');
        const singleRepoPhases = [
            { id: 1, name: 'Deterministic Fact Extraction' },
            { id: 2, name: 'Schema Validation' },
            { id: 3, name: 'API Endpoint Analysis' },
            { id: 4, name: 'Authentication Pattern Detection' },
            { id: 5, name: 'Static Code Analysis' },
            { id: 6, name: 'AI Reasoning on Facts' },
            { id: 7, name: 'Report Generation' }
        ];

        const multiRepoPhases = [
            { id: 1, name: 'Deterministic Fact Extraction' },
            { id: 2, name: 'Schema Validation' },
            { id: 3, name: 'Cross-Repo Relationship Detection' },
            { id: 4, name: 'Unified Product Boundary Detection' },
            { id: 5, name: 'Cross-Repo Auth Flow Analysis' },
            { id: 6, name: 'Multi-Repo Static Analysis' },
            { id: 7, name: 'AI Reasoning on Facts' },
            { id: 8, name: 'Cross-Repo Report Generation' }
        ];

        const phases = isSingleRepo ? singleRepoPhases : multiRepoPhases;
        phaseList.innerHTML = phases.map(p => `
          <div class="phase-item" data-phase="${p.id}">
            <span class="phase-status">⏳</span>
            <span class="phase-name">${p.name}</span>
          </div>
        `).join('');
    }

    startPolling() {
        this.pollInterval = setInterval(() => this.pollStatus(), 2000);
    }

    stopPolling() {
        if (this.pollInterval) {
            clearInterval(this.pollInterval);
            this.pollInterval = null;
        }
    }

    async pollStatus() {
        try {
            const response = await fetch(`/api/analysis/status/${this.currentAnalysisId}`);
            const data = await response.json();

            if (data.status === 'complete') {
                this.stopPolling();
                this.fetchResults();
            } else if (data.status === 'failed') {
                this.stopPolling();
                alert(`Analysis failed: ${data.error}`);
                this.resetToInput();
            } else {
                this.updateProgress(data.progress);
            }

        } catch (error) {
            console.error('Polling error:', error);
        }
    }

    updateProgress(progress) {
        if (!progress) return;

        const { phase, name, status, percentComplete } = progress;

        // Update progress bar
        document.getElementById('progressFill').style.width = `${percentComplete}%`;
        document.getElementById('progressText').textContent = name;

        // Update phases
        document.querySelectorAll('.phase-item').forEach(el => {
            const phaseNum = parseInt(el.dataset.phase);
            const statusEl = el.querySelector('.phase-status');

            if (phaseNum < phase) {
                statusEl.textContent = '✅';
                el.classList.add('complete');
                el.classList.remove('active');
            } else if (phaseNum === phase) {
                statusEl.textContent = status === 'complete' ? '✅' : '🔄';
                el.classList.add('active');
                el.classList.remove('complete');
            } else {
                statusEl.textContent = '⏳';
                el.classList.remove('active', 'complete');
            }
        });
    }

    async fetchResults() {
        try {
            const response = await fetch(`/api/analysis/results/${this.currentAnalysisId}`);
            const data = await response.json();

            this.displayResults(data);

        } catch (error) {
            alert(`Failed to fetch results: ${error.message}`);
        }
    }

    displayResults(report) {
        document.getElementById('progressSection').classList.add('hidden');
        document.getElementById('resultsSection').classList.remove('hidden');

        // Repository Overview
        const repoOverview = report.projectOverview?.repositories || [];
        document.getElementById('repoOverview').innerHTML = repoOverview.map(r => `
      <div class="repo-card">
        <span class="repo-type-badge">${r.type}</span>
        <span class="repo-name">${r.name}</span>
      </div>
    `).join('');

        // Products
        const products = report.projectOverview?.productsIdentified || [];
        document.getElementById('productsGrid').innerHTML = products.map(p => `
      <div class="product-card">
        <div class="product-header">
          <span class="product-type">${p.type}</span>
          <span class="product-name">${p.name}</span>
        </div>
        <div class="product-repos">
          ${(p.contributingRepositories || []).map(r => `
            <span class="repo-chip">${r.repositoryName} (${r.role})</span>
          `).join('')}
        </div>
        <div class="product-roles">
          Roles: ${(p.roles || []).join(', ')}
        </div>
      </div>
    `).join('') || '<p>No products detected</p>';

        // Scores
        const scores = report.overallReadiness?.scores || {};
        document.getElementById('scoresGrid').innerHTML = `
      <div class="score-item">
        <span class="score-label">Security</span>
        <div class="score-bar"><div class="score-fill" style="width: ${scores.security || 0}%"></div></div>
        <span class="score-value">${scores.security || 0}/100</span>
      </div>
      <div class="score-item">
        <span class="score-label">Code Quality</span>
        <div class="score-bar"><div class="score-fill" style="width: ${scores.codeQuality || 0}%"></div></div>
        <span class="score-value">${scores.codeQuality || 0}/100</span>
      </div>
      <div class="score-item">
        <span class="score-label">Architecture</span>
        <div class="score-bar"><div class="score-fill" style="width: ${scores.architecture || 0}%"></div></div>
        <span class="score-value">${scores.architecture || 0}/100</span>
      </div>
      <div class="score-item">
        <span class="score-label">Performance</span>
        <div class="score-bar"><div class="score-fill" style="width: ${scores.performance || 0}%"></div></div>
        <span class="score-value">${scores.performance || 0}/100</span>
      </div>
    `;

        // Critical Issues
        const issues = report.overallReadiness?.criticalIssues || [];
        document.getElementById('issuesList').innerHTML = issues.length > 0
            ? issues.map(i => `
        <div class="issue-item severity-high">
          <div class="issue-header">
            <span class="issue-type">${i.type}</span>
            ${i.repository || i.affectedRepositories ? `
              <span class="issue-repo">${i.repository || i.affectedRepositories?.join(', ')}</span>
            ` : ''}
          </div>
          <p class="issue-description">${i.humanExplanation || i.description}</p>
          <p class="issue-fix"><strong>Fix:</strong> ${i.recommendation}</p>
        </div>
      `).join('')
            : '<p class="no-issues">No critical issues found! 🎉</p>';

        // Recommendations
        const recs = report.overallReadiness?.recommendations || [];
        document.getElementById('recommendationsList').innerHTML = recs.length > 0
            ? recs.map(r => `
        <div class="rec-item priority-${r.priority}">
          <span class="rec-priority">${r.priority?.toUpperCase()}</span>
          <span class="rec-area">${r.area}</span>
          <p class="rec-action">${r.action}</p>
        </div>
      `).join('')
            : '<p>No recommendations at this time.</p>';

        // Executive Summary
        document.getElementById('executiveSummary').innerHTML = `
      <pre>${report.overallReadiness?.executiveSummary || 'Analysis complete.'}</pre>
    `;

        this.currentReport = report;
    }

    resetToInput() {
        this.stopPolling();
        this.currentAnalysisId = null;

        document.getElementById('inputSection').classList.remove('hidden');
        document.getElementById('progressSection').classList.add('hidden');
        document.getElementById('resultsSection').classList.add('hidden');
    }

    async downloadJson() {
        if (!this.currentReport) return;

        const blob = new Blob([JSON.stringify(this.currentReport, null, 2)],
            { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `analysis-report-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
    }

    async downloadPdf() {
        if (!this.currentAnalysisId) return;

        try {
            const response = await fetch(`/api/reports/${this.currentAnalysisId}/pdf`);
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `analysis-report-${Date.now()}.pdf`;
            a.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            alert('Failed to download PDF');
        }
    }
}

// Initialize app
const app = new AITestingApp();
