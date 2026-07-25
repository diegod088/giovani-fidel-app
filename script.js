/**
 * ==========================================
 * EL MOTOR DE TEMAS DE FIDELUP (THEME ENGINE)
 * ==========================================
 * Para crear un cliente nuevo, tu socio SOLO necesita 
 * editar este objeto CONFIG. Nada de HTML ni CSS.
 */

const THEMES = {
    boutique: {
        css: {
            '--bg-main': '#FDFBF9', '--card-bg': 'rgba(255, 255, 255, 0.85)',
            '--accent-primary': '#E8A7A1', '--accent-secondary': '#D38C8C',
            '--text-dark': '#1E1A17', '--text-light': '#7A726D',
            '--gold': '#D4AF37', '--input-bg': 'rgba(255,255,255,0.6)',
            '--input-border': 'rgba(0,0,0,0.08)', '--ticket-bg': '#ffffff', '--ticket-border': '#eeeeee'
        },
        wheel: { colors: ['#F7E6E5', '#FFFFFF'], text: '#4A3B32' }
    },
    barbershop: {
        css: {
            '--bg-main': '#111111', '--card-bg': 'rgba(30, 30, 30, 0.85)',
            '--accent-primary': '#D4AF37', '--accent-secondary': '#B5952F',
            '--text-dark': '#FFFFFF', '--text-light': '#AAAAAA',
            '--gold': '#D4AF37', '--input-bg': 'rgba(0,0,0,0.4)',
            '--input-border': 'rgba(255,255,255,0.1)', '--ticket-bg': '#1a1a1a', '--ticket-border': '#333333'
        },
        wheel: { colors: ['#222222', '#111111'], text: '#D4AF37' }
    },
    restaurant: {
        css: {
            '--bg-main': '#FFF5F0', '--card-bg': 'rgba(255, 255, 255, 0.95)',
            '--accent-primary': '#E63946', '--accent-secondary': '#D62828',
            '--text-dark': '#1D3557', '--text-light': '#457B9D',
            '--gold': '#F4A261', '--input-bg': 'rgba(0,0,0,0.03)',
            '--input-border': 'rgba(0,0,0,0.1)', '--ticket-bg': '#ffffff', '--ticket-border': '#f1f1f1'
        },
        wheel: { colors: ['#FFE8D6', '#FFFFFF'], text: '#1D3557' }
    }
};

const CONFIG = {
    // 1. ELIGE EL TEMA AQUI ('boutique', 'barbershop', 'restaurant')
    theme: 'barbershop', 

    // 2. DATOS DEL CLIENTE
    businessName: "Gatsby Barber",
    businessSubtitle: "PREMIUM GROOMING",
    businessLogo: "G",

    // 3. ZAPIER WEBHOOK
    zapierWebhook: "https://hooks.zapier.com/hooks/catch/...",

    // 4. PREMIOS (número par recomendado)
    prizes: [
        { text: "10% Descuento" },
        { text: "Corte Gratis", isPremium: true },
        { text: "10% Descuento" },
        { text: "Corte Gratis", isPremium: true },
        { text: "10% Descuento" },
        { text: "Corte Gratis", isPremium: true },
        { text: "10% Descuento" },
        { text: "Corte Gratis", isPremium: true }
    ],
    
    // REGLA LEGAL: Índice del premio que siempre gana (0 a 7)
    winningPrizeIndex: 1,

    // 5. CUPÓN FINAL
    couponPrefix: "GATSBY",
    couponDescription: "Muestra este código en caja en tu próxima visita."
};


/**
 * ==========================================
 * LÓGICA CORE (NO TOCAR)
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

document.addEventListener("DOMContentLoaded", () => {
    applyTheme();
    populateData();
    drawWheel();
    
    // Setup overlay canvas size and scale
    const overlay = document.getElementById('overlayCanvas');
    if (overlay) {
        const dpr = window.devicePixelRatio || 1;
        overlay.width = 320 * dpr;
        overlay.height = 320 * dpr;
        const ctx = overlay.getContext('2d');
        ctx.scale(dpr, dpr);
    }
    
    // Start continuous spring physics, blinking lights, and particle loop
    requestAnimationFrame(updatePhysics);
    
    document.getElementById('spin-btn').addEventListener('click', spinWheel);
    document.getElementById('lead-form').addEventListener('submit', handleFormSubmit);
});

function applyTheme() {
    const themeData = THEMES[CONFIG.theme];
    if (!themeData) return;
    
    // Inyectar variables CSS
    for (const [key, value] of Object.entries(themeData.css)) {
        document.documentElement.style.setProperty(key, value);
    }
}

function populateData() {
    document.getElementById('dyn-logo-initial').innerText = CONFIG.businessLogo;
    document.getElementById('dyn-brand-name').innerText = CONFIG.businessName;
    document.getElementById('dyn-brand-subtitle').innerText = CONFIG.businessSubtitle;
    document.getElementById('dyn-consent-text').innerText = `Acepto recibir noticias y descuentos exclusivos de ${CONFIG.businessName}. (Puedes darte de baja en cualquier momento)`;
}

function drawWheel() {
    const canvas = document.getElementById('wheelCanvas');
    const ctx = canvas.getContext('2d');
    const numSlices = CONFIG.prizes.length;
    const sliceAngle = (2 * Math.PI) / numSlices;
    const themeData = THEMES[CONFIG.theme];
    
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const width = rect.width || canvas.width;
    const height = rect.height || canvas.height;
    
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = width / 2 - 4; // leave 4px for border spacing

    ctx.clearRect(0, 0, width, height);

    // Helper to adjust color brightness for 3D gradient shadows
    function adjustColorBrightness(hex, percent) {
        let R = parseInt(hex.substring(1, 3), 16);
        let G = parseInt(hex.substring(3, 5), 16);
        let B = parseInt(hex.substring(5, 7), 16);

        R = parseInt(R * (100 + percent) / 100);
        G = parseInt(G * (100 + percent) / 100);
        B = parseInt(B * (100 + percent) / 100);

        R = (R < 255) ? R : 255;
        G = (G < 255) ? G : 255;
        B = (B < 255) ? B : 255;

        R = (R > 0) ? R : 0;
        G = (G > 0) ? G : 0;
        B = (B > 0) ? B : 0;

        const rHex = R.toString(16).padStart(2, '0');
        const gHex = G.toString(16).padStart(2, '0');
        const bHex = B.toString(16).padStart(2, '0');

        return `#${rHex}${gHex}${bHex}`;
    }

    for (let i = 0; i < numSlices; i++) {
        const startAngle = i * sliceAngle;
        const endAngle = (i + 1) * sliceAngle;

        ctx.beginPath();
        ctx.moveTo(centerX, centerY);
        ctx.arc(centerX, centerY, radius, startAngle, endAngle);
        
        // Alternar colores con un gradiente lineal hacia el exterior para volumen 3D
        const color1 = themeData.wheel.colors[i % themeData.wheel.colors.length];
        const color2 = adjustColorBrightness(color1, -25);
        
        const angleMid = startAngle + sliceAngle / 2;
        const grad = ctx.createLinearGradient(
            centerX, centerY, 
            centerX + radius * Math.cos(angleMid), 
            centerY + radius * Math.sin(angleMid)
        );
        grad.addColorStop(0, color1);
        grad.addColorStop(0.7, color1);
        grad.addColorStop(1, color2);
        
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "rgba(214, 175, 55, 0.25)";
        ctx.stroke();

        ctx.save();
        ctx.translate(centerX, centerY);
        ctx.rotate(angleMid);
        ctx.textAlign = "right";
        ctx.textBaseline = "middle";
        
        const isPremium = CONFIG.prizes[i].isPremium;
        if (isPremium) {
            ctx.fillStyle = themeData.css['--gold'] || '#D4AF37';
            ctx.font = "800 13px 'Playfair Display', serif";
            ctx.fillText("⭐ " + CONFIG.prizes[i].text, radius - 20, 0);
        } else {
            ctx.fillStyle = themeData.wheel.text;
            ctx.font = "600 11.5px Inter, sans-serif";
            ctx.fillText(CONFIG.prizes[i].text, radius - 20, 0);
        }
        ctx.restore();
    }

    // Glossy sheen overlay (semi-transparent glassmorphism shine)
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
    const sheen = ctx.createLinearGradient(0, 0, 0, height);
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.16)');
    sheen.addColorStop(0.4, 'rgba(255, 255, 255, 0.04)');
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0)');
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.16)');
    ctx.fillStyle = sheen;
    ctx.fill();

    // Golden outer border ring
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius - 1, 0, 2 * Math.PI);
    ctx.lineWidth = 3;
    ctx.strokeStyle = themeData.css['--gold'] || '#D4AF37';
    ctx.stroke();
}

function playTickSound(frequency = 800) {
    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(frequency, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(frequency / 4, audioCtx.currentTime + 0.04);
        
        gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.04);
        
        osc.start();
        osc.stop(audioCtx.currentTime + 0.05);
    } catch (e) {
        // Safe fail if blocked
    }
}

function playWinSound() {
    try {
        if (!audioCtx) {
            audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (audioCtx.state === 'suspended') {
            audioCtx.resume();
        }
        
        const now = audioCtx.currentTime;
        const notes = [
            { f: 261.63, d: 0.1 },  // C4
            { f: 329.63, d: 0.1 },  // E4
            { f: 392.00, d: 0.1 },  // G4
            { f: 523.25, d: 0.15 }, // C5
            { f: 659.25, d: 0.15 }, // E5
            { f: 783.99, d: 0.15 }, // G5
            { f: 1046.50, d: 0.65 } // C6 (long winner note)
        ];
        
        let timeOffset = 0;
        notes.forEach(note => {
            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();
            
            osc.connect(gain);
            gain.connect(audioCtx.destination);
            
            osc.type = 'sine';
            osc.frequency.setValueAtTime(note.f, now + timeOffset);
            osc.frequency.linearRampToValueAtTime(note.f * 1.03, now + timeOffset + note.d);
            
            gain.gain.setValueAtTime(0, now + timeOffset);
            gain.gain.linearRampToValueAtTime(0.2, now + timeOffset + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, now + timeOffset + note.d);
            
            osc.start(now + timeOffset);
            osc.stop(now + timeOffset + note.d);
            
            timeOffset += note.d * 0.82;
        });
    } catch(e) {
        console.warn("Could not play win melody:", e);
    }
}

class Particle {
    constructor(x, y, color) {
        this.x = x;
        this.y = y;
        
        // Physics details to shoot right/downwards following clockwise momentum
        const angle = (Math.random() * 85 - 10) * (Math.PI / 180); // -10 to 75 deg
        const speed = Math.random() * 4.5 + 1.5;
        this.vx = Math.cos(angle) * speed;
        this.vy = Math.sin(angle) * speed; 
        
        this.radius = Math.random() * 2.2 + 0.8;
        this.alpha = 1;
        this.decay = Math.random() * 0.04 + 0.02;
        this.color = color;
    }
    
    update() {
        this.x += this.vx;
        this.y += this.vy;
        this.vy += 0.12; // Gravity pull
        this.alpha -= this.decay;
    }
    
    draw(ctx) {
        ctx.save();
        ctx.globalAlpha = this.alpha;
        ctx.fillStyle = this.color;
        ctx.shadowColor = this.color;
        ctx.shadowBlur = 5;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
}

function spawnSparks() {
    const accentColor = THEMES[CONFIG.theme].css['--accent-primary'] || '#D4AF37';
    const goldColor = THEMES[CONFIG.theme].css['--gold'] || '#D4AF37';
    const numSparks = Math.floor(Math.random() * 3) + 2;
    for (let i = 0; i < numSparks; i++) {
        const color = Math.random() > 0.4 ? accentColor : goldColor;
        particles.push(new Particle(160, 16, color));
    }
}

function triggerTick(speed) {
    const now = performance.now();
    if (now - lastTickTime < 32) return; // Prevent messy audio overlap
    lastTickTime = now;
    
    // Pitch goes up with velocity (like a clicking plastic tab)
    const frequency = 400 + Math.min(speed * 35, 750);
    playTickSound(frequency);
    
    // Push the physical pointer
    pointerAngle = Math.min(speed * 1.6, 26);
    
    // Spawn spark particles!
    spawnSparks();
}

function updatePhysics() {
    // 1. Spring physics for the pointer
    const k = 0.22;
    const damping = 0.74;
    const force = -k * pointerAngle;
    pointerVelocity = (pointerVelocity + force) * damping;
    pointerAngle += pointerVelocity;
    
    const pointerEl = document.getElementById('dyn-pointer');
    if (pointerEl) {
        pointerEl.style.transform = `rotate(${pointerAngle}deg)`;
    }
    
    // 2. Animate and draw overlay elements
    const overlay = document.getElementById('overlayCanvas');
    if (overlay) {
        const ctx = overlay.getContext('2d');
        ctx.clearRect(0, 0, 320, 320);
        
        const centerX = 160;
        const centerY = 160;
        
        // Blink speed changes based on spin state
        if (isSpinning) {
            ledOffset += 0.26;
        } else {
            ledOffset += 0.05;
        }
        
        // A. Draw outer thin rim shadow boundary
        ctx.beginPath();
        ctx.arc(centerX, centerY, 156.5, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.stroke();
        
        // B. Draw blinking lightbulbs
        const numLeds = 24;
        const ledRadius = 153;
        for (let i = 0; i < numLeds; i++) {
            const angle = (i * 360 / numLeds + currentRotation) * (Math.PI / 180);
            const x = centerX + ledRadius * Math.cos(angle);
            const y = centerY + ledRadius * Math.sin(angle);
            
            ctx.beginPath();
            ctx.arc(x, y, 2.5, 0, Math.PI * 2);
            
            const isLit = (Math.floor(i + ledOffset) % 3 === 0);
            const goldColor = THEMES[CONFIG.theme].css['--gold'] || '#D4AF37';
            
            if (isLit) {
                ctx.fillStyle = goldColor;
                ctx.shadowColor = goldColor;
                ctx.shadowBlur = 6;
            } else {
                ctx.fillStyle = 'rgba(255,255,255,0.15)';
                ctx.shadowBlur = 0;
            }
            ctx.fill();
            ctx.shadowBlur = 0;
        }
        
        // C. Draw 3D glowing pegs
        const pegRadius = 142;
        for (let i = 0; i < 24; i++) {
            const angle = (i * 360 / 24 + currentRotation) * (Math.PI / 180);
            const x = centerX + pegRadius * Math.cos(angle);
            const y = centerY + pegRadius * Math.sin(angle);
            
            const distToTip = Math.hypot(x - 160, y - (160 - pegRadius));
            const isHittingPointer = distToTip < 11;
            
            ctx.beginPath();
            ctx.arc(x, y, 3.5, 0, Math.PI * 2);
            
            const grad = ctx.createRadialGradient(x - 0.8, y - 0.8, 0.8, x, y, 3.5);
            if (isHittingPointer) {
                grad.addColorStop(0, '#ffffff');
                grad.addColorStop(1, '#ff3b30');
                ctx.shadowColor = '#ff3b30';
                ctx.shadowBlur = 8;
            } else {
                grad.addColorStop(0, '#ffffff');
                grad.addColorStop(0.3, THEMES[CONFIG.theme].css['--gold'] || '#D4AF37');
                grad.addColorStop(1, '#8a6f27');
                ctx.shadowBlur = 0;
            }
            
            ctx.fillStyle = grad;
            ctx.fill();
            if (isHittingPointer) ctx.shadowBlur = 0;
        }
        
        // D. Draw and update sparks
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.update();
            if (p.alpha <= 0) {
                particles.splice(i, 1);
            } else {
                p.draw(ctx);
            }
        }
    }
    
    requestAnimationFrame(updatePhysics);
}

function spinWheel() {
    if (isSpinning) return;

    // Unlock Web Audio Context
    if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
    } else if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }

    if (localStorage.getItem('fidelup_played')) {
        alert("¡Ya has participado en esta promoción! Tu código: " + localStorage.getItem('fidelup_code'));
        return;
    }

    isSpinning = true;
    
    // Add pulsing states to buttons and wrappers
    document.getElementById('wheel-wrapper').classList.add('spinning');
    document.getElementById('spin-btn').disabled = true;

    const numSlices = CONFIG.prizes.length;
    const sliceAngle = 360 / numSlices;
    
    const targetSliceCenter = (CONFIG.winningPrizeIndex * sliceAngle) + (sliceAngle / 2);
    const targetRotation = (270 - targetSliceCenter + 360) % 360;
    
    const spins = 7 * 360; 
    const maxOffset = (sliceAngle / 2) - 4;
    const randomOffset = (Math.random() * (maxOffset * 2)) - maxOffset;

    const startRotation = currentRotation;
    const endRotation = startRotation + spins + targetRotation + randomOffset;
    
    const duration = 6500; // 6.5 seconds
    const startTime = performance.now();
    
    // Custom cubic easeOut function with a tiny rebound at the end
    function customEase(t) {
        if (t > 0.96) {
            const bounceProgress = (t - 0.96) / 0.04;
            const bounceDepth = 0.001; // subtle bounce settling
            return 1 + Math.sin(bounceProgress * Math.PI) * bounceDepth * (1 - bounceProgress);
        }
        return 1 - Math.pow(1 - t, 4); // easeOutQuart
    }

    const canvas = document.getElementById('wheelCanvas');
    
    function animate(now) {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        const easedProgress = customEase(progress);
        const previousRotation = currentRotation;
        currentRotation = startRotation + (endRotation - startRotation) * easedProgress;
        
        canvas.style.transform = `rotate(${currentRotation}deg)`;
        
        const speed = currentRotation - previousRotation;
        const pegInterval = 15;
        const currentPegCrossed = Math.floor(currentRotation / pegInterval);
        
        if (currentPegCrossed !== lastPegCrossed) {
            lastPegCrossed = currentPegCrossed;
            if (speed > 0.05) {
                triggerTick(speed);
            }
        }
        
        if (progress < 1) {
            requestAnimationFrame(animate);
        } else {
            isSpinning = false;
            document.getElementById('wheel-wrapper').classList.remove('spinning');
            
            const wonPrize = CONFIG.prizes[CONFIG.winningPrizeIndex];
            const isPremium = wonPrize.isPremium || wonPrize.text.toLowerCase().includes('gratis') || wonPrize.text.toLowerCase().includes('premium');
            
            if (isPremium) {
                triggerPremiumCelebration();
            } else {
                triggerStandardCelebration();
            }

            setTimeout(() => {
                showFormState();
            }, 1800); 
        }
    }
    
    requestAnimationFrame(animate);
}

function triggerPremiumCelebration() {
    // 1. Victory arcade sound fanfare
    playWinSound();
    
    // 2. High density multi-stage fireworks confetti
    triggerPremiumConfetti();
    
    // 3. Shake the container card on win impact
    const glassCard = document.querySelector('.glass-card');
    if (glassCard) {
        glassCard.classList.add('screen-shake');
        setTimeout(() => {
            glassCard.classList.remove('screen-shake');
        }, 550);
    }
}

function triggerStandardCelebration() {
    if (window.confetti) {
        confetti({ 
            particleCount: 80, 
            spread: 70, 
            origin: { y: 0.75 }, 
            colors: [THEMES[CONFIG.theme].css['--accent-primary'], THEMES[CONFIG.theme].css['--accent-secondary']] 
        });
    }
}

function triggerPremiumConfetti() {
    if (!window.confetti) return;
    
    const duration = 5 * 1000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 28, spread: 360, ticks: 60, zIndex: 100 };

    function randomInRange(min, max) {
        return Math.random() * (max - min) + min;
    }

    const interval = setInterval(function() {
        const timeLeft = animationEnd - Date.now();

        if (timeLeft <= 0) {
            return clearInterval(interval);
        }

        const particleCount = 45 * (timeLeft / duration);
        confetti(Object.assign({}, defaults, { 
            particleCount, 
            origin: { x: randomInRange(0.12, 0.28), y: Math.random() - 0.2 },
            colors: ['#FFD700', '#FFA500', '#FF4500', '#FFFFFF']
        }));
        confetti(Object.assign({}, defaults, { 
            particleCount, 
            origin: { x: randomInRange(0.72, 0.88), y: Math.random() - 0.2 },
            colors: ['#FFD700', '#FFA500', '#FF4500', '#FFFFFF']
        }));
    }, 220);
    
    // Big launch from left/right bottom corners
    confetti({
        particleCount: 110,
        spread: 60,
        origin: { x: 0, y: 0.95 },
        angle: 45,
        colors: ['#FFD700', '#FF007F', '#00F2FE', '#FFFFFF']
    });
    confetti({
        particleCount: 110,
        spread: 60,
        origin: { x: 1, y: 0.95 },
        angle: 135,
        colors: ['#FFD700', '#FF007F', '#00F2FE', '#FFFFFF']
    });
}

function showFormState() {
    document.getElementById('state-roulette').classList.replace('active', 'hidden');
    
    const wonPrize = CONFIG.prizes[CONFIG.winningPrizeIndex];
    const isPremium = wonPrize.isPremium || wonPrize.text.toLowerCase().includes('gratis') || wonPrize.text.toLowerCase().includes('premium');
    
    setTimeout(() => {
        document.getElementById('state-form').classList.replace('hidden', 'active');
        document.getElementById('won-prize-text').innerText = wonPrize.text;
        
        const wonCard = document.getElementById('won-prize-card');
        const badge = document.getElementById('premium-badge-container');
        
        if (isPremium) {
            if (wonCard) wonCard.classList.add('premium-win-card');
            if (badge) badge.classList.remove('hidden');
        } else {
            if (wonCard) wonCard.classList.remove('premium-win-card');
            if (badge) badge.classList.add('hidden');
        }
    }, 50);
}

function handleFormSubmit(e) {
    e.preventDefault();
    
    const name = document.getElementById('input-name').value;
    const email = document.getElementById('input-email').value;
    const phone = document.getElementById('input-phone').value;
    const consent = document.getElementById('consent').checked;
    
    const randomNum = Math.floor(1000 + Math.random() * 9000);
    const uniqueCode = `${CONFIG.couponPrefix}-${randomNum}`;
    const wonPrize = CONFIG.prizes[CONFIG.winningPrizeIndex].text;
    
    localStorage.setItem('fidelup_played', 'true');
    localStorage.setItem('fidelup_code', uniqueCode);

    const leadData = {
        name,
        email,
        phone,
        consent,
        prize: wonPrize,
        code: uniqueCode,
        business: CONFIG.businessName,
        timestamp: new Date().toISOString()
    };

    console.log('Lead capturado:', leadData);

    // Enviar al webhook de Zapier si está configurado
    if (CONFIG.zapierWebhook && !CONFIG.zapierWebhook.includes('...')) {
        fetch(CONFIG.zapierWebhook, {
            method: 'POST',
            mode: 'no-cors',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(leadData)
        })
        .then(() => console.log('Datos enviados correctamente a Zapier'))
        .catch(err => console.error('Error al enviar a Zapier:', err));
    }

    showSuccessState(uniqueCode);
}

function showSuccessState(code) {
    document.getElementById('state-form').classList.replace('active', 'hidden');
    
    const wonPrize = CONFIG.prizes[CONFIG.winningPrizeIndex];
    const isPremium = wonPrize.isPremium || wonPrize.text.toLowerCase().includes('gratis') || wonPrize.text.toLowerCase().includes('premium');
    
    setTimeout(() => {
        document.getElementById('state-success').classList.replace('hidden', 'active');
        document.getElementById('coupon-code-display').innerText = code;
        document.getElementById('coupon-desc-display').innerText = CONFIG.couponDescription;
        
        const successTicket = document.getElementById('success-ticket');
        const successTitle = document.getElementById('success-title');
        
        if (isPremium) {
            if (successTicket) successTicket.classList.add('premium-ticket');
            if (successTitle) successTitle.innerText = "🏆 ¡Premio Premium Desbloqueado! 🏆";
            
            // Continuous sparkling golden confetti rain
            if (window.confetti) {
                const colors = ['#FFD700', '#B5952F', '#FFFFFF'];
                const duration = 4 * 1000;
                const end = Date.now() + duration;

                (function frame() {
                    confetti({ particleCount: 3, angle: 60, spread: 55, origin: { x: 0, y: 0.8 }, colors: colors });
                    confetti({ particleCount: 3, angle: 120, spread: 55, origin: { x: 1, y: 0.8 }, colors: colors });
                    if (Date.now() < end) requestAnimationFrame(frame);
                }());
            }
        } else {
            if (successTicket) successTicket.classList.remove('premium-ticket');
            if (successTitle) successTitle.innerText = "¡Premio Desbloqueado!";
            
            if (window.confetti) {
                const colors = [THEMES[CONFIG.theme].css['--accent-primary'], THEMES[CONFIG.theme].css['--accent-secondary']];
                const duration = 2 * 1000;
                const end = Date.now() + duration;

                (function frame() {
                    confetti({ particleCount: 2, angle: 60, spread: 55, origin: { x: 0, y: 0.8 }, colors: colors });
                    confetti({ particleCount: 2, angle: 120, spread: 55, origin: { x: 1, y: 0.8 }, colors: colors });
                    if (Date.now() < end) requestAnimationFrame(frame);
                }());
            }
        }
    }, 50);
}
