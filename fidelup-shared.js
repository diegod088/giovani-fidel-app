/**
 * ============================================================
 * FIDELUP SHARED UTILITIES
 * Exposes: window.FidelUp
 * Used by: cliente-di-fiducia.html, offerta-di-benvenuto.html
 * ============================================================
 */

(function () {
    'use strict';

    // ── Mascot state ──
    let _mascotQuotes = [];

    // ── Helpers ──
    function hexToRgb(hex) {
        hex = hex.replace('#', '');
        if (hex.length === 3) hex = hex.split('').map(c => c+c).join('');
        const n = parseInt(hex, 16);
        return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }

    function luminance(r, g, b) {
        const a = [r, g, b].map(v => {
            v /= 255;
            return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
    }

    // Returns '#ffffff' or '#1a1a1a' depending on which is more readable over bg
    function safeTextOn(bgHex) {
        try {
            const { r, g, b } = hexToRgb(bgHex);
            const lum = luminance(r, g, b);
            return lum > 0.35 ? '#1a1a1a' : '#ffffff';
        } catch (e) { return '#1a1a1a'; }
    }

    // Blend a color toward white (amount 0-1)
    function lighten(hex, amount) {
        try {
            let { r, g, b } = hexToRgb(hex);
            r = Math.min(255, Math.round(r + (255 - r) * amount));
            g = Math.min(255, Math.round(g + (255 - g) * amount));
            b = Math.min(255, Math.round(b + (255 - b) * amount));
            return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
        } catch(e) { return hex; }
    }

    // ── Theme Engine ──
    function applyTheme(config) {
        if (!config || !config.business) return;
        
        const colors = config.business.colors || {};
        const primary    = colors.primary    || '#2E7D32';
        const secondary  = colors.secondary  || '#1b5e20';
        const bgColor    = colors.background || '#FDFBF9';
        const textColor  = colors.text       || '#1E1A17';

        // Auto-compute safe colors for text ON primary/secondary backgrounds
        const textOnPrimary   = safeTextOn(primary);
        const textOnSecondary = safeTextOn(secondary);
        const textOnBg        = safeTextOn(bgColor);

        // Light tint of primary for hover/glow effects
        const primaryLight = lighten(primary, 0.4);

        const root = document.documentElement;

        // ── Core palette ──
        root.style.setProperty('--accent-primary',    primary);
        root.style.setProperty('--accent-secondary',  secondary);
        root.style.setProperty('--gold',              primary);
        root.style.setProperty('--bg-main',           bgColor);
        root.style.setProperty('--text-dark',         textColor);

        // ── Contrast-safe helpers ──
        root.style.setProperty('--text-on-primary',   textOnPrimary);
        root.style.setProperty('--text-on-secondary', textOnSecondary);
        root.style.setProperty('--text-on-bg',        textOnBg);
        root.style.setProperty('--primary-light',     primaryLight);

        // rgb versions for rgba() usage
        try {
            const pRgb = hexToRgb(primary);
            root.style.setProperty('--accent-rgb',    `${pRgb.r}, ${pRgb.g}, ${pRgb.b}`);
            root.style.setProperty('--gold-rgb',      `${pRgb.r}, ${pRgb.g}, ${pRgb.b}`);
        } catch(e) {}

        // ── Override offerta / club page hard-coded colors ──
        root.style.setProperty('--offer-box-bg',       primary);
        root.style.setProperty('--offer-box-border',   secondary);
        root.style.setProperty('--offer-box-text',     textOnPrimary);
        root.style.setProperty('--offer-step-bg',      secondary);
        root.style.setProperty('--offer-step-text',    textOnSecondary);
        root.style.setProperty('--offer-ribbon-color', textOnPrimary === '#ffffff' ? '#FFD700' : secondary);
        root.style.setProperty('--offer-btn-bg',       secondary);
        root.style.setProperty('--offer-btn-text',     textOnSecondary);
        root.style.setProperty('--offer-banner-bg',    `linear-gradient(135deg, ${primary}, ${secondary})`);
        root.style.setProperty('--offer-sello-bg',     primary);
        root.style.setProperty('--offer-sello-text',   textOnPrimary);

        // Theme attribute for CSS selectors
        const themeName = config.business.theme || 'boutique';
        const validThemes = ['boutique', 'barbershop', 'restaurant'];
        const theme = validThemes.includes(themeName) ? themeName : 'boutique';
        document.documentElement.setAttribute('data-theme', theme === 'boutique' ? '' : theme);
    }

    // ── Header Population ──
    function populateHeader(config) {
        const logo    = document.getElementById('dyn-logo-initial');
        const name    = document.getElementById('dyn-brand-name');
        const sub     = document.getElementById('dyn-brand-subtitle');

        if (logo) logo.innerText = config.businessLogo || 'F';
        if (name) name.innerText = config.businessName || 'FidelUp';
        if (sub)  sub.innerText  = config.businessSubtitle || 'FIDELUP';
    }

    // ── Mascot ──
    function setupMascot(quotes) {
        _mascotQuotes = quotes || [];
        const mascotImg = document.getElementById('mascot-img');
        const bubble    = document.querySelector('.mascot-bubble');

        // Show bubble after 2s
        setTimeout(() => bubble && bubble.classList.add('show'), 2000);

        // Click mascot → random quote
        if (mascotImg) {
            mascotImg.addEventListener('click', () => {
                if (_mascotQuotes.length) {
                    const q = _mascotQuotes[Math.floor(Math.random() * _mascotQuotes.length)];
                    updateMascotText(q);
                }
                mascotImg.style.transform = 'scale(1.12) translateY(-14px) rotate(5deg)';
                setTimeout(() => { mascotImg.style.transform = ''; }, 320);
            });
        }
    }

    function updateMascotText(text) {
        const textEl = document.getElementById('mascot-text');
        const bubble  = document.querySelector('.mascot-bubble');
        if (!bubble || !textEl) return;
        bubble.classList.remove('show');
        setTimeout(() => {
            textEl.innerText = text;
            bubble.classList.add('show');
        }, 380);
    }

    function updateMascotImage(imageName) {
        const img = document.getElementById('mascot-img');
        if (!img) return;
        img.style.transition = 'transform 0.22s ease-in';
        img.style.transform  = 'perspective(400px) rotateY(90deg) scale(0.9)';
        setTimeout(() => {
            img.src = imageName;
            img.style.transition = 'none';
            img.style.transform  = 'perspective(400px) rotateY(-90deg) scale(0.9)';
            requestAnimationFrame(() => requestAnimationFrame(() => {
                img.style.transition = 'transform 0.38s cubic-bezier(0.175,0.885,0.32,1.275)';
                img.style.transform  = 'perspective(400px) rotateY(0deg) scale(1)';
            }));
        }, 230);
    }

    // ── Code Generator ──
    function generateCode(prefix) {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = '';
        for (let i = 0; i < 6; i++) code += chars[Math.floor(Math.random() * chars.length)];
        return (prefix ? prefix.toUpperCase() + '-' : '') + code;
    }

    // ── Webhook helper (Resiliente con Reintentos) ──
    async function sendWebhook(url, payload, maxRetries = 3) {
        if (!url || url.includes('INCOLLA_QUI') || url.includes('YOUR_HOOK')) {
            console.log('[FidelUp] ⚠️  Webhook non configurato. Payload:', payload);
            return;
        }
        
        let attempt = 0;
        while (attempt < maxRetries) {
            try {
                await fetch(url, {
                    method: 'POST',
                    mode: 'no-cors',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload)
                });
                break; // Success
            } catch (err) {
                attempt++;
                console.warn(`[FidelUp] Webhook error (Attempt ${attempt}):`, err);
                if (attempt === maxRetries) {
                    console.error('[FidelUp] Max retries reached for webhook.');
                } else {
                    await new Promise(r => setTimeout(r, 1500 * attempt)); // Backoff
                }
            }
        }
    }

    // ── Public API ──
    window.FidelUp = {
        applyTheme,
        populateHeader,
        setupMascot,
        updateMascotText,
        updateMascotImage,
        generateCode,
        sendWebhook
    };
})();
