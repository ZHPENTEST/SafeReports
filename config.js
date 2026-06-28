/**
 * ============================================================
 * SAFEREPORT CONFIGURATION
 * Enterprise Cyberbullying Reporting System
 * Version: 2.1.0
 * ============================================================
 * 
 * Replace placeholder values below with your actual credentials.
 * 
 * ⚠️  SECURITY NOTICE:
 * - Telegram bot tokens exposed client-side are acceptable for
 *   low-risk notification bots in controlled environments.
 * - For production enterprise deployments, route these through
 *   a backend proxy to protect sensitive credentials.
 * ============================================================
 */

const APP_CONFIG = {
    // ──────────────────────────────────────────────
    // API ENDPOINTS
    // ──────────────────────────────────────────────
    API: {
        REPORT: '/api/report',
        ADMIN_AUTH: '/api/admin/auth',
        ADMIN_DASHBOARD: '/admin/dashboard',
        TIMEOUT_MS: 15000,
    },

    // ──────────────────────────────────────────────
    // WHATSAPP INTEGRATION
    // ──────────────────────────────────────────────
    // International format: country code + number
    // NO plus sign, NO spaces, NO dashes
    // Examples:
    //   USA +1 (555) 123-4567 → "15551234567"
    //   UK  +44 7700 900000   → "447700900000"
    //   ID  +62 812 3456 7890 → "6281234567890"
    WHATSAPP: {
        PHONE_NUMBER: '601163903915', // 👈 REPLACE
        DEFAULT_MESSAGE: 'Hello, I need assistance with a cyberbullying report.',
        URL_TEMPLATE: 'https://wa.me/{phone}?text={message}',
    },

    // ──────────────────────────────────────────────
    // TELEGRAM BOT NOTIFICATIONS
    // ──────────────────────────────────────────────
    // Setup instructions:
    // 1. Message @BotFather on Telegram → /newbot → get token
    // 2. Start a chat with your bot → /start
    // 3. Visit: https://api.telegram.org/bot<TOKEN>/getUpdates
    // 4. Copy the "chat":{"id": NUMBER} value
    TELEGRAM: {
        ENABLED: true,
        BOT_TOKEN: '8417081822:AAEfsl5uLiCWTTnaEaVHvzJn-N9x50e1unic', // 👈 REPLACE
        CHAT_ID: '5327559769',     // 👈 REPLACE
        API_BASE: 'https://api.telegram.org/bot',
        PARSE_MODE: 'HTML', // HTML or Markdown
        DISABLE_NOTIFICATIONS: false,
        DISABLE_WEB_PREVIEW: true,
    },

    // ──────────────────────────────────────────────
    // FEATURE FLAGS
    // ──────────────────────────────────────────────
    FEATURES: {
        AUTO_SAVE: true,
        COOKIE_CONSENT: true,
        DARK_MODE: true,
        ACCESSIBILITY_TOOLBAR: true,
        STATS_ANIMATION: true,
        PRINT_CONFIRMATION: true,
    },

    // ──────────────────────────────────────────────
    // LOCAL STORAGE KEYS
    // ──────────────────────────────────────────────
    STORAGE: {
        DRAFT: 'safereport_draft_v2',
        THEME: 'safereport_theme',
        FONT_SIZE: 'safereport_font_size',
        HIGH_CONTRAST: 'safereport_high_contrast',
        COOKIE_CONSENT: 'safereport_cookie_consent',
        ADMIN_REMEMBER: 'safereport_admin_remember',
    },

    // ──────────────────────────────────────────────
    // VALIDATION RULES
    // ──────────────────────────────────────────────
    VALIDATION: {
        MIN_DETAILS_LENGTH: 10,
        MAX_DETAILS_LENGTH: 5000,
        MAX_EVIDENCE_LENGTH: 2000,
        MAX_FILE_SIZE_MB: 10,
        MAX_FILES: 5,
        ALLOWED_FILE_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
    },

    // ──────────────────────────────────────────────
    // UI CONSTANTS
    // ──────────────────────────────────────────────
    UI: {
        AUTO_SAVE_DEBOUNCE_MS: 1500,
        TOAST_DURATION_MS: 5000,
        STATS_ANIMATION_DURATION_MS: 2000,
        REDIRECT_DELAY_MS: 1500,
    },
};

// Deep freeze to prevent runtime mutation
function deepFreeze(obj) {
    Object.keys(obj).forEach(prop => {
        if (obj[prop] !== null && typeof obj[prop] === 'object' && !Object.isFrozen(obj[prop])) {
            deepFreeze(obj[prop]);
        }
    });
    return Object.freeze(obj);
}

deepFreeze(APP_CONFIG);

// Export to global scope
window.APP_CONFIG = APP_CONFIG;