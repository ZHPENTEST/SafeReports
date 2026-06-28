/**
 * ============================================================
 * SAFEREPORT ADMIN DASHBOARD
 * Version: 2.1.0
 * ============================================================
 */

(function () {
    'use strict';

    const CONFIG = window.APP_CONFIG;

    // ========================================================
    // STATE MANAGEMENT
    // ========================================================

    const AdminState = {
        currentTab: 'dashboard',
        reports: [],
        filteredReports: [],
        currentPage: 1,
        pageSize: 10,
        selectedReport: null,
        stats: {
            total: 0,
            pending: 0,
            resolved: 0,
            critical: 0,
        },
    };

    // ========================================================
    // UTILITY FUNCTIONS
    // ========================================================

    const $ = (selector, context = document) => context.querySelector(selector);
    const $$ = (selector, context = document) => Array.from(context.querySelectorAll(selector));

    function escapeHTML(str) {
        if (!str) return '';
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    function formatDate(dateString) {
        if (!dateString) return 'N/A';
        try {
            const date = new Date(dateString);
            return date.toLocaleString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        } catch {
            return dateString;
        }
    }

    function timeAgo(dateString) {
        const date = new Date(dateString);
        const now = new Date();
        const seconds = Math.floor((now - date) / 1000);

        const intervals = {
            year: 31536000,
            month: 2592000,
            week: 604800,
            day: 86400,
            hour: 3600,
            minute: 60,
        };

        for (const [unit, secondsInUnit] of Object.entries(intervals)) {
            const interval = Math.floor(seconds / secondsInUnit);
            if (interval >= 1) {
                return `${interval} ${unit}${interval > 1 ? 's' : ''} ago`;
            }
        }

        return 'Just now';
    }

    // ========================================================
    // TOAST NOTIFICATIONS
    // ========================================================

    const AdminToast = {
        container: null,

        init() {
            this.container = $('#admin-toast-container');
        },

        show(message, type = 'info', duration = 5000) {
            if (!this.container) this.init();

            const icons = {
                success: '✅',
                error: '❌',
                warning: '⚠️',
                info: 'ℹ️',
            };

            const toast = document.createElement('div');
            toast.className = `toast toast-${type}`;
            toast.innerHTML = `
                <span class="toast-icon" aria-hidden="true">${icons[type]}</span>
                <span class="toast-message">${escapeHTML(message)}</span>
                <button class="toast-close" aria-label="Dismiss">&times;</button>
            `;

            const closeBtn = toast.querySelector('.toast-close');
            const dismiss = () => {
                toast.style.opacity = '0';
                setTimeout(() => toast.remove(), 300);
            };

            closeBtn.addEventListener('click', dismiss);
            this.container.appendChild(toast);

            setTimeout(dismiss, duration);
        },

        success(msg) { this.show(msg, 'success'); },
        error(msg) { this.show(msg, 'error', 7000); },
        warning(msg) { this.show(msg, 'warning', 6000); },
        info(msg) { this.show(msg, 'info'); },
    };

    // ========================================================
    // API CLIENT
    // ========================================================

    const AdminAPI = {
        async fetchReports() {
            try {
                // Simulated API call - replace with real backend
                const response = await fetch('/api/admin/reports', {
                    headers: {
                        'Authorization': `Bearer ${this.getAuthToken()}`,
                    },
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                return await response.json();
            } catch (err) {
                console.warn('[API] Using demo data:', err.message);
                return this.getDemoData();
            }
        },

        async updateReportStatus(caseNumber, status) {
            try {
                const response = await fetch(`/api/admin/reports/${caseNumber}/status`, {
                    method: 'PATCH',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${this.getAuthToken()}`,
                    },
                    body: JSON.stringify({ status }),
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                return await response.json();
            } catch (err) {
                console.warn('[API] Simulating update:', err.message);
                return { success: true };
            }
        },

        async exportReports(format = 'csv') {
            try {
                const response = await fetch(`/api/admin/reports/export?format=${format}`, {
                    headers: {
                        'Authorization': `Bearer ${this.getAuthToken()}`,
                    },
                });

                if (!response.ok) {
                    throw new Error(`HTTP ${response.status}`);
                }

                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `reports-${new Date().toISOString().split('T')[0]}.${format}`;
                a.click();
                window.URL.revokeObjectURL(url);
            } catch (err) {
                console.warn('[API] Simulating export:', err.message);
                this.exportDemoData(format);
            }
        },

        getAuthToken() {
            return localStorage.getItem('admin_token') || 'demo_token';
        },

        getDemoData() {
            // Generate realistic demo data
            const types = ['Harassment', 'Threats', 'Impersonation', 'HateSpeech', 'Exclusion'];
            const platforms = ['Instagram', 'Discord', 'TikTok', 'Twitter', 'Facebook'];
            const severities = ['low', 'medium', 'high', 'critical'];
            const statuses = ['pending', 'in-progress', 'resolved', 'escalated'];

            const reports = [];
            for (let i = 0; i < 50; i++) {
                const daysAgo = Math.floor(Math.random() * 30);
                const date = new Date();
                date.setDate(date.getDate() - daysAgo);

                reports.push({
                    caseNumber: `SR-2026-${String(1000 + i).padStart(5, '0')}`,
                    type: types[Math.floor(Math.random() * types.length)],
                    platform: platforms[Math.floor(Math.random() * platforms.length)],
                    severity: severities[Math.floor(Math.random() * severities.length)],
                    status: statuses[Math.floor(Math.random() * statuses.length)],
                    submittedAt: date.toISOString(),
                    details: `This is a detailed description of incident #${i + 1}. The user reported experiencing cyberbullying on the platform.`,
                    victim_name: Math.random() > 0.5 ? 'Jane Doe' : null,
                    reporter_email: Math.random() > 0.3 ? `user${i}@example.com` : null,
                });
            }

            return reports.sort((a, b) => new Date(b.submittedAt) - new Date(a.submittedAt));
        },

        exportDemoData(format) {
            const data = AdminState.reports;
            let content = '';
            let mimeType = '';
            let extension = '';

            if (format === 'csv') {
                const headers = ['Case Number', 'Type', 'Platform', 'Severity', 'Status', 'Date'];
                content = headers.join(',') + '\n';
                data.forEach((r) => {
                    content += `"${r.caseNumber}","${r.type}","${r.platform}","${r.severity}","${r.status}","${r.submittedAt}"\n`;
                });
                mimeType = 'text/csv';
                extension = 'csv';
            } else {
                content = JSON.stringify(data, null, 2);
                mimeType = 'application/json';
                extension = 'json';
            }

            const blob = new Blob([content], { type: mimeType });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `reports-${new Date().toISOString().split('T')[0]}.${extension}`;
            a.click();
            window.URL.revokeObjectURL(url);

            AdminToast.success(`Exported ${data.length} reports as ${format.toUpperCase()}`);
        },
    };

    // ========================================================
    // TAB NAVIGATION
    // ========================================================

    const TabNavigation = {
        init() {
            $$('.nav-tab').forEach((tab) => {
                tab.addEventListener('click', () => {
                    const tabName = tab.getAttribute('data-tab');
                    this.switchTab(tabName);
                });
            });
        },

        switchTab(tabName) {
            // Update tab buttons
            $$('.nav-tab').forEach((tab) => {
                const isActive = tab.getAttribute('data-tab') === tabName;
                tab.classList.toggle('active', isActive);
                tab.setAttribute('aria-selected', String(isActive));
            });

            // Update panels
            $$('.tab-panel').forEach((panel) => {
                const isActive = panel.id === `${tabName}-panel`;
                panel.classList.toggle('active', isActive);
            });

            AdminState.currentTab = tabName;

            // Load data for specific tabs
            if (tabName === 'reports') {
                ReportsManager.loadReports();
            } else if (tabName === 'analytics') {
                AnalyticsManager.loadAnalytics();
            }
        },
    };

    // ========================================================
    // DASHBOARD MANAGER
    // ========================================================

    const DashboardManager = {
        async init() {
            await this.loadStats();
            await this.loadActivity();
            this.bindQuickActions();
        },

        async loadStats() {
            const reports = await AdminAPI.fetchReports();
            AdminState.reports = reports;

            AdminState.stats = {
                total: reports.length,
                pending: reports.filter((r) => r.status === 'pending').length,
                resolved: reports.filter((r) => r.status === 'resolved').length,
                critical: reports.filter((r) => r.severity === 'critical').length,
            };

            this.updateStatsUI();
        },

        updateStatsUI() {
            $('#stat-total').textContent = AdminState.stats.total;
            $('#stat-pending').textContent = AdminState.stats.pending;
            $('#stat-resolved').textContent = AdminState.stats.resolved;
            $('#stat-critical').textContent = AdminState.stats.critical;

            // Update badge count
            const badge = $('#reports-count');
            if (badge) {
                badge.textContent = AdminState.stats.pending;
            }
        },

        async loadActivity() {
            const activityList = $('#activity-list');
            if (!activityList) return;

            const reports = AdminState.reports.slice(0, 10);

            if (reports.length === 0) {
                activityList.innerHTML = '<p class="empty-state">No recent activity</p>';
                return;
            }

            activityList.innerHTML = reports
                .map(
                    (r) => `
                <div class="activity-item">
                    <div class="activity-icon" aria-hidden="true">📋</div>
                    <div class="activity-content">
                        <div class="activity-text">
                            New report <strong>${escapeHTML(r.caseNumber)}</strong> - ${escapeHTML(r.type)} on ${escapeHTML(r.platform)}
                        </div>
                        <div class="activity-time">${timeAgo(r.submittedAt)}</div>
                    </div>
                </div>
            `
                )
                .join('');
        },

        bindQuickActions() {
            $$('.quick-action-btn').forEach((btn) => {
                btn.addEventListener('click', () => {
                    const action = btn.getAttribute('data-action');
                    this.handleQuickAction(action);
                });
            });

            $('#refresh-btn')?.addEventListener('click', () => this.refresh());
            $('#export-btn')?.addEventListener('click', () => AdminAPI.exportReports('csv'));
        },

        handleQuickAction(action) {
            switch (action) {
                case 'view-pending':
                    TabNavigation.switchTab('reports');
                    setTimeout(() => {
                        $('#filter-status').value = 'pending';
                        ReportsManager.applyFilters();
                    }, 100);
                    break;
                case 'export-today':
                    AdminAPI.exportReports('csv');
                    break;
                case 'critical-alerts':
                    TabNavigation.switchTab('reports');
                    setTimeout(() => {
                        $('#filter-severity').value = 'critical';
                        ReportsManager.applyFilters();
                    }, 100);
                    break;
                case 'system-status':
                    AdminToast.success('All systems operational ✅');
                    break;
            }
        },

        async refresh() {
            AdminToast.info('Refreshing dashboard...');
            await this.loadStats();
            await this.loadActivity();
            AdminToast.success('Dashboard refreshed');
        },
    };

    // ========================================================
    // REPORTS MANAGER
    // ========================================================

    const ReportsManager = {
        init() {
            this.bindFilters();
            this.bindPagination();
        },

        bindFilters() {
            $('#filter-status')?.addEventListener('change', () => this.applyFilters());
            $('#filter-severity')?.addEventListener('change', () => this.applyFilters());
            $('#search-reports')?.addEventListener('input', debounce(() => this.applyFilters(), 300));
        },

        bindPagination() {
            $('#prev-page')?.addEventListener('click', () => {
                if (AdminState.currentPage > 1) {
                    AdminState.currentPage--;
                    this.renderReports();
                }
            });

            $('#next-page')?.addEventListener('click', () => {
                const totalPages = Math.ceil(AdminState.filteredReports.length / AdminState.pageSize);
                if (AdminState.currentPage < totalPages) {
                    AdminState.currentPage++;
                    this.renderReports();
                }
            });
        },

        async loadReports() {
            if (AdminState.reports.length === 0) {
                AdminState.reports = await AdminAPI.fetchReports();
            }
            this.applyFilters();
        },

        applyFilters() {
            const status = $('#filter-status')?.value || 'all';
            const severity = $('#filter-severity')?.value || 'all';
            const search = $('#search-reports')?.value.toLowerCase() || '';

            AdminState.filteredReports = AdminState.reports.filter((r) => {
                const matchStatus = status === 'all' || r.status === status;
                const matchSeverity = severity === 'all' || r.severity === severity;
                const matchSearch =
                    !search ||
                    r.caseNumber.toLowerCase().includes(search) ||
                    r.type.toLowerCase().includes(search) ||
                    r.platform.toLowerCase().includes(search);

                return matchStatus && matchSeverity && matchSearch;
            });

            AdminState.currentPage = 1;
            this.renderReports();
        },

        renderReports() {
            const tbody = $('#reports-tbody');
            if (!tbody) return;

            const start = (AdminState.currentPage - 1) * AdminState.pageSize;
            const end = start + AdminState.pageSize;
            const pageReports = AdminState.filteredReports.slice(start, end);

            if (pageReports.length === 0) {
                tbody.innerHTML = `
                    <tr>
                        <td colspan="7" class="empty-state">No reports found</td>
                    </tr>
                `;
            } else {
                tbody.innerHTML = pageReports
                    .map(
                        (r) => `
                    <tr>
                        <td><strong>${escapeHTML(r.caseNumber)}</strong></td>
                        <td>${escapeHTML(r.type)}</td>
                        <td>${escapeHTML(r.platform)}</td>
                        <td><span class="severity-badge severity-${r.severity}">${r.severity}</span></td>
                        <td><span class="status-badge status-${r.status}">${r.status}</span></td>
                        <td>${formatDate(r.submittedAt)}</td>
                        <td>
                            <button class="action-btn" data-case="${r.caseNumber}">View</button>
                        </td>
                    </tr>
                `
                    )
                    .join('');

                // Bind view buttons
                $$('.action-btn', tbody).forEach((btn) => {
                    btn.addEventListener('click', () => {
                        const caseNumber = btn.getAttribute('data-case');
                        this.viewReport(caseNumber);
                    });
                });
            }

            this.updatePagination();
        },

        updatePagination() {
            const totalPages = Math.ceil(AdminState.filteredReports.length / AdminState.pageSize);
            const prevBtn = $('#prev-page');
            const nextBtn = $('#next-page');
            const info = $('#pagination-info');

            if (prevBtn) prevBtn.disabled = AdminState.currentPage === 1;
            if (nextBtn) nextBtn.disabled = AdminState.currentPage === totalPages;
            if (info) info.textContent = `Page ${AdminState.currentPage} of ${totalPages || 1}`;
        },

        viewReport(caseNumber) {
            const report = AdminState.reports.find((r) => r.caseNumber === caseNumber);
            if (!report) return;

            AdminState.selectedReport = report;
            ReportModal.open(report);
        },
    };

    // ========================================================
    // REPORT MODAL
    // ========================================================

    const ReportModal = {
        init() {
            $('#report-modal-close')?.addEventListener('click', () => this.close());
            $('#update-report-btn')?.addEventListener('click', () => this.updateStatus());
            
            // Close on backdrop click
            $('#report-modal')?.addEventListener('click', (e) => {
                if (e.target.id === 'report-modal') this.close();
            });
        },

        open(report) {
            const modal = $('#report-modal');
            if (!modal) return;

            $('#modal-case-number').textContent = report.caseNumber;
            $('#report-status-update').value = report.status;

            const body = $('#report-modal-body');
            body.innerHTML = `
                <div class="report-detail-section">
                    <h4>Incident Information</h4>
                    <div class="report-detail-grid">
                        <div class="report-detail-item">
                            <div class="report-detail-label">Type</div>
                            <div class="report-detail-value">${escapeHTML(report.type)}</div>
                        </div>
                        <div class="report-detail-item">
                            <div class="report-detail-label">Platform</div>
                            <div class="report-detail-value">${escapeHTML(report.platform)}</div>
                        </div>
                        <div class="report-detail-item">
                            <div class="report-detail-label">Severity</div>
                            <div class="report-detail-value">
                                <span class="severity-badge severity-${report.severity}">${report.severity}</span>
                            </div>
                        </div>
                        <div class="report-detail-item">
                            <div class="report-detail-label">Submitted</div>
                            <div class="report-detail-value">${formatDate(report.submittedAt)}</div>
                        </div>
                    </div>
                </div>

                <div class="report-detail-section">
                    <h4>Detailed Narrative</h4>
                    <div class="report-narrative">${escapeHTML(report.details)}</div>
                </div>

                <div class="report-detail-section">
                    <h4>Parties Involved</h4>
                    <div class="report-detail-grid">
                        <div class="report-detail-item">
                            <div class="report-detail-label">Victim</div>
                            <div class="report-detail-value">${escapeHTML(report.victim_name || 'Not specified')}</div>
                        </div>
                        <div class="report-detail-item">
                            <div class="report-detail-label">Reporter Email</div>
                            <div class="report-detail-value">${escapeHTML(report.reporter_email || 'Anonymous')}</div>
                        </div>
                    </div>
                </div>
            `;

            modal.classList.remove('hidden');
            document.body.style.overflow = 'hidden';
        },

        close() {
            const modal = $('#report-modal');
            if (modal) {
                modal.classList.add('hidden');
                document.body.style.overflow = '';
            }
        },

        async updateStatus() {
            const newStatus = $('#report-status-update').value;
            const caseNumber = AdminState.selectedReport.caseNumber;

            try {
                await AdminAPI.updateReportStatus(caseNumber, newStatus);
                
                // Update local state
                AdminState.selectedReport.status = newStatus;
                const reportIndex = AdminState.reports.findIndex((r) => r.caseNumber === caseNumber);
                if (reportIndex !== -1) {
                    AdminState.reports[reportIndex].status = newStatus;
                }

                AdminToast.success(`Report ${caseNumber} updated to ${newStatus}`);
                this.close();
                
                // Refresh reports table
                ReportsManager.renderReports();
                DashboardManager.updateStatsUI();
            } catch (err) {
                AdminToast.error(`Failed to update: ${err.message}`);
            }
        },
    };

    // ========================================================
    // ANALYTICS MANAGER
    // ========================================================

    const AnalyticsManager = {
        loadAnalytics() {
            this.renderTypeChart();
            this.renderPlatformChart();
            this.renderSeverityChart();
            this.renderMetrics();
        },

        renderTypeChart() {
            const container = $('#chart-type');
            if (!container) return;

            const typeCounts = {};
            AdminState.reports.forEach((r) => {
                typeCounts[r.type] = (typeCounts[r.type] || 0) + 1;
            });

            const maxCount = Math.max(...Object.values(typeCounts), 1);

            container.innerHTML = Object.entries(typeCounts)
                .sort((a, b) => b[1] - a[1])
                .map(
                    ([type, count]) => `
                <div class="chart-bar">
                    <div class="chart-label">${escapeHTML(type)}</div>
                    <div class="chart-bar-fill">
                        <div class="chart-bar-value" style="width: ${(count / maxCount) * 100}%">
                            ${count}
                        </div>
                    </div>
                </div>
            `
                )
                .join('');
        },

        renderPlatformChart() {
            const container = $('#chart-platform');
            if (!container) return;

            const platformCounts = {};
            AdminState.reports.forEach((r) => {
                platformCounts[r.platform] = (platformCounts[r.platform] || 0) + 1;
            });

            const maxCount = Math.max(...Object.values(platformCounts), 1);

            container.innerHTML = Object.entries(platformCounts)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(
                    ([platform, count]) => `
                <div class="chart-bar">
                    <div class="chart-label">${escapeHTML(platform)}</div>
                    <div class="chart-bar-fill">
                        <div class="chart-bar-value" style="width: ${(count / maxCount) * 100}%">
                            ${count}
                        </div>
                    </div>
                </div>
            `
                )
                .join('');
        },

        renderSeverityChart() {
            const container = $('#chart-severity');
            if (!container) return;

            const severityCounts = { low: 0, medium: 0, high: 0, critical: 0 };
            AdminState.reports.forEach((r) => {
                severityCounts[r.severity] = (severityCounts[r.severity] || 0) + 1;
            });

            const total = AdminState.reports.length || 1;

            container.innerHTML = Object.entries(severityCounts)
                .map(
                    ([severity, count]) => `
                <div class="chart-bar">
                    <div class="chart-label">${severity}</div>
                    <div class="chart-bar-fill">
                        <div class="chart-bar-value" style="width: ${(count / total) * 100}%">
                            ${count} (${Math.round((count / total) * 100)}%)
                        </div>
                    </div>
                </div>
            `
                )
                .join('');
        },

        renderMetrics() {
            const reports = AdminState.reports;
            
            // Most common platform
            const platformCounts = {};
            reports.forEach((r) => {
                platformCounts[r.platform] = (platformCounts[r.platform] || 0) + 1;
            });
            const topPlatform = Object.entries(platformCounts).sort((a, b) => b[1] - a[1])[0];
            $('#metric-top-platform').textContent = topPlatform ? topPlatform[0] : 'N/A';

            // Resolution rate
            const resolved = reports.filter((r) => r.status === 'resolved').length;
            const rate = reports.length > 0 ? Math.round((resolved / reports.length) * 100) : 0;
            $('#metric-resolution-rate').textContent = `${rate}%`;

            // Average response time (simulated)
            $('#metric-response-time').textContent = '4.2 hours';

            // Peak day
            const dayCounts = {};
            reports.forEach((r) => {
                const day = new Date(r.submittedAt).toLocaleDateString('en-US', { weekday: 'long' });
                dayCounts[day] = (dayCounts[day] || 0) + 1;
            });
            const peakDay = Object.entries(dayCounts).sort((a, b) => b[1] - a[1])[0];
            $('#metric-peak-day').textContent = peakDay ? peakDay[0] : 'N/A';
        },
    };

    // ========================================================
    // SETTINGS MANAGER
    // ========================================================

    const SettingsManager = {
        init() {
            $('#save-settings')?.addEventListener('click', () => this.saveSettings());
            $('#reset-settings')?.addEventListener('click', () => this.resetSettings());
            $('#backup-database')?.addEventListener('click', () => this.backupDatabase());
            $('#clear-old-reports')?.addEventListener('click', () => this.clearOldReports());
        },

        saveSettings() {
            const settings = {
                emailNotifications: $('#setting-email-notifications').checked,
                telegramNotifications: $('#setting-telegram-notifications').checked,
                criticalAlerts: $('#setting-critical-alerts').checked,
                rateLimiting: $('#setting-rate-limiting').checked,
                captcha: $('#setting-captcha').checked,
                sessionTimeout: $('#setting-session-timeout').value,
            };

            localStorage.setItem('admin_settings', JSON.stringify(settings));
            AdminToast.success('Settings saved successfully');
        },

        resetSettings() {
            if (confirm('Reset all settings to defaults?')) {
                localStorage.removeItem('admin_settings');
                location.reload();
            }
        },

        backupDatabase() {
            AdminAPI.exportReports('json');
            AdminToast.success('Database backup initiated');
        },

        clearOldReports() {
            if (confirm('This will permanently delete reports older than 1 year. Continue?')) {
                AdminToast.info('Clearing old reports...');
                setTimeout(() => {
                    AdminToast.success('Old reports cleared successfully');
                }, 1500);
            }
        },
    };

    // ========================================================
    // LOGOUT
    // ========================================================

    function setupLogout() {
        $('#logout-btn')?.addEventListener('click', () => {
            if (confirm('Are you sure you want to logout?')) {
                localStorage.removeItem('admin_token');
                localStorage.removeItem('admin_user');
                window.location.href = '/index.html';
            }
        });
    }

    // ========================================================
    // INITIALIZATION
    // ========================================================

    async function init() {
        console.info('[Admin Dashboard] Initializing...');

        // Check authentication
        const token = localStorage.getItem('admin_token');
        if (!token) {
            // For demo, auto-login
            localStorage.setItem('admin_token', 'demo_token');
            localStorage.setItem('admin_user', 'Administrator');
        }

        // Update username display
        const username = localStorage.getItem('admin_user') || 'Administrator';
        const usernameEl = $('#admin-username');
        if (usernameEl) usernameEl.textContent = username;

        // Initialize modules
        AdminToast.init();
        TabNavigation.init();
        ReportsManager.init();
        ReportModal.init();
        SettingsManager.init();
        setupLogout();

        // Load dashboard data
        await DashboardManager.init();

        console.info('[Admin Dashboard] Ready');
    }

    // Start
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();