/**
 * ==========================================
 * FIDELUP THEME ENGINE
 * ==========================================
 */

const THEMES = {
    boutique: {
        css: {
            '--bg-main': '#FDFBF9', '--card-bg': 'rgba(255,255,255,0.85)',
            '--accent-primary': '#E8A7A1', '--accent-secondary': '#D38C8C',
            '--text-dark': '#1E1A17', '--text-light': '#7A726D',
            '--gold': '#D4AF37', '--input-bg': 'rgba(255,255,255,0.6)',
            '--input-border': 'rgba(0,0,0,0.08)', '--ticket-bg': '#ffffff', '--ticket-border': '#eeeeee'
        },
        wheel: { colors: ['#F7E6E5', '#FFFFFF'], text: '#4A3B32' }
    },
    barbershop: {
        css: {
            '--bg-main': '#111111', '--card-bg': 'rgba(30,30,30,0.85)',
            '--accent-primary': '#D4AF37', '--accent-secondary': '#B5952F',
            '--text-dark': '#FFFFFF', '--text-light': '#AAAAAA',
            '--gold': '#D4AF37', '--input-bg': 'rgba(0,0,0,0.4)',
            '--input-border': 'rgba(255,255,255,0.1)', '--ticket-bg': '#1a1a1a', '--ticket-border': '#333333'
        },
        wheel: { colors: ['#222222', '#111111'], text: '#D4AF37' }
    },
    restaurant: {
        css: {
            '--bg-main': '#FFF5F0', '--card-bg': 'rgba(255,255,255,0.95)',
            '--accent-primary': '#E63946', '--accent-secondary': '#D62828',
            '--text-dark': '#1D3557', '--text-light': '#457B9D',
            '--gold': '#F4A261', '--input-bg': 'rgba(0,0,0,0.03)',
            '--input-border': 'rgba(0,0,0,0.1)', '--ticket-bg': '#ffffff', '--ticket-border': '#f1f1f1'
        },
        wheel: { colors: ['#FFE8D6', '#FFFFFF'], text: '#1D3557' }
    }
};

const RAW_CFG = window.FIDELUP_ACTIVE || window.FIDELUP_CONFIG || {};
const CONFIG = {
    theme: RAW_CFG.category || RAW_CFG.business?.theme || 'barbershop',
    businessName: RAW_CFG.name || RAW_CFG.business?.name || "Gatsby Barber",
    businessSubtitle: RAW_CFG.subtitle || RAW_CFG.business?.subtitle || "PREMIUM GROOMING",
    businessLogo: RAW_CFG.logo || RAW_CFG.business?.logo || "G",
    zapierWebhook: RAW_CFG.webhooks?.zapier || "",
    googleSheetWebhook: RAW_CFG.webhooks?.googleSheets || "",
    prizes: RAW_CFG.ruleta?.prizes || [],
    winningPrizeIndex: RAW_CFG.ruleta?.winningPrizeIndex || 1,
    couponPrefix: RAW_CFG.ruleta?.couponPrefix || "GATSBY",
    couponDescription: RAW_CFG.ruleta?.couponDescription || "",
    loopyLoyaltyUrl: RAW_CFG.ruleta?.loopyLoyaltyUrl || "",
    enableAntiAbuse: RAW_CFG.ruleta?.enableAntiAbuse || false
};

/**
 * ==========================================
 * ESTADO GLOBAL
 * ==========================================
 */
let isSpinning = false;
let currentRotation = 0;
let lastPegCrossed = -1;
let pointerAngle = 0;
let pointerVelocity = 0;
let ledOffset = 0;
let particles = [];
let audioCtx = null;
let lastTickTime = 0;
let physicsRafId = null;

/**
 * ==========================================
 * INIT — Se ejecuta al cargar el DOM
 * ==========================================
 */
document.addEventListener('DOMContentLoaded', () => {
    applyTheme();
    populateData();
    setupMascot();
    requestAnimationFrame(updatePhysics);

    // Dibujar la ruleta: usamos un pequeño timeout para garantizar
    // que el CSS ya calculó los tamaños (crítico en móvil)
    setTimeout(drawWheel, 150);

    // Redibujar si el usuario rota el celular
    window.addEventListener('resize', () => {
        clearTimeout(window._rszTimer);
        window._rszTimer = setTimeout(drawWheel, 200);
    });

    document.getElementById('spin-btn').addEventListener('click', () => {
        const canvas = document.getElementById('wheelCanvas');
        if (!canvas._drawn) drawWheel();
        spinWheel();
    });

    document.getElementById('lead-form').addEventListener('submit', handleFormSubmit);
});

/**
 * ==========================================
 * DIBUJO DE LA RULETA
 * ==========================================
 */
function drawWheel() {
    const canvas = document.getElementById('wheelCanvas');
    const overlay = document.getElementById('overlayCanvas');
    if (!canvas) return;

    // wheel-border es el contenedor circular. El canvas ocupa el interior (border.offsetWidth - 20px padding)
    const border = document.getElementById('wheel-border');
    if (!border) return;
    const borderSize = border.offsetWidth;
    if (borderSize < 10) { setTimeout(drawWheel, 100); return; }
    const size = borderSize - 20; // 10px padding cada lado

    const dpr = window.devicePixelRatio || 1;
    const ctx = canvas.getContext('2d');

    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(1,0,0,1,0,0);
    ctx.scale(dpr, dpr);
    canvas._drawn = true;

    if (overlay) {
        overlay.width = size * dpr;
        overlay.height = size * dpr;
        const octx = overlay.getContext('2d');
        octx.setTransform(1, 0, 0, 1, 0, 0);
        octx.scale(dpr, dpr);
    }

    const themeData = THEMES[CONFIG.theme];
    const numSlices = CONFIG.prizes.length;
    const sliceAngle = (2 * Math.PI) / numSlices;
    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 4;

    ctx.clearRect(0, 0, size, size);

    function adjustBrightness(hex, pct) {
        let r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
        r = Math.max(0, Math.min(255, Math.round(r*(100+pct)/100)));
        g = Math.max(0, Math.min(255, Math.round(g*(100+pct)/100)));
        b = Math.max(0, Math.min(255, Math.round(b*(100+pct)/100)));
        return '#' + r.toString(16).padStart(2,'0') + g.toString(16).padStart(2,'0') + b.toString(16).padStart(2,'0');
    }

    for (let i = 0; i < numSlices; i++) {
        const start = i * sliceAngle;
        const end = (i + 1) * sliceAngle;
        const mid = start + sliceAngle / 2;
        const color1 = themeData.wheel.colors[i % themeData.wheel.colors.length];
        const color2 = adjustBrightness(color1, -25);

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, start, end);
        const grad = ctx.createLinearGradient(cx, cy, cx + radius * Math.cos(mid), cy + radius * Math.sin(mid));
        grad.addColorStop(0, color1);
        grad.addColorStop(0.7, color1);
        grad.addColorStop(1, color2);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = 'rgba(214,175,55,0.25)';
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(mid);
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        if (CONFIG.prizes[i].isPremium) {
            ctx.fillStyle = themeData.css['--gold'] || '#D4AF37';
            ctx.font = `800 ${Math.max(10, size * 0.040)}px 'Playfair Display', serif`;
            ctx.fillText('⭐ ' + CONFIG.prizes[i].text, radius - 18, 0);
        } else {
            ctx.fillStyle = themeData.wheel.text;
            ctx.font = `600 ${Math.max(9, size * 0.036)}px Inter, sans-serif`;
            ctx.fillText(CONFIG.prizes[i].text, radius - 18, 0);
        }
        ctx.restore();
    }

    // Brillo
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, 2 * Math.PI);
    const sheen = ctx.createLinearGradient(0, 0, 0, size);
    sheen.addColorStop(0, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(0.4, 'rgba(255,255,255,0.04)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(0,0,0,0.16)');
    ctx.fillStyle = sheen;
    ctx.fill();

    // Borde dorado
    ctx.beginPath();
    ctx.arc(cx, cy, radius - 1, 0, 2 * Math.PI);
    ctx.lineWidth = 3;
    ctx.strokeStyle = themeData.css['--gold'] || '#D4AF37';
    ctx.stroke();
}

/**
 * ==========================================
 * MASCOTA
 * ==========================================
 */
let mascotQuotes = [
    "I clienti fedeli valgono oro!",
    "Sono verde, ma di premi me ne intendo.",
    "Non inseguire nuovi clienti, fai crescere chi c'è già!",
    "Gira la ruota, la fortuna è dalla tua parte."
];

function setupMascot() {
    const mascotImg = document.getElementById('mascot-img');
    const bubble = document.querySelector('.mascot-bubble');
    setTimeout(() => bubble && bubble.classList.add('show'), 2000);
    if (mascotImg) {
        mascotImg.addEventListener('click', () => {
            updateMascotText(mascotQuotes[Math.floor(Math.random() * mascotQuotes.length)]);
            mascotImg.style.transform = 'scale(1.1) translateY(-15px) rotate(5deg)';
            setTimeout(() => { mascotImg.style.transform = ''; }, 300);
        });
    }
}

function updateMascotText(text) {
    const textEl = document.getElementById('mascot-text');
    const bubble = document.querySelector('.mascot-bubble');
    if (bubble && textEl) {
        bubble.classList.remove('show');
        setTimeout(() => { textEl.innerText = text; bubble.classList.add('show'); }, 400);
    }
}

function updateMascotImage(imageName) {
    const img = document.getElementById('mascot-img');
    if (!img) return;
    img.style.transition = 'transform 0.25s ease-in';
    img.style.transform = 'perspective(400px) rotateY(90deg) scale(0.9)';
    setTimeout(() => {
        img.src = imageName;
        img.style.transition = 'none';
        img.style.transform = 'perspective(400px) rotateY(-90deg) scale(0.9)';
        requestAnimationFrame(() => requestAnimationFrame(() => {
            img.style.transition = 'transform 0.4s cubic-bezier(0.175,0.885,0.32,1.275)';
            img.style.transform = 'perspective(400px) rotateY(0deg) scale(1)';
        }));
    }, 250);
}

/**
 * ==========================================
 * TEMA Y DATOS
 * ==========================================
 */
function applyTheme() {
    const t = THEMES[CONFIG.theme] || THEMES['boutique'];
    
    // Apply base theme css variables
    for (const [k, v] of Object.entries(t.css)) {
        document.documentElement.style.setProperty(k, v);
    }
    
    // Override with custom colors if they exist in config
    const customColors = RAW_CFG.colors || RAW_CFG.business?.colors;
    if (customColors) {
        if (customColors.primary) {
            document.documentElement.style.setProperty('--gold', customColors.primary);
            document.documentElement.style.setProperty('--accent-primary', customColors.primary);
        }
        if (customColors.secondary) {
            document.documentElement.style.setProperty('--accent-secondary', customColors.secondary);
        }
        if (customColors.background) {
            document.documentElement.style.setProperty('--bg-main', customColors.background);
        }
        if (customColors.text) {
            document.documentElement.style.setProperty('--text-dark', customColors.text);
        }
        
        // Also override the wheel colors to match
        if (customColors.primary) {
            t.wheel.colors[0] = customColors.primary;
        }
        if (customColors.background) {
            t.wheel.colors[1] = customColors.background;
        }
    }
}

function populateData() {
    document.getElementById('dyn-logo-initial').innerText = CONFIG.businessLogo;
    document.getElementById('dyn-brand-name').innerText = CONFIG.businessName;
    document.getElementById('dyn-brand-subtitle').innerText = CONFIG.businessSubtitle;
    const consentEl = document.getElementById('dyn-consent-text');
    if (consentEl) consentEl.innerText = `Acconsento a ricevere novità e sconti esclusivi da ${CONFIG.businessName}.`;
}

/**
 * ==========================================
 * SONIDO
 * ==========================================
 */
function playTickSound(frequency = 800) {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain); gain.connect(audioCtx.destination);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(frequency / 4, audioCtx.currentTime + 0.04);
        gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
        osc.start(); osc.stop(audioCtx.currentTime + 0.05);
    } catch(e) {}
}

function playWinSound() {
    try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const now = audioCtx.currentTime;
        const notes = [
            {f:261.63,d:0.1},{f:329.63,d:0.1},{f:392.00,d:0.1},
            {f:523.25,d:0.15},{f:659.25,d:0.15},{f:783.99,d:0.15},{f:1046.50,d:0.65}
        ];
        let t = 0;
        notes.forEach(note => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            osc.connect(gain); gain.connect(audioCtx.destination);
            osc.type = 'sine';
            osc.frequency.setValueAtTime(note.f, now + t);
            gain.gain.setValueAtTime(0, now + t);
            gain.gain.linearRampToValueAtTime(0.2, now + t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + t + note.d);
            osc.start(now + t); osc.stop(now + t + note.d);
            t += note.d * 0.82;
        });
    } catch(e) {}
}

/**
 * ==========================================
 * PARTÍCULAS
 * ==========================================
 */
class Particle {
    constructor(x, y, color) {
        this.x = x; this.y = y;
        const angle = (Math.random() * 85 - 10) * (Math.PI / 180);
        const speed = Math.random() * 4.5 + 1.5;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed;
        this.radius = Math.random() * 2.2 + 0.8;
        this.alpha = 1;
        this.decay = Math.random() * 0.04 + 0.02;
        this.color = color;
    }
    update() { this.x += this.vx; this.y += this.vy; this.vy += 0.12; this.alpha -= this.decay; }
    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color; ctx.shadowBlur = 5;
        ctx.beginPath(); ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
    }
}

function spawnSparks() {
    const canvas = document.getElementById('wheelCanvas');
    const cx = canvas ? canvas.offsetWidth / 2 : 160;
    const accent = THEMES[CONFIG.theme].css['--accent-primary'] || '#D4AF37';
    const gold = THEMES[CONFIG.theme].css['--gold'] || '#D4AF37';
    for (let i = 0; i < Math.floor(Math.random() * 3) + 2; i++) {
        particles.push(new Particle(cx, 16, Math.random() > 0.4 ? accent : gold));
    }
}

function triggerTick(speed) {
    const now = performance.now();
    if (now - lastTickTime < 32) return;
    lastTickTime = now;
    playTickSound(400 + Math.min(speed * 35, 750));
    pointerAngle = Math.min(speed * 1.6, 26);
    spawnSparks();
}

/**
 * ==========================================
 * LOOP DE FÍSICA Y ANIMACIÓN DEL OVERLAY
 * ==========================================
 */
function updatePhysics() {
    const k = 0.22, damping = 0.74;
    pointerVelocity = (pointerVelocity + (-k * pointerAngle)) * damping;
    pointerAngle += pointerVelocity;

    const ptr = document.getElementById('dyn-pointer');
    if (ptr) ptr.style.transform = `rotate(${pointerAngle}deg)`;

    const overlay = document.getElementById('overlayCanvas');
    if (overlay && overlay.width > 0) {
        const dpr = window.devicePixelRatio || 1;
        const ctx = overlay.getContext('2d');
        const W = overlay.width / dpr;
        const H = overlay.height / dpr;
        ctx.clearRect(0, 0, W, H);

        const cx = W / 2, cy = H / 2;
        const rimR = cx - 3.5;

        if (isSpinning) ledOffset += 0.26; else ledOffset += 0.05;

        // Borde sombra
        ctx.beginPath(); ctx.arc(cx, cy, rimR, 0, Math.PI*2);
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();

        // LEDs
        const numLeds = 24, ledR = rimR - 3;
        const goldColor = THEMES[CONFIG.theme].css['--gold'] || '#D4AF37';
        for (let i = 0; i < numLeds; i++) {
            const a = (i * 360 / numLeds + currentRotation) * (Math.PI / 180);
            const x = cx + ledR * Math.cos(a), y = cy + ledR * Math.sin(a);
            ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2);
            if (Math.floor(i + ledOffset) % 3 === 0) {
                ctx.fillStyle = goldColor; ctx.shadowColor = goldColor; ctx.shadowBlur = 6;
            } else {
                ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.shadowBlur = 0;
            }
            ctx.fill(); ctx.shadowBlur = 0;
        }

        // Pegs
        const pegR = rimR - 14;
        for (let i = 0; i < 24; i++) {
            const a = (i * 360 / 24 + currentRotation) * (Math.PI / 180);
            const x = cx + pegR * Math.cos(a), y = cy + pegR * Math.sin(a);
            const hitting = Math.hypot(x - cx, y - (cy - pegR)) < 11;
            ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2);
            const g = ctx.createRadialGradient(x-0.8, y-0.8, 0.8, x, y, 3.5);
            if (hitting) {
                g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#ff3b30');
                ctx.shadowColor = '#ff3b30'; ctx.shadowBlur = 8;
            } else {
                g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, goldColor); g.addColorStop(1, '#8a6f27');
            }
            ctx.fillStyle = g; ctx.fill();
            if (hitting) ctx.shadowBlur = 0;
        }

        // Partículas
        for (let i = particles.length - 1; i >= 0; i--) {
            particles[i].update();
            if (particles[i].alpha <= 0) particles.splice(i, 1);
            else particles[i].draw(ctx);
        }
    }

    physicsRafId = requestAnimationFrame(updatePhysics);
}

function stopPhysics() {
    if (physicsRafId) cancelAnimationFrame(physicsRafId);
}

/**
 * ==========================================
 * SPIN
 * ==========================================
 */
function spinWheel() {
    if (isSpinning) return;

    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();

    if (CONFIG.enableAntiAbuse && localStorage.getItem('fidelup_played')) {
        alert('Hai già partecipato! Codice: ' + localStorage.getItem('fidelup_code'));
        return;
    }

    isSpinning = true;
    updateMascotText('Ooooh, vediamo cosa esce... 🤩');
    updateMascotImage('camaleon_girando.webp');
    document.getElementById('wheel-wrapper').classList.add('spinning');
    document.getElementById('spin-btn').disabled = true;

    const numSlices = CONFIG.prizes.length;
    const sliceAngle = 360 / numSlices;
    const targetSliceCenter = (CONFIG.winningPrizeIndex * sliceAngle) + (sliceAngle / 2);
    const targetRotation = (270 - targetSliceCenter + 360) % 360;
    const spins = 7 * 360;
    const maxOffset = sliceAngle / 2 - 4;
    const randomOffset = (Math.random() * maxOffset * 2) - maxOffset;
    const startRot = currentRotation;
    const endRot = startRot + spins + targetRotation + randomOffset;
    const duration = 6500;
    const startTime = performance.now();

    function ease(t) {
        if (t > 0.96) {
            const bp = (t - 0.96) / 0.04;
            return 1 + Math.sin(bp * Math.PI) * 0.001 * (1 - bp);
        }
        return 1 - Math.pow(1 - t, 4);
    }

    const canvas = document.getElementById('wheelCanvas');
    function animate(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const prev = currentRotation;
        currentRotation = startRot + (endRot - startRot) * ease(progress);
        canvas.style.transform = `rotate(${currentRotation}deg)`;

        const speed = currentRotation - prev;
        const peg = Math.floor(currentRotation / 15);
        if (peg !== lastPegCrossed) { lastPegCrossed = peg; if (speed > 0.05) triggerTick(speed); }

        if (progress < 1) {
            requestAnimationFrame(animate);
        } else {
            isSpinning = false;
            document.getElementById('wheel-wrapper').classList.remove('spinning');
            const won = CONFIG.prizes[CONFIG.winningPrizeIndex];
            const premium = won.isPremium || /gratis|premium/i.test(won.text);
            if (premium) triggerPremiumCelebration(); else triggerStandardCelebration();
            setTimeout(showPrizeState, 1800);
        }
    }
    requestAnimationFrame(animate);
}

/**
 * ==========================================
 * CELEBRACIÓN
 * ==========================================
 */
function triggerPremiumCelebration() {
    playWinSound();
    triggerPremiumConfetti();
    const card = document.querySelector('.glass-card');
    if (card) { card.classList.add('screen-shake'); setTimeout(() => card.classList.remove('screen-shake'), 550); }
}

function triggerStandardCelebration() {
    if (window.confetti) confetti({ particleCount: 80, spread: 70, origin: { y: 0.75 } });
}

function triggerPremiumConfetti() {
    if (!window.confetti) return;
    const end = Date.now() + 5000;
    function r(a,b) { return Math.random()*(b-a)+a; }
    const iv = setInterval(() => {
        if (Date.now() >= end) { clearInterval(iv); return; }
        const n = 45 * ((end - Date.now()) / 5000);
        confetti({ particleCount: n, spread: 360, startVelocity: 28, origin: { x: r(0.12,0.28), y: r(-0.1,0.1) }, colors: ['#FFD700','#FFA500','#FF4500','#FFFFFF'] });
        confetti({ particleCount: n, spread: 360, startVelocity: 28, origin: { x: r(0.72,0.88), y: r(-0.1,0.1) }, colors: ['#FFD700','#FFA500','#FF4500','#FFFFFF'] });
    }, 220);
    confetti({ particleCount: 110, spread: 60, origin: { x: 0, y: 0.95 }, angle: 45 });
    confetti({ particleCount: 110, spread: 60, origin: { x: 1, y: 0.95 }, angle: 135 });
}

/**
 * ==========================================
 * ESTADOS
 * ==========================================
 */
function showPrizeState() {
    document.getElementById('state-roulette').classList.replace('active', 'hidden');
    const won = CONFIG.prizes[CONFIG.winningPrizeIndex];

    setTimeout(() => {
        document.getElementById('state-form').classList.replace('hidden', 'active');
        document.getElementById('won-prize-text').innerText = won.text;
        updateMascotText('Complimenti! 🎉 Inserisci i tuoi dati per ricevere il premio!');
        updateMascotImage('camaleon_feliz.webp');
    }, 50);
}

async function handleFormSubmit(e) {
    e.preventDefault();
    const name = document.getElementById('input-name').value.trim();
    const cognome = document.getElementById('input-cognome').value.trim();
    const nascita = document.getElementById('input-nascita').value.trim();
    const email = document.getElementById('input-email').value.trim();
    const phone = document.getElementById('input-phone').value.trim();
    const won = CONFIG.prizes[CONFIG.winningPrizeIndex];
    const uniqueCode = `${CONFIG.couponPrefix}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Anti-abuso: persistir el código ANTES de mostrarlo al usuario
    if (CONFIG.enableAntiAbuse) {
        localStorage.setItem('fidelup_played', '1');
        localStorage.setItem('fidelup_code', uniqueCode);
    }

    const leadData = {
        name, cognome, data_nascita: nascita, email, phone,
        prize: won.text,
        code: uniqueCode,
        business: CONFIG.businessName,
        timestamp: new Date().toISOString()
    };

    let zapierStatus = 'Non configurato';
    if (CONFIG.zapierWebhook && CONFIG.zapierWebhook.startsWith('http')) {
        try {
            // Enviamos como form-data: compatible con no-cors Y Make lo parsea automaticamente
            const formData = new URLSearchParams({
                name:         leadData.name,
                cognome:      leadData.cognome,
                data_nascita: leadData.data_nascita,
                email:        leadData.email,
                phone:        leadData.phone,
                prize:        leadData.prize,
                code:         leadData.code,
                business:     leadData.business,
                timestamp:    leadData.timestamp
            });
            await fetch(CONFIG.zapierWebhook, {
                method: 'POST',
                mode: 'no-cors',
                body: formData
            });
            zapierStatus = '✅ Inviato';
        } catch (err) {
            console.warn('Make/Zapier error:', err);
            zapierStatus = '❌ Errore Rete';
        }
    }

    // Enviar a Google Sheets (con resiliencia y reintentos)
    if (CONFIG.googleSheetWebhook && !CONFIG.googleSheetWebhook.includes('INCOLLA_QUI')) {
        const sheetData = {
            meccanismo: 'ruleta_premios',
            nome: name,
            cognome: cognome,
            data_nascita: nascita,
            email: email,
            telefono: phone,
            premio: won.text,
            codice: uniqueCode,
            zapier_status: zapierStatus,
            business: CONFIG.businessName
        };
        
        let retries = 3;
        const sendSheet = async () => {
            while (retries > 0) {
                try {
                    await fetch(CONFIG.googleSheetWebhook, {
                        method: 'POST',
                        mode: 'no-cors',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(sheetData)
                    });
                    break;
                } catch(err) {
                    retries--;
                    console.warn(`[FidelUp] Google Sheets webhook error. Retries left: ${retries}`, err);
                    if (retries > 0) await new Promise(r => setTimeout(r, 1500));
                }
            }
        };
        sendSheet();
    }

    showSuccessState(name, email, won, uniqueCode);
}

function showSuccessState(name, email, won, uniqueCode) {
    document.getElementById('state-form').classList.replace('active', 'hidden');
    const isPremium = won.isPremium || /gratis|premium/i.test(won.text);

    setTimeout(() => {
        stopPhysics();
        document.getElementById('state-success').classList.replace('hidden', 'active');
        document.getElementById('success-title').innerText = `Bravo ${name}! 🏆`;
        document.getElementById('won-prize-final').innerText = won.text;
        document.getElementById('coupon-desc-display').innerText = `Codice: ${uniqueCode}\n\n${CONFIG.couponDescription}`;

        // Genera QR Code dinamico
        const qrImg = document.getElementById('ticket-qr-img');
        if (qrImg) {
            qrImg.src = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${uniqueCode}&bgcolor=ffffff&color=0a0a0a`;
            qrImg.style.display = 'block';
        }

        // La tarjeta se envía por email automáticamente via Apps Script (no hay botón de Wallet)
        const ticket = document.getElementById('success-ticket');
        if (isPremium && ticket) ticket.classList.add('premium-ticket');

        updateMascotText('Controlla la tua email: la carta fedeltà è in arrivo! 📧');
        updateMascotImage('camaleon_feliz.png');

        if (isPremium) triggerPremiumCelebration();
    }, 50);
}
