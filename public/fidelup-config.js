/**
 * ============================================================
 * FIDELUP — CONFIGURACIÓN MULTI-NEGOCIO (Multi-Tenant v4)
 * ============================================================
 * UN solo Webhook Maestro sirve a TODOS los negocios.
 * Configura FIDELUP_MASTER_WEBHOOK una vez aquí abajo.
 * El negocioId se envía automáticamente con cada request.
 * ============================================================
 */

// ── WEBHOOK MAESTRO (Google Apps Script Único) ────────────────────
// Copia aquí la URL de tu único Google Apps Script.
window.FIDELUP_MASTER_WEBHOOK = 'https://script.google.com/macros/s/AKfycbyT7X1VFb9vURF6R-V7to4PbLt2FOCjHEDjQK9A2RLCdfDgGCiKMmeFMaIVLnt_Jtjd/exec';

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

        // — Webhook (se hereda del MAESTRO global) —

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


        // — Webhook (se hereda del MAESTRO global) —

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


        // — Webhook (se hereda del MAESTRO global) —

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
    // NEGOCIO: RISTORANTE TEST
    // URL del cliente: index.html?negocio=testrestaurante
    // Dashboard:       dashboard.html?negocio=testrestaurante
    // ──────────────────────────────────────────────────
    testrestaurante: {
        // — Identità dell'attività —
        id: "testrestaurante",
        name: "Ristorante Test",
        subtitle: "PROGRAMMA FEDELTÀ",
        logo: "R",
        category: "restaurant",

        // — Accesso al Dashboard —
        dashboardKey: "TEST2024",

        // — Colori dell'attività —
        colors: {
            primary: "#2E7D32",
            secondary: "#1A1A1A",
            background: "#FFFFFF",
            text: "#1A1A1A"
        },

        // — Servizi Attivi —
        features: { ruleta: true, offerta: true, club: true },

        // — Webhook (Maestro Global — no requiere configuración por negocio) —
        webhooks: {
            googleSheets: "https://script.google.com/macros/s/AKfycbzpIu-qvmLel8hIfw-89pY__LG0w-ljW00cfs-Ek_9HwIW3Kk5Y07LRM7SQA582S1uf/exec"
        },

        // — Ruota: premi —
        ruleta: {
            prizes: [
                { text: "10% Sconto" },
                { text: "Cena Gratis", isPremium: true },
                { text: "10% Sconto" },
                { text: "Dessert Gratis", isPremium: true },
                { text: "10% Sconto" },
                { text: "Cena Gratis", isPremium: true },
                { text: "10% Sconto" },
                { text: "Dessert Gratis", isPremium: true }
            ],
            winningPrizeIndex: 1,
            couponPrefix: "REST",
            couponDescription: "Mostra questo codice per riscattare il tuo premio.",
            enableAntiAbuse: true
        },

        // — Offerta di Benvenuto —
        offerta: {
            prizeName: "Regalo di Benvenuto",
            prizeDescription: "Valido per 30 giorni.",
            codePrefix: "BENVENUTO"
        },

        // — Club Fedeltà —
        club: {
            memberPrefix: "R",
            benefits: ["Sconto 10%", "Priorità prenotazioni"]
        },

        // — Mascotte (messaggi di benvenuto) —
        mascotQuotes: [
            "Benvenuto!",
            "Gira e vinci!",
            "Grazie!"
        ]
    },

// ──────────────────────────────────────────────────
    // NEGOCIO: PEPE MODA
    // URL del cliente: index.html?negocio=pepejesi
    // Dashboard:       dashboard.html?negocio=pepejesi
    // ──────────────────────────────────────────────────
    pepejesi: {
        // — Identità dell'attività —
        id: "pepejesi",
        name: "PEPE MODA",
        subtitle: "PROGRAMMA FEDELTÀ",
        logo: "P",
        category: "boutique",

        // — Accesso al Dashboard —
        dashboardKey: "PEPEMODA2026",

        // — Colori dell'attività —
        colors: {
            primary: "#ec8be8",
            secondary: "#f4d596",
            background: "#fdfbf9",
            text: "#1e1a17"
        },

        // — Servizi Attivi —
        features: { ruleta: true, offerta: true, club: false },

        // — Webhook (Maestro Global — no requiere configuración por negocio) —
        webhooks: {
            googleSheets: "https://script.google.com/macros/s/AKfycbyT7X1VFb9vURF6R-V7to4PbLt2FOCjHEDjQK9A2RLCdfDgGCiKMmeFMaIVLnt_Jtjd/exec"
        },

        // — Ruota: premi —
        ruleta: {
            prizes: [
                { text: "10% Sconto" },
                { text: "Taglio Gratis" },
                { text: "10% Sconto" },
                { text: "Barba Gratis" },
                { text: "10% Sconto" },
                { text: "Taglio Gratis" },
                { text: "10% Sconto" },
                { text: "Barba Gratis" }
            ],
            winningPrizeIndex: 1,
            couponPrefix: "PEPEJESI",
            couponDescription: "Mostra questo codice per riscattare il tuo premio.",
            enableAntiAbuse: true
        },

        // — Offerta di Benvenuto —
        offerta: {
            prizeName: "Regalo di Benvenuto",
            prizeDescription: "Valido per 30 giorni.",
            codePrefix: "BENVENUTO"
        },

        // — Club Fedeltà —
        club: {
            memberPrefix: "P",
            benefits: ["Sconti  riservati", "Vantaggi esclusivi", "Promozioni e offerte riservate"]
        },

        // — Mascotte (messaggi di benvenuto) —
        mascotQuotes: [
            "Benvenuto nel nostro programma fedeltà! 🎉",
            "Gira la ruota e vinci premi incredibili! 🎁",
            "Grazie per la tua fedeltà! ⭐"
        ]
    },

    // ──────────────────────────────────────────────────
    // ➕ AGGIUNGERE NUOVO NEGOCIO: Copia uno dei blocchi
    //    sopra e incolla qui sotto con un nuovo 'id'
    // ──────────────────────────────────────────────────
};

// ──────────────────────────────────────────────────────────────
// SISTEMA DE RESOLUCIÓN AUTOMÁTICA DE CONFIGURACIÓN
// ──────────────────────────────────────────────────────────────
(function () {
    const params  = new URLSearchParams(window.location.search);
    const bizId   = params.get('negocio') || params.get('business') || '';
    const found   = window.FIDELUP_BUSINESSES[bizId];
    const biz     = found || window.FIDELUP_BUSINESSES[Object.keys(window.FIDELUP_BUSINESSES)[0]];

    if (!found) console.warn('[FidelUp] Negocio no encontrado en URL. Cargando el primero disponible.');

    // Inyectar el webhook maestro en cada negocio, sin tocar el objeto original
    const master = window.FIDELUP_MASTER_WEBHOOK || '';
    biz.webhooks = { googleSheets: master };

    window.FIDELUP_ACTIVE = biz;
    window.FIDELUP_CONFIG = {
        business: {
            id:       biz.id,
            name:     biz.name,
            subtitle: biz.subtitle,
            logo:     biz.logo,
            theme:    biz.category,
            colors:   biz.colors
        },
        webhooks:     biz.webhooks,
        ruleta:       biz.ruleta,
        offerta:      biz.offerta,
        club:         biz.club,
        mascotQuotes: biz.mascotQuotes || []
    };
})();
