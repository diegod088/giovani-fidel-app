/**
 * FidelUp Admin Panel — 100% Automatizzato (IT)
 * Si connette con admin-server.py per scrivere direttamente in fidelup-config.js
 *
 * Autenticazione: cookie HttpOnly emessa dal server al login.
 * Nessun segreto viene mai memorizzato o esposto nel codice JS client.
 */

// ═════════════════ UTILITÀ ═════════════════
function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
        .replace(/&/g,  '&amp;')
        .replace(/</g,  '&lt;')
        .replace(/>/g,  '&gt;')
        .replace(/"/g,  '&quot;')
        .replace(/'/g,  '&#x27;');
}

// ═════════════════ LOGIN / SESSIONE ═════════════════

/**
 * Mostra l'overlay di login e lo gestisce.
 * Risolve la promise quando il login ha successo.
 */
function showLoginScreen() {
    return new Promise((resolve) => {
        // Crea overlay se non esiste
        let overlay = document.getElementById('loginOverlay');
        if (!overlay) {
            overlay = document.createElement('div');
            overlay.id = 'loginOverlay';
            overlay.style.cssText = [
                'position:fixed', 'inset:0', 'z-index:9999',
                'display:flex', 'align-items:center', 'justify-content:center',
                'background:rgba(10,14,20,0.92)', 'backdrop-filter:blur(8px)'
            ].join(';');
            overlay.innerHTML = `
                <div style="
                    background:#1a1f2e; border:1px solid #2e7d32; border-radius:16px;
                    padding:40px 48px; width:340px; box-shadow:0 24px 64px rgba(0,0,0,0.6);
                    font-family:inherit; color:#fff;
                ">
                    <div style="text-align:center; margin-bottom:28px;">
                        <div style="font-size:2.5rem; margin-bottom:8px;">🔐</div>
                        <h2 style="margin:0; font-size:1.3rem; color:#4caf50;">FidelUp Admin</h2>
                        <p style="margin:6px 0 0; font-size:.85rem; color:#888;">Accesso al pannello di amministrazione</p>
                    </div>
                    <form id="loginForm" autocomplete="on">
                        <div style="margin-bottom:16px;">
                            <label style="display:block; font-size:.8rem; color:#aaa; margin-bottom:6px;">Utente</label>
                            <input id="loginUser" type="text" autocomplete="username"
                                style="width:100%; box-sizing:border-box; padding:10px 14px; border-radius:8px;
                                       background:#111827; border:1px solid #374151; color:#fff; font-size:.95rem;"
                                placeholder="admin"
                            >
                        </div>
                        <div style="margin-bottom:24px;">
                            <label style="display:block; font-size:.8rem; color:#aaa; margin-bottom:6px;">Password</label>
                            <input id="loginPass" type="password" autocomplete="current-password"
                                style="width:100%; box-sizing:border-box; padding:10px 14px; border-radius:8px;
                                       background:#111827; border:1px solid #374151; color:#fff; font-size:.95rem;"
                                placeholder="••••••••"
                            >
                        </div>
                        <div id="loginError" style="display:none; margin-bottom:16px; padding:10px 14px;
                            background:#3b1f1f; border:1px solid #7f1d1d; border-radius:8px;
                            color:#f87171; font-size:.85rem;">
                        </div>
                        <button type="submit" id="loginBtn"
                            style="width:100%; padding:12px; border-radius:8px; border:none; cursor:pointer;
                                   background:#2e7d32; color:#fff; font-size:1rem; font-weight:600;
                                   transition:background .2s;"
                        >Accedi</button>
                    </form>
                </div>
            `;
            document.body.appendChild(overlay);
        } else {
            overlay.style.display = 'flex';
        }

        const loginForm  = document.getElementById('loginForm');
        const loginError = document.getElementById('loginError');
        const loginBtn   = document.getElementById('loginBtn');
        document.getElementById('loginUser').focus();

        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            loginBtn.disabled = true;
            loginBtn.textContent = 'Accesso in corso...';
            loginError.style.display = 'none';

            const username = document.getElementById('loginUser').value.trim();
            const password = document.getElementById('loginPass').value;

            try {
                const res = await fetch('/api/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',   // necesario para recibir/enviar cookies
                    body: JSON.stringify({ username, password })
                });
                const data = await res.json();

                if (data.success) {
                    overlay.style.display = 'none';
                    document.getElementById('loginPass').value = '';
                    resolve();
                } else {
                    loginError.textContent = data.error || 'Credenziali non valide.';
                    loginError.style.display = 'block';
                }
            } catch {
                loginError.textContent = 'Impossibile connettersi al server.';
                loginError.style.display = 'block';
            } finally {
                loginBtn.disabled = false;
                loginBtn.textContent = 'Accedi';
            }
        });
    });
}

/** Redirige al login si una respuesta protegida devuelve 401. */
async function handleUnauthorized() {
    await showLoginScreen();
}

document.addEventListener('DOMContentLoaded', async () => {

    // ═════════════════ VERIFICA SESSIONE ═════════════════
    try {
        const sessionRes = await fetch('/api/session', { credentials: 'include' });
        const sessionData = await sessionRes.json();
        if (!sessionData.authenticated) {
            await showLoginScreen();
        }
    } catch {
        // Si el servidor no responde, mostrar login igualmente
        await showLoginScreen();
    }

    // ═══════════════ NAVIGAZIONE TAB ═══════════════
    const navItems = document.querySelectorAll('.nav-item[data-tab]');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tabId = item.dataset.tab;
            
            navItems.forEach(n => n.classList.remove('active'));
            item.classList.add('active');
            
            document.querySelectorAll('.tab-content').forEach(t => t.style.display = 'none');
            document.getElementById(`tab-${tabId}`).style.display = 'block';
            
            if (tabId === 'list') loadBusinesses();
        });
    });

    // ═══════════════ SINCRONIZZAZIONE COLORI ═══════════════
    const colorTypes = ['Primary', 'Secondary', 'Background', 'Text'];
    colorTypes.forEach(type => {
        const picker = document.getElementById(`color${type}`);
        const hex = document.getElementById(`color${type}Hex`);
        
        picker.addEventListener('input', () => {
            hex.value = picker.value.toUpperCase();
            updateColorPreview();
        });
        
        hex.addEventListener('input', () => {
            if (/^#[0-9A-F]{6}$/i.test(hex.value)) {
                picker.value = hex.value;
                updateColorPreview();
            }
        });
    });

    // ═══════════════ ANTEPRIMA DAL VIVO ═══════════════
    function updateColorPreview() {
        const primary = document.getElementById('colorPrimary').value;
        const bg = document.getElementById('colorBackground').value;
        const text = document.getElementById('colorText').value;
        const preview = document.getElementById('colorPreview');
        const logo = document.getElementById('previewLogo');
        const btn = document.getElementById('previewBtn');
        const nameEl = document.getElementById('previewName');
        
        preview.style.background = bg;
        logo.style.background = primary;
        btn.style.background = primary;
        nameEl.style.color = text;
        
        const bizName = document.getElementById('bizName').value || "Nome dell'Attività";
        const bizLogo = document.getElementById('bizLogo').value || 'X';
        nameEl.textContent = bizName;
        logo.textContent = bizLogo;
    }

    document.getElementById('bizName').addEventListener('input', updateColorPreview);
    document.getElementById('bizLogo').addEventListener('input', updateColorPreview);

    // ═══════════════ EDITOR PREMI ═══════════════
    const prizesEditor = document.getElementById('prizesEditor');
    const defaultPrizes = [
        { text: '10% Sconto', premium: false },
        { text: 'Taglio Gratis', premium: true },
        { text: '10% Sconto', premium: false },
        { text: 'Barba Gratis', premium: true },
        { text: '10% Sconto', premium: false },
        { text: 'Taglio Gratis', premium: true },
        { text: '10% Sconto', premium: false },
        { text: 'Barba Gratis', premium: true }
    ];

    defaultPrizes.forEach((prize, i) => {
        const slot = document.createElement('div');
        slot.className = 'prize-slot';
        slot.innerHTML = `
            <span class="prize-number">${i + 1}</span>
            <input type="text" value="${prize.text}" class="prize-text" data-index="${i}" placeholder="Nome del premio">
            <label class="premium-toggle">
                <input type="checkbox" class="prize-premium" data-index="${i}" ${prize.premium ? 'checked' : ''}>
                ⭐
            </label>
        `;
        prizesEditor.appendChild(slot);
    });

    let isEditing = false;
    let editingBizId = null;

    // ═══════════════ TEST WEBHOOK ═══════════════
    const testWebhookBtn = document.getElementById('testWebhookBtn');
    if (testWebhookBtn) {
        testWebhookBtn.addEventListener('click', async () => {
            const url = document.getElementById('bizWebhook').value.trim();
            if (!url) {
                showToast('error', 'Attenzione', 'Inserisci prima l\\'URL del Webhook.');
                return;
            }
            if (!url.startsWith('https://script.google.com/')) {
                showToast('error', 'URL Non Valido', 'L\\'URL deve essere di Google Apps Script (https://script.google.com/...)');
                return;
            }

            testWebhookBtn.disabled = true;
            testWebhookBtn.textContent = '⏳...';

            try {
                const res = await fetch('/api/test-webhook', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    credentials: 'include',
                    body: JSON.stringify({ url })
                });

                if (res.status === 401) {
                    await handleUnauthorized();
                    return;
                }

                const result = await res.json();
                if (result.success) {
                    showToast('success', 'Test Superato', result.message);
                } else {
                    showToast('error', 'Test Fallito', result.error || 'Il server non ha risposto correttamente.');
                }
            } catch (err) {
                showToast('error', 'Errore', 'Impossibile contattare il server admin.');
            } finally {
                testWebhookBtn.disabled = false;
                testWebhookBtn.textContent = '🔌 Test';
            }
        });
    }

    // ═══════════════ INVIO FORM → API ═══════════════
    const form = document.getElementById('businessForm');
    const submitBtn = document.getElementById('submitBtn');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const id = document.getElementById('bizId').value.trim().toLowerCase();
        if (!/^[a-z0-9]+$/.test(id)) {
            showToast('error', 'Errore', "L'ID può contenere solo lettere minuscole e numeri.");
            return;
        }

        const prizes = [];
        document.querySelectorAll('.prize-text').forEach((input, i) => {
            const isPremium = document.querySelectorAll('.prize-premium')[i].checked;
            prizes.push({
                text: input.value.trim() || `Premio ${i + 1}`,
                isPremium: isPremium
            });
        });

        const payload = {
            id: id,
            name: document.getElementById('bizName').value.trim(),
            subtitle: document.getElementById('bizSubtitle').value.trim(),
            logo: document.getElementById('bizLogo').value.trim() || id[0].toUpperCase(),
            category: document.getElementById('bizCategory').value,
            dashboardKey: document.getElementById('bizDashboardKey').value.trim(),
            webhook: document.getElementById('bizWebhook').value.trim(),
            colorPrimary: document.getElementById('colorPrimary').value,
            colorSecondary: document.getElementById('colorSecondary').value,
            colorBackground: document.getElementById('colorBackground').value,
            colorText: document.getElementById('colorText').value,
            couponPrefix: document.getElementById('couponPrefix').value.trim() || id.toUpperCase(),
            offertaCodePrefix: document.getElementById('offertaPrefix').value.trim() || 'BENVENUTO',
            offertaPrizeName: document.getElementById('offertaPrizeName').value.trim() || 'Regalo di Benvenuto',
            offertaPrizeDesc: document.getElementById('offertaPrizeDesc').value.trim() || 'Valido per 30 giorni.',
            clubBenefits: [
                document.getElementById('clubBenefit1').value.trim(),
                document.getElementById('clubBenefit2').value.trim(),
                document.getElementById('clubBenefit3').value.trim()
            ].filter(b => b !== ''),
            prizes: prizes,
            features: {
                ruleta: document.getElementById('featureRuleta').checked,
                offerta: document.getElementById('featureOfferta').checked,
                club: document.getElementById('featureClub').checked
            },
            mascotQuotes: [
                document.getElementById('quote1').value.trim(),
                document.getElementById('quote2').value.trim(),
                document.getElementById('quote3').value.trim()
            ].filter(q => q !== '')
        };

        submitBtn.disabled = true;
        submitBtn.querySelector('.btn-text').style.display = 'none';
        submitBtn.querySelector('.btn-loading').style.display = 'inline';

        try {
            const endpoint = isEditing ? '/api/businesses/update' : '/api/businesses/add';
            const res = await fetch(endpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload)
            });

            if (res.status === 401) {
                await handleUnauthorized();
                return;
            }

            const result = await res.json();

            if (result.success) {
                showSuccessModal(result);
                form.reset();
                document.getElementById('bizSubtitle').value = 'PROGRAMMA FEDELTÀ';
                document.getElementById('offertaPrefix').value = 'BENVENUTO';
                document.getElementById('bizId').readOnly = false;
                
                isEditing = false;
                editingBizId = null;
                submitBtn.querySelector('.btn-text').textContent = '🚀 Registra Attività Automaticamente';
                document.querySelector('.topbar h2').textContent = 'Registra Nuova Attività';
                
                updateColorPreview();
            } else {
                showToast('error', 'Errore', result.error || "Non è stato possibile completare l'operazione.");
            }
        } catch (err) {
            showToast('error', 'Errore di Connessione', 'Impossibile connettersi al server. admin-server.py è in esecuzione?');
            console.error(err);
        } finally {
            submitBtn.disabled = false;
            submitBtn.querySelector('.btn-text').style.display = 'inline';
            submitBtn.querySelector('.btn-loading').style.display = 'none';
        }
    });

    // ═══════════════ CARICA E FILTRA ATTIVITÀ ═══════════════
    let allBusinesses = [];

    async function loadBusinesses() {
        const container = document.getElementById('businessesList');
        container.innerHTML = '<div class="empty-state"><div class="empty-icon">⏳</div><h3>Caricamento...</h3></div>';

        try {
            const res = await fetch('/api/businesses');
            const result = await res.json();

            if (!result.success || result.businesses.length === 0) {
                container.innerHTML = `
                    <div class="empty-state">
                        <div class="empty-icon">🏢</div>
                        <h3>Nessuna attività registrata</h3>
                        <p>Vai su "Aggiungi Attività" per creare la prima.</p>
                    </div>
                `;
                allBusinesses = [];
                updateMetrics();
                return;
            }

            allBusinesses = result.businesses;
            updateCategoryFilter();
            updateMetrics();
            renderBusinesses();

        } catch (err) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">⚠️</div>
                    <h3>Errore di connessione</h3>
                    <p>Assicurati che admin-server.py sia in esecuzione.</p>
                </div>
            `;
        }
    }

    function renderBusinesses() {
        const container = document.getElementById('businessesList');
        if (!container) return;
        
        const searchInput = document.getElementById('searchBiz');
        const filterSelect = document.getElementById('filterCategory');
        
        const searchTerm = (searchInput ? searchInput.value : '').toLowerCase();
        const categoryTerm = filterSelect ? filterSelect.value : '';

        const filtered = allBusinesses.filter(biz => {
            const safeName = (biz.name || '').toLowerCase();
            const safeId = (biz.id || '').toLowerCase();
            const matchSearch = safeName.includes(searchTerm) || safeId.includes(searchTerm);
            const matchCategory = !categoryTerm || biz.category === categoryTerm;
            return matchSearch && matchCategory;
        });

        container.innerHTML = '';

        if (filtered.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">🔍</div>
                    <h3>Nessun risultato</h3>
                    <p>Nessuna attività corrisponde ai filtri selezionati.</p>
                </div>
            `;
            return;
        }

        const categoryIcons = {
            barbershop: '💈',
            restaurant: '🍕',
            boutique: '👗',
            beauty: '💅'
        };

        filtered.forEach(biz => {
            const card = document.createElement('div');
            card.className = 'biz-card';
            
            const safeId = escapeHtml(biz.id);
            const safeName = escapeHtml(biz.name);
            const safeCategory = escapeHtml(biz.category);
            
            card.innerHTML = `
                <div class="biz-card-header">
                    <div class="biz-avatar">${safeId ? safeId[0].toUpperCase() : '?'}</div>
                    <div class="biz-info">
                        <h4>${safeName}</h4>
                        <div class="biz-category">${categoryIcons[biz.category] || '📌'} ${safeCategory} — ID: ${safeId}</div>
                    </div>
                </div>
                <div class="biz-links">
                    ${(!biz.features || biz.features.ruleta) ? `<a href="/index.html?negocio=${safeId}" target="_blank" class="biz-link">🎰 Pagina Cliente</a>` : ''}
                    <a href="/dashboard.html?negocio=${safeId}" target="_blank" class="biz-link">📊 Dashboard Attività</a>
                    ${(!biz.features || biz.features.offerta) ? `<a href="/offerta-di-benvenuto.html?negocio=${safeId}" target="_blank" class="biz-link">🎁 Offerta di Benvenuto</a>` : ''}
                    ${(!biz.features || biz.features.club) ? `<a href="/cliente-di-fiducia.html?negocio=${safeId}" target="_blank" class="biz-link">🤝 Club Fedeltà</a>` : ''}
                </div>
                <div class="biz-actions">
                    <button class="btn-secondary" style="font-size: 12px; padding: 8px 12px; border-radius: 6px; cursor: pointer;" onclick="editBusiness('${safeId}')">✏️ Modifica</button>
                    <button class="btn-secondary" style="font-size: 12px; padding: 8px 12px; border-radius: 6px; cursor: pointer; border-color: #2e7d32; color: #2e7d32;" onclick="duplicateBusiness('${safeId}')">📑 Duplica</button>
                    <button class="btn-danger" style="font-size: 12px; padding: 8px 12px; border-radius: 6px;" onclick="deleteBusiness('${safeId}')">🗑️ Elimina</button>
                </div>
            `;
            container.appendChild(card);
        });
    }

    function updateMetrics() {
        const metricsGrid = document.getElementById('metricsGrid');
        if (!metricsGrid) return;
        const total = allBusinesses.length;
        const categoriesCount = new Set(allBusinesses.map(b => b.category)).size;
        metricsGrid.innerHTML = `
            <div style="background:#fff; padding:16px; border-radius:12px; border:1px solid var(--border); box-shadow:0 2px 8px rgba(0,0,0,0.02);">
                <div style="font-size:12px; color:#888; font-weight:600; text-transform:uppercase; letter-spacing:0.5px;">Totale Attività</div>
                <div style="font-size:28px; font-weight:800; color:var(--text-main); margin-top:4px;">${total}</div>
            </div>
            <div style="background:#fff; padding:16px; border-radius:12px; border:1px solid var(--border); box-shadow:0 2px 8px rgba(0,0,0,0.02);">
                <div style="font-size:12px; color:#888; font-weight:600; text-transform:uppercase; letter-spacing:0.5px;">Categorie Diverse</div>
                <div style="font-size:28px; font-weight:800; color:var(--text-main); margin-top:4px;">${categoriesCount}</div>
            </div>
        `;
    }

    function updateCategoryFilter() {
        const filter = document.getElementById('filterCategory');
        if (!filter) return;
        const currentVal = filter.value;
        const categories = [...new Set(allBusinesses.map(b => b.category))].filter(Boolean).sort();
        filter.innerHTML = '<option value="">Tutte le categorie</option>';
        categories.forEach(c => {
            const opt = document.createElement('option');
            opt.value = c;
            opt.textContent = c;
            if (c === currentVal) opt.selected = true;
            filter.appendChild(opt);
        });
    }

    document.getElementById('refreshBtn')?.addEventListener('click', loadBusinesses);
    document.getElementById('searchBiz')?.addEventListener('input', renderBusinesses);
    document.getElementById('filterCategory')?.addEventListener('change', renderBusinesses);
    
    document.getElementById('exportBackupBtn')?.addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = '/fidelup-config.js';
        a.download = \`fidelup-config-backup-\${new Date().toISOString().slice(0,10)}.js\`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        showToast('success', 'Backup', 'Download della configurazione avviato.');
    });

    // ═══════════════ MODIFICA / DUPLICA ATTIVITÀ ═══════════════
    window.duplicateBusiness = function(bizId) {
        window.editBusiness(bizId, true);
    };

    window.editBusiness = async function(bizId, duplicate = false) {
        showToast('success', 'Caricamento', 'Recupero dati in corso...');
        
        // Cargar el script de configuración más reciente
        const script = document.createElement('script');
        script.src = '/fidelup-config.js?v=' + Date.now();
        script.onload = () => {
            try {
                const biz = window.FIDELUP_BUSINESSES[bizId];
                if (!biz) {
                    showToast('error', 'Errore', 'Dati non trovati.');
                    return;
                }
            
            // Llenar formulario
            isEditing = !duplicate;
            editingBizId = duplicate ? null : bizId;
            
            document.getElementById('bizId').value = duplicate ? '' : biz.id;
            document.getElementById('bizId').readOnly = !duplicate; // No permitir cambiar el ID al editar, pero sí al duplicar
            
            document.getElementById('bizName').value = biz.name ? (biz.name + (duplicate ? ' (Copia)' : '')) : '';
            document.getElementById('bizSubtitle').value = biz.subtitle || 'PROGRAMMA FEDELTÀ';
            document.getElementById('bizLogo').value = biz.logo || '';
            document.getElementById('bizCategory').value = biz.category || 'barbershop';
            document.getElementById('bizDashboardKey').value = biz.dashboardKey || '';
            
            const webhook = biz.webhooks?.googleSheets || '';
            document.getElementById('bizWebhook').value = webhook === 'INCOLLA_QUI_URL_GOOGLE_APPS_SCRIPT' ? '' : webhook;
            
            if (biz.colors) {
                document.getElementById('colorPrimary').value = biz.colors.primary;
                document.getElementById('colorSecondary').value = biz.colors.secondary;
                document.getElementById('colorBackground').value = biz.colors.background;
                document.getElementById('colorText').value = biz.colors.text;
                
                // Disparar input event para actualizar hex
                ['Primary', 'Secondary', 'Background', 'Text'].forEach(type => {
                    const picker = document.getElementById(`color${type}`);
                    picker.dispatchEvent(new Event('input'));
                });
            }
            
            if (biz.ruleta) {
                document.getElementById('couponPrefix').value = biz.ruleta.couponPrefix || '';
                
                // Rellenar premios
                const prizes = biz.ruleta.prizes || [];
                const prizeInputs = document.querySelectorAll('.prize-text');
                const premiumChecks = document.querySelectorAll('.prize-premium');
                
                prizes.forEach((p, i) => {
                    if (i < 8) {
                        prizeInputs[i].value = p.text || '';
                        premiumChecks[i].checked = p.isPremium || false;
                    }
                });
            }
            
            if (biz.offerta) {
                document.getElementById('offertaPrefix').value = biz.offerta.codePrefix || 'BENVENUTO';
                document.getElementById('offertaPrizeName').value = biz.offerta.prizeName || 'Regalo di Benvenuto';
                document.getElementById('offertaPrizeDesc').value = biz.offerta.prizeDescription || 'Valido per 30 giorni.';
            }
            
            if (biz.mascotQuotes && biz.mascotQuotes.length > 0) {
                document.getElementById('quote1').value = biz.mascotQuotes[0] || '';
                document.getElementById('quote2').value = biz.mascotQuotes[1] || '';
                document.getElementById('quote3').value = biz.mascotQuotes[2] || '';
            }
            
            if (biz.features) {
                document.getElementById('featureRuleta').checked = biz.features.ruleta !== false;
                document.getElementById('featureOfferta').checked = biz.features.offerta !== false;
                document.getElementById('featureClub').checked = biz.features.club !== false;
            }
            
            if (biz.club && biz.club.benefits) {
                document.getElementById('clubBenefit1').value = biz.club.benefits[0] || '';
                document.getElementById('clubBenefit2').value = biz.club.benefits[1] || '';
                document.getElementById('clubBenefit3').value = biz.club.benefits[2] || '';
            }
            
            // Actualizar UI
            document.querySelector('.topbar h2').textContent = duplicate ? 'Duplica Attività: ' + biz.name : 'Modifica Attività: ' + biz.name;
            submitBtn.querySelector('.btn-text').textContent = duplicate ? '🚀 Registra Attività Automaticamente' : '🔄 Aggiorna Attività';
            updateColorPreview();
            
            // Cambiar tab
            document.querySelector('.nav-item[data-tab="add"]').click();
            } catch (err) {
                alert("Errore Javascript: " + err.message);
                console.error(err);
            }
        };
        document.head.appendChild(script);
    };

    // ═══════════════ ELIMINA ATTIVITÀ ═══════════════
    window.deleteBusiness = async function(bizId) {
        if (!confirm(`⚠️ Sei sicuro di voler eliminare l'attività "${bizId}"? Questa azione non può essere annullata.`)) return;

        try {
            const res = await fetch('/api/businesses/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ id: bizId })
            });

            if (res.status === 401) {
                await handleUnauthorized();
                return;
            }
            const result = await res.json();

            if (result.success) {
                showToast('success', 'Eliminata', result.message);
                loadBusinesses();
            } else {
                showToast('error', 'Errore', result.error);
            }
        } catch (err) {
            showToast('error', 'Errore', 'Impossibile connettersi al server.');
        }
    };

    // ═══════════════ TOAST ═══════════════
    function showToast(type, title, message) {
        const toast = document.getElementById('toast');
        const icon = document.getElementById('toastIcon');
        const titleEl = document.getElementById('toastTitle');
        const msgEl = document.getElementById('toastMessage');

        toast.className = `toast ${type}`;
        icon.textContent = type === 'success' ? '✅' : '❌';
        titleEl.textContent = title;
        msgEl.textContent = message;
        
        toast.classList.add('show');
        setTimeout(() => toast.classList.remove('show'), 4000);
    }

    // ═══════════════ MODAL DI SUCCESSO ═══════════════
    function showSuccessModal(result) {
        const modal = document.getElementById('successModal');
        const urlsEl = document.getElementById('modalUrls');
        
        document.getElementById('modalTitle').textContent = 'Attività Registrata!';
        document.getElementById('modalMessage').textContent = result.message;

        if (result.urls) {
            urlsEl.innerHTML = '';
            const urlLabels = {
                cliente: '🎰 Cliente',
                dashboard: '📊 Dashboard',
                ruleta: '🎁 Benvenuto',
                club: '🤝 Club'
            };
            Object.entries(result.urls).forEach(([key, url]) => {
                // Si la URL es null o vacía (porque el feature está desactivado), no la mostramos
                if (url) {
                    const safeUrl = escapeHtml(url);
                    const safeLabel = escapeHtml(urlLabels[key] || key);
                    urlsEl.innerHTML += `
                        <div class="modal-url-item">
                            <span class="modal-url-label">${safeLabel}</span>
                            <a href="/${safeUrl}" target="_blank" class="modal-url-value">${safeUrl}</a>
                        </div>
                    `;
                }
            });
        }

        modal.style.display = 'flex';
    }

    document.getElementById('successModal').addEventListener('click', (e) => {
        if (e.target === e.currentTarget) e.target.style.display = 'none';
    });

    updateColorPreview();
});
