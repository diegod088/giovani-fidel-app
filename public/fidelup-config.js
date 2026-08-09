/**
 * ============================================================
 * FIDELUP — CONFIGURACIÓN MULTI-NEGOCIO (Multi-Tenant)
 * ============================================================
 * INSTRUCCIONES PARA AGREGAR UN NUEVO NEGOCIO:
 *  1. Copia un bloque existente dentro de BUSINESSES
 *  2. Asigna un 'id' único (todo minúsculas, sin espacios)
 *  3. Configura todos los campos del negocio
 *  4. El negocio recibirá su URL: ?negocio=TU_ID
 * ============================================================
 */

window.FIDELUP_BUSINESSES = {

    // ──────────────────────────────────────────────────
    // NEGOCIO 1: BARBERÍA GIOVANI
    // URL del cliente: index.html?negocio=giovani
    // Dashboard:       dashboard.html?negocio=giovani
    // ──────────────────────────────────────────────────
    giovani: {
        // — Identidad del negocio —
        id: 'giovani',
        name: 'Barberia Giovani',
        subtitle: 'PROGRAM FEDELTÀ',
        logo: 'G',
        category: 'barbershop', // 'barbershop' | 'restaurant' | 'boutique' | 'beauty'
        
        // — Acceso al Dashboard —
        dashboardKey: 'FIDELUP2024',

        // — Colores del negocio (personaliza cada cliente) —
        colors: {
            primary: '#D4AF37',    // Dorado
            secondary: '#b8891a',
            background: '#FDFBF9',
            text: '#1E1A17'
        },

        // — Webhook (Google Apps Script de ESTE negocio) —
        webhooks: {
            // ⚠️ REEMPLAZAR con la URL real del webhook de Google Apps Script.
            // Esta URL NO debe commitearse en el repo — ver README_MULTI_NEGOCIO.md.
            googleSheets: 'INCOLLA_QUI_URL_GOOGLE_APPS_SCRIPT_GIOVANI'
        },

        // — Ruleta: premios específicos para barbería —
        ruleta: {
            prizes: [
                { text: '10% Sconto' },
                { text: 'Taglio Gratis',  isPremium: true },
                { text: '10% Sconto' },
                { text: 'Barba Gratis',   isPremium: true },
                { text: '10% Sconto' },
                { text: 'Taglio Gratis',  isPremium: true },
                { text: '10% Sconto' },
                { text: 'Barba Gratis',   isPremium: true }
            ],
            winningPrizeIndex: 1,
            couponPrefix: 'GIOVANI',
            couponDescription: 'Mostra questo codice in cassa al tuo prossimo taglio.',
            enableAntiAbuse: true
        },

        // — Offerta di Benvenuto: Premio de bienvenida —
        offerta: {
            prizeName: '1 Taglio di Prova Gratis',
            prizeDescription: 'Mostra il codice al titolare entro 30 giorni.',
            codePrefix: 'BENVENUTO'
        },

        // — Club Fedeltà —
        club: {
            memberPrefix: 'GIV',
            benefits: ['Sconti esclusivi', 'Appuntamenti prioritari', 'Promozioni riservate']
        },

        // — Mascota (textos de bienvenida) —
        mascotQuotes: [
            'Il tuo stile, la nostra passione! 💈',
            'Pronto per un look perfetto? ✂️',
            'Clienti fedeli = premi garantiti! 🎁'
        ]
    },

    // ──────────────────────────────────────────────────
    // NEGOCIO 2: RESTAURANTE EJEMPLO
    // URL del cliente: index.html?negocio=bellanapoli
    // Dashboard:       dashboard.html?negocio=bellanapoli
    // ──────────────────────────────────────────────────
    bellanapoli: {
        id: 'bellanapoli',
        name: 'Ristorante Bella Napoli',
        subtitle: 'FEDELTÀ GOURMET',
        logo: 'BN',
        category: 'restaurant',

        dashboardKey: 'NAPOLI2024',

        colors: {
            primary: '#C0392B',    // Rojo italiano
            secondary: '#922b21',
            background: '#FFFBF5',
            text: '#1a0a00'
        },

        webhooks: {
            googleSheets: 'INCOLLA_QUI_URL_GOOGLE_APPS_SCRIPT_DEL_RESTAURANTE'
        },

        ruleta: {
            prizes: [
                { text: 'Caffè Gratis' },
                { text: 'Pizza Margherita Gratis', isPremium: true },
                { text: 'Caffè Gratis' },
                { text: 'Dolce Gratis',            isPremium: true },
                { text: 'Caffè Gratis' },
                { text: 'Pizza Margherita Gratis', isPremium: true },
                { text: 'Caffè Gratis' },
                { text: 'Antipasto Gratis',        isPremium: true }
            ],
            winningPrizeIndex: 1,
            couponPrefix: 'NAPOLI',
            couponDescription: 'Presenta il codice al cameriere prima di ordinare.',
            enableAntiAbuse: true
        },

        offerta: {
            prizeName: 'Antipasto di Benvenuto',
            prizeDescription: 'Valido per la tua prima visita entro 30 giorni.',
            codePrefix: 'BENVENUTO'
        },

        club: {
            memberPrefix: 'BN',
            benefits: ['Tavolo riservato', 'Degustazione mensile', 'Sconto del 15%']
        },

        mascotQuotes: [
            'Benvenuto! Stasera cuciniamo per te! 🍕',
            'La fedeltà ha un sapore speciale! 🍷',
            'Gira e vinci un premio delizioso! 🎁'
        ]
    },

    // ──────────────────────────────────────────────────
    // NEGOCIO 3: BOUTIQUE EJEMPLO
    // URL del cliente: index.html?negocio=modaelite
    // Dashboard:       dashboard.html?negocio=modaelite
    // ──────────────────────────────────────────────────
    modaelite: {
        id: 'modaelite',
        name: 'Moda Élite Boutique',
        subtitle: 'CLUB PRIVILEGIO',
        logo: 'ME',
        category: 'boutique',

        dashboardKey: 'MODA2024',

        colors: {
            primary: '#8E44AD',    // Púrpura lujo
            secondary: '#6c3483',
            background: '#FDFAFF',
            text: '#1a0033'
        },

        webhooks: {
            googleSheets: 'INCOLLA_QUI_URL_GOOGLE_APPS_SCRIPT_DE_LA_BOUTIQUE'
        },

        ruleta: {
            prizes: [
                { text: '10% Sconto' },
                { text: 'Accessorio Gratis', isPremium: true },
                { text: '15% Sconto' },
                { text: 'Borsa Omaggio',     isPremium: true },
                { text: '10% Sconto' },
                { text: 'Accessorio Gratis', isPremium: true },
                { text: '15% Sconto' },
                { text: 'Borsa Omaggio',     isPremium: true }
            ],
            winningPrizeIndex: 1,
            couponPrefix: 'MODA',
            couponDescription: 'Valido su qualsiasi acquisto in negozio.',
            enableAntiAbuse: true
        },

        offerta: {
            prizeName: 'Sconto Benvenuto 20%',
            prizeDescription: 'Sul tuo primo acquisto in boutique.',
            codePrefix: 'WELCOME'
        },

        club: {
            memberPrefix: 'ME',
            benefits: ['Accesso svendite esclusive', 'Personal shopper', 'Inviti eventi privati']
        },

        mascotQuotes: [
            'Lo stile è il tuo superpotere! 👗',
            'Clienti fedeli, premi esclusivi! ✨',
            'Gira la ruota per sorprese fashion! 🎁'
        ]
    },

    // ──────────────────────────────────────────────────
    // ➕ AGGIUNGERE NUOVO NEGOCIO: Copia uno dei blocchi
    //    sopra e incolla qui sotto con un nuovo 'id'
    // ──────────────────────────────────────────────────
};

// ──────────────────────────────────────────────────────────────
// SISTEMA DE RESOLUCIÓN AUTOMÁTICA DE CONFIGURACIÓN
// Lee el parámetro ?negocio=XXX de la URL para cargar la config
// correcta. Si no hay parámetro, usa el primero disponible.
// ──────────────────────────────────────────────────────────────
(function () {
    const params  = new URLSearchParams(window.location.search);
    const bizId   = params.get('negocio') || params.get('business') || '';
    const found   = window.FIDELUP_BUSINESSES[bizId];

    // Compatibilidad retroactiva: expone window.FIDELUP_CONFIG
    // para no romper scripts existentes (fidelup-shared.js, script.js, etc.)
    if (found) {
        window.FIDELUP_CONFIG = buildCompatConfig(found);
        window.FIDELUP_ACTIVE = found;
    } else {
        // Fallback: toma el primer negocio disponible
        const firstKey = Object.keys(window.FIDELUP_BUSINESSES)[0];
        const first    = window.FIDELUP_BUSINESSES[firstKey];
        window.FIDELUP_CONFIG = buildCompatConfig(first);
        window.FIDELUP_ACTIVE = first;
        console.warn('[FidelUp] Negocio no encontrado en URL. Cargando:', firstKey);
    }

    function buildCompatConfig(biz) {
        return {
            business: {
                id:       biz.id,
                name:     biz.name,
                subtitle: biz.subtitle,
                logo:     biz.logo,
                theme:    biz.category,
                colors:   biz.colors
            },
            webhooks:  biz.webhooks,
            ruleta:    biz.ruleta,
            offerta:   biz.offerta,
            club:      biz.club,
            mascotQuotes: biz.mascotQuotes || []
        };
    }
})();
