/**
 * ============================================================
 * SAFEREPORT BACKEND SERVER
 * Express.js API with SQLite Database
 * ============================================================
 * 
 * Run: node server.js
 * Access: http://localhost:3000
 */

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const sqlite3 = require('sqlite3').verbose();
const { promisify } = require('util');
const path = require('path');
const crypto = require('crypto');

// Initialize Express app
const app = express();
const PORT = process.env.PORT || 3000;

// ============================================================
// MIDDLEWARE
// ============================================================

// Security headers
app.use(helmet({
    contentSecurityPolicy: false, // Disable for demo
}));

// CORS
app.use(cors({
    origin: ['http://localhost:3000', 'http://127.0.0.1:3000'],
    credentials: true,
}));

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // limit each IP to 100 requests per windowMs
    message: 'Too many requests from this IP, please try again later.',
});

app.use('/api/', limiter);

// Stricter rate limit for report submissions
const reportLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour
    max: 5, // limit each IP to 5 report submissions per hour
    message: 'Too many reports submitted from this IP. Please try again later.',
});

// Static files
app.use(express.static(path.join(__dirname)));

// ============================================================
// DATABASE SETUP
// ============================================================

const db = new sqlite3.Database('./safereport.db', (err) => {
    if (err) {
        console.error('[DB] Error opening database:', err.message);
    } else {
        console.info('[DB] Connected to SQLite database');
        initializeDatabase();
    }
});

// Promisify database methods
const dbRun = promisify(db.run.bind(db));
const dbGet = promisify(db.get.bind(db));
const dbAll = promisify(db.all.bind(db));

async function initializeDatabase() {
    try {
        // Create reports table
        await dbRun(`
            CREATE TABLE IF NOT EXISTS reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                case_number TEXT UNIQUE NOT NULL,
                type TEXT NOT NULL,
                platform TEXT NOT NULL,
                severity TEXT DEFAULT 'medium',
                status TEXT DEFAULT 'pending',
                details TEXT NOT NULL,
                evidence_description TEXT,
                urls TEXT,
                attachment_count INTEGER DEFAULT 0,
                has_witnesses INTEGER DEFAULT 0,
                victim_name TEXT,
                victim_age TEXT,
                reporter_email TEXT,
                reporter_phone TEXT,
                contact_preferences TEXT,
                anonymous INTEGER DEFAULT 0,
                ip_address TEXT,
                user_agent TEXT,
                submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                admin_notes TEXT
            )
        `);

        // Create admin_users table
        await dbRun(`
            CREATE TABLE IF NOT EXISTS admin_users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                password_hash TEXT NOT NULL,
                email TEXT,
                role TEXT DEFAULT 'admin',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
                last_login DATETIME
            )
        `);

        // Create settings table
        await dbRun(`
            CREATE TABLE IF NOT EXISTS settings (
                key TEXT PRIMARY KEY,
                value TEXT,
                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Insert default admin user if not exists
        const existingAdmin = await dbGet('SELECT id FROM admin_users WHERE username = ?', ['admin']);
        if (!existingAdmin) {
            const passwordHash = await hashPassword('Matcha2026!');
            await dbRun(
                'INSERT INTO admin_users (username, password_hash, email, role) VALUES (?, ?, ?, ?)',
                ['admin', passwordHash, 'admin@safereport.local', 'superadmin']
            );
            console.info('[DB] Default admin user created (username: admin, password: Matcha2026!)');
        }

        // Insert default settings
        const defaultSettings = {
            email_notifications: 'true',
            telegram_notifications: 'true',
            critical_alerts: 'true',
            rate_limiting: 'true',
            captcha_enabled: 'true',
            session_timeout: '30',
        };

        for (const [key, value] of Object.entries(defaultSettings)) {
            await dbRun(
                'INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)',
                [key, value]
            );
        }

        console.info('[DB] Database initialized successfully');
    } catch (err) {
        console.error('[DB] Error initializing database:', err);
    }
}

// ============================================================
// UTILITY FUNCTIONS
// ============================================================

function generateCaseNumber() {
    const year = new Date().getFullYear();
    const random = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `SR-${year}-${random}`;
}

async function hashPassword(password) {
    return new Promise((resolve, reject) => {
        crypto.scrypt(password, 'salt', 64, (err, derivedKey) => {
            if (err) reject(err);
            resolve(derivedKey.toString('hex'));
        });
    });
}

async function verifyPassword(password, hash) {
    return new Promise((resolve, reject) => {
        crypto.scrypt(password, 'salt', 64, (err, derivedKey) => {
            if (err) reject(err);
            resolve(derivedKey.toString('hex') === hash);
        });
    });
}

function getClientIP(req) {
    return req.headers['x-forwarded-for'] || req.socket.remoteAddress;
}

// ============================================================
// API ROUTES
// ============================================================

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        version: '2.1.0',
    });
});

// Submit new report
app.post('/api/report', reportLimiter, async (req, res) => {
    try {
        const {
            type,
            platform,
            severity,
            details,
            evidence_description,
            urls,
            attachment_count,
            has_witnesses,
            victim_name,
            victim_age,
            reporter_email,
            reporter_phone,
            contact_preferences,
            anonymous,
        } = req.body;

        // Validation
        if (!type || !platform || !details) {
            return res.status(400).json({
                success: false,
                message: 'Missing required fields: type, platform, details',
            });
        }

        if (details.length < 10) {
            return res.status(400).json({
                success: false,
                message: 'Details must be at least 10 characters',
            });
        }

        const caseNumber = generateCaseNumber();
        const ipAddress = getClientIP(req);
        const userAgent = req.headers['user-agent'];

        // Insert into database
        await dbRun(
            `INSERT INTO reports (
                case_number, type, platform, severity, details, 
                evidence_description, urls, attachment_count, has_witnesses,
                victim_name, victim_age, reporter_email, reporter_phone,
                contact_preferences, anonymous, ip_address, user_agent
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                caseNumber,
                type,
                platform,
                severity || 'medium',
                details,
                evidence_description || null,
                urls || null,
                attachment_count || 0,
                has_witnesses ? 1 : 0,
                victim_name || null,
                victim_age || null,
                reporter_email || null,
                reporter_phone || null,
                JSON.stringify(contact_preferences || []),
                anonymous ? 1 : 0,
                ipAddress,
                userAgent,
            ]
        );

        console.info(`[API] New report submitted: ${caseNumber}`);

        // Send notifications (Telegram, email, etc.)
        await sendNotifications({
            caseNumber,
            type,
            platform,
            severity,
            details,
        });

        res.json({
            success: true,
            caseNumber,
            message: 'Report submitted successfully',
        });
    } catch (err) {
        console.error('[API] Error submitting report:', err);
        res.status(500).json({
            success: false,
            message: 'Internal server error',
        });
    }
});

// Admin authentication
app.post('/api/admin/auth', async (req, res) => {
    try {
        const { username, password } = req.body;

        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Username and password required',
            });
        }

        const user = await dbGet('SELECT * FROM admin_users WHERE username = ?', [username]);

        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials',
            });
        }

        const isValid = await verifyPassword(password, user.password_hash);

        if (!isValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials',
            });
        }

        // Update last login
        await dbRun('UPDATE admin_users SET last_login = CURRENT_TIMESTAMP WHERE id = ?', [user.id]);

        // Generate session token (simplified - use JWT in production)
        const token = crypto.randomBytes(32).toString('hex');

        console.info(`[API] Admin login successful: ${username}`);

        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                username: user.username,
                role: user.role,
            },
            redirectUrl: '/admin.html',
        });
    } catch (err) {
        console.error('[API] Auth error:', err);
        res.status(500).json({
            success: false,
            message: 'Authentication failed',
        });
    }
});

// Get all reports (admin only)
app.get('/api/admin/reports', async (req, res) => {
    try {
        // In production, verify admin token here
        const reports = await dbAll('SELECT * FROM reports ORDER BY submitted_at DESC');

        // Parse JSON fields
        const parsedReports = reports.map((r) => ({
            ...r,
            contact_preferences: JSON.parse(r.contact_preferences || '[]'),
            has_witnesses: Boolean(r.has_witnesses),
            anonymous: Boolean(r.anonymous),
        }));

        res.json(parsedReports);
    } catch (err) {
        console.error('[API] Error fetching reports:', err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch reports',
        });
    }
});

// Update report status
app.patch('/api/admin/reports/:caseNumber/status', async (req, res) => {
    try {
        const { caseNumber } = req.params;
        const { status } = req.body;

        const validStatuses = ['pending', 'in-progress', 'resolved', 'escalated'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid status',
            });
        }

        await dbRun(
            'UPDATE reports SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE case_number = ?',
            [status, caseNumber]
        );

        console.info(`[API] Report ${caseNumber} status updated to ${status}`);

        res.json({
            success: true,
            message: 'Status updated successfully',
        });
    } catch (err) {
        console.error('[API] Error updating status:', err);
        res.status(500).json({
            success: false,
            message: 'Failed to update status',
        });
    }
});

// Export reports
app.get('/api/admin/reports/export', async (req, res) => {
    try {
        const format = req.query.format || 'csv';
        const reports = await dbAll('SELECT * FROM reports ORDER BY submitted_at DESC');

        if (format === 'csv') {
            const headers = [
                'Case Number',
                'Type',
                'Platform',
                'Severity',
                'Status',
                'Details',
                'Victim',
                'Reporter Email',
                'Submitted',
            ];

            let csv = headers.join(',') + '\n';
            reports.forEach((r) => {
                csv += `"${r.case_number}","${r.type}","${r.platform}","${r.severity}","${r.status}","${r.details.replace(/"/g, '""')}","${r.victim_name || ''}","${r.reporter_email || ''}","${r.submitted_at}"\n`;
            });

            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename=reports-${Date.now()}.csv`);
            res.send(csv);
        } else {
            res.json(reports);
        }
    } catch (err) {
        console.error('[API] Export error:', err);
        res.status(500).json({
            success: false,
            message: 'Export failed',
        });
    }
});

// Get settings
app.get('/api/admin/settings', async (req, res) => {
    try {
        const settings = await dbAll('SELECT * FROM settings');
        const settingsObj = {};
        settings.forEach((s) => {
            settingsObj[s.key] = s.value;
        });
        res.json(settingsObj);
    } catch (err) {
        console.error('[API] Settings error:', err);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch settings',
        });
    }
});

// Update settings
app.post('/api/admin/settings', async (req, res) => {
    try {
        const settings = req.body;

        for (const [key, value] of Object.entries(settings)) {
            await dbRun(
                'INSERT OR REPLACE INTO settings (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)',
                [key, String(value)]
            );
        }

        console.info('[API] Settings updated');

        res.json({
            success: true,
            message: 'Settings updated successfully',
        });
    } catch (err) {
        console.error('[API] Settings update error:', err);
        res.status(500).json({
            success: false,
            message: 'Failed to update settings',
        });
    }
});

// ============================================================
// NOTIFICATION SYSTEM
// ============================================================

async function sendNotifications(reportData) {
    // Telegram notification
    if (process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID) {
        try {
            const message = formatTelegramMessage(reportData);
            await fetch(
                `https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        chat_id: process.env.TELEGRAM_CHAT_ID,
                        text: message,
                        parse_mode: 'HTML',
                    }),
                }
            );
            console.info('[Notify] Telegram notification sent');
        } catch (err) {
            console.error('[Notify] Telegram error:', err.message);
        }
    }

    // Email notification (placeholder)
    console.info('[Notify] Email notification would be sent here');
}

function formatTelegramMessage(data) {
    return `
🚨 <b>NEW CYBERBULLYING REPORT</b>

<b>Case:</b> <code>${data.caseNumber}</code>
<b>Type:</b> ${data.type}
<b>Platform:</b> ${data.platform}
<b>Severity:</b> ${data.severity}

<b>Details:</b>
<blockquote>${data.details.substring(0, 500)}${data.details.length > 500 ? '...' : ''}</blockquote>

<i>Log in to admin dashboard for full details.</i>
    `.trim();
}

// ============================================================
// ERROR HANDLING
// ============================================================

app.use((err, req, res, next) => {
    console.error('[Error]', err);
    res.status(500).json({
        success: false,
        message: 'Internal server error',
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Endpoint not found',
    });
});

// ============================================================
// START SERVER
// ============================================================

app.listen(PORT, () => {
    console.info(`
╔═══════════════════════════════════════════════════════════╗
║                                                           ║
║   SafeReport Enterprise Server v2.1.0                    ║
║                                                           ║
║   Server running at: http://localhost:${PORT}               ║
║   Admin dashboard:   http://localhost:${PORT}/admin.html     ║
║                                                           ║
║   Default Admin Credentials:                             ║
║   Username: admin                                        ║
║   Password: Matcha2026!                                  ║
║                                                           ║
╚═══════════════════════════════════════════════════════════╝
    `);
});

// Graceful shutdown
process.on('SIGTERM', () => {
    console.info('[Server] SIGTERM received, shutting down gracefully');
    db.close((err) => {
        if (err) console.error('[DB] Error closing database:', err);
        process.exit(0);
    });
});

process.on('SIGINT', () => {
    console.info('[Server] SIGINT received, shutting down gracefully');
    db.close((err) => {
        if (err) console.error('[DB] Error closing database:', err);
        process.exit(0);
    });
});