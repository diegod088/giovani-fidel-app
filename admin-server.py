#!/usr/bin/env python3
"""
FidelUp Admin Server — Backend per gestione automatica attività.
Serve file statici + API REST per CRUD attività in fidelup-config.js
"""

import http.server
import json
import os
import re
import secrets
import socketserver
import time

PORT = 8081
CONFIG_FILE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'fidelup-config.js')

# ── Seguridad: fail-fast si no hay token definido ─────────────────────────────
FIDELUP_ADMIN_TOKEN = os.environ.get('FIDELUP_ADMIN_TOKEN')
if not FIDELUP_ADMIN_TOKEN:
    raise SystemExit(
        "\n[ERROR] La variable de entorno FIDELUP_ADMIN_TOKEN no está definida.\n"
        "  Ejemplo: export FIDELUP_ADMIN_TOKEN='$(openssl rand -hex 32)'\n"
        "  El servidor no arranca sin ella para evitar credenciales por defecto inseguras.\n"
    )

# Admin username (puede sobreescribirse con FIDELUP_ADMIN_USER)
FIDELUP_ADMIN_USER = os.environ.get('FIDELUP_ADMIN_USER', 'admin')

# ── Sesiones en memoria {token: expires_at} ───────────────────────────────────
SESSION_TTL = 8 * 3600  # 8 horas
_sessions: dict = {}  # { session_token: expires_at_unix }


def _create_session() -> str:
    """Genera un token de sesión aleatorio y lo guarda en memoria."""
    _purge_expired_sessions()
    token = secrets.token_hex(32)
    _sessions[token] = time.time() + SESSION_TTL
    return token


def _is_valid_session(token: str) -> bool:
    """Devuelve True si el token de sesión existe y no ha expirado."""
    expires_at = _sessions.get(token)
    if not expires_at:
        return False
    if time.time() > expires_at:
        _sessions.pop(token, None)
        return False
    return True


def _revoke_session(token: str) -> None:
    """Invalida un token de sesión."""
    _sessions.pop(token, None)


def _purge_expired_sessions() -> None:
    """Limpia sesiones expiradas para no acumular memoria."""
    now = time.time()
    expired = [t for t, exp in _sessions.items() if now > exp]
    for t in expired:
        del _sessions[t]


def _get_session_cookie(headers) -> str:
    """Extrae el valor de la cookie 'session' de las cabeceras HTTP."""
    cookie_header = headers.get('Cookie', '')
    for part in cookie_header.split(';'):
        part = part.strip()
        if part.startswith('session='):
            return part[len('session='):]
    return ''


def read_businesses():
    """Legge fidelup-config.js e estrae le attività registrate."""
    with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
        content = f.read()

    businesses = []
    biz_block = re.search(r'window\.FIDELUP_BUSINESSES\s*=\s*\{(.+?)\n\};', content, re.DOTALL)
    if not biz_block:
        return []
    
    block_text = biz_block.group(1)
    
    biz_pattern = re.finditer(
        r"(\w+):\s*\{\s*"
        r"(?:[^}]*?)"
        r"id:\s*'([^']+)'\s*,"
        r"\s*name:\s*'([^']+)'\s*,"
        r"(?:[^}]*?)"
        r"category:\s*'([^']+)'",
        block_text, re.DOTALL
    )
    
    for match in biz_pattern:
        businesses.append({
            'key': match.group(1),
            'id': match.group(2),
            'name': match.group(3),
            'category': match.group(4)
        })
    
    return businesses


def add_business(data):
    """Aggiunge una nuova attività direttamente a fidelup-config.js"""
    with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
        content = f.read()
    
    biz_id = data['id'].strip().lower()
    
    if f"'{biz_id}'" in content:
        return {'success': False, 'error': f"L'attività '{biz_id}' esiste già nella configurazione."}
    
    # Parse features
    features = data.get('features', {'ruleta': True, 'offerta': True, 'club': True})
    features_str = f"ruleta: {'true' if features.get('ruleta') else 'false'}, offerta: {'true' if features.get('offerta') else 'false'}, club: {'true' if features.get('club') else 'false'}"

    # Parse premi
    prizes_raw = data.get('prizes', [])
    prizes_lines = []
    for p in prizes_raw:
        text = p.get('text', '').strip()
        is_premium = p.get('isPremium', False)
        if is_premium:
            prizes_lines.append(f"                {{ text: '{text}', isPremium: true }}")
        else:
            prizes_lines.append(f"                {{ text: '{text}' }}")
    prizes_str = ',\n'.join(prizes_lines)

    # Parse benefits
    benefits = data.get('clubBenefits') or data.get('benefits', ['Sconti esclusivi', 'Appuntamenti prioritari', 'Promozioni riservate'])
    benefits_str = ', '.join([f"'{b}'" for b in benefits])

    # Parse mascot quotes
    quotes = data.get('mascotQuotes', [
        'Benvenuto nel nostro programma fedeltà! 🎉',
        'Gira la ruota e vinci premi incredibili! 🎁',
        'Grazie per la tua fedeltà! ⭐'
    ])
    quotes_str = ',\n'.join([f"            '{q}'" for q in quotes])

    new_block = f"""
    // ──────────────────────────────────────────────────
    // NEGOCIO: {data['name'].upper()}
    // URL del cliente: index.html?negocio={biz_id}
    // Dashboard:       dashboard.html?negocio={biz_id}
    // ──────────────────────────────────────────────────
    {biz_id}: {{
        // — Identità dell'attività —
        id: '{biz_id}',
        name: '{data['name']}',
        subtitle: '{data.get('subtitle', 'PROGRAMMA FEDELTÀ')}',
        logo: '{data.get('logo', biz_id[0].upper())}',
        category: '{data.get('category', 'barbershop')}',
        
        // — Accesso al Dashboard —
        dashboardKey: '{data.get('dashboardKey', biz_id.upper() + '2024')}',

        // — Colori dell'attività —
        colors: {{
            primary: '{data.get('colorPrimary', '#D4AF37')}',
            secondary: '{data.get('colorSecondary', '#b8891a')}',
            background: '{data.get('colorBackground', '#FDFBF9')}',
            text: '{data.get('colorText', '#1E1A17')}'
        }},

        // — Servizi Attivi —
        features: {{ {features_str} }},

        // — Webhook (Google Apps Script) —
        webhooks: {{
            googleSheets: '{data.get('webhook', 'INCOLLA_QUI_URL_GOOGLE_APPS_SCRIPT')}'
        }},

        // — Ruota: premi —
        ruleta: {{
            prizes: [
{prizes_str}
            ],
            winningPrizeIndex: 1,
            couponPrefix: '{data.get('couponPrefix', biz_id.upper())}',
            couponDescription: 'Mostra questo codice per riscattare il tuo premio.',
            enableAntiAbuse: true
        }},

        // — Offerta di Benvenuto —
        offerta: {{
            prizeName: '{data.get('offertaPrizeName', 'Regalo di Benvenuto')}',
            prizeDescription: '{data.get('offertaPrizeDesc', 'Valido per 30 giorni.')}',
            codePrefix: '{data.get('offertaCodePrefix', 'BENVENUTO')}'
        }},

        // — Club Fedeltà —
        club: {{
            memberPrefix: '{data.get('memberPrefix', data.get('logo', biz_id[:2].upper()))}',
            benefits: [{benefits_str}]
        }},

        // — Mascotte (messaggi di benvenuto) —
        mascotQuotes: [
{quotes_str}
        ]
    }},"""

    marker = "    // ──────────────────────────────────────────────────\n    // ➕ AGGIUNGERE NUOVO NEGOCIO"
    
    if marker in content:
        import re
        content = re.sub(r'\}\s*(' + re.escape(marker) + r')', r'},\n\n    \1', content)
        content = content.replace(marker, new_block.strip() + '\n\n' + marker)
    else:
        closing = content.rfind('\n};')
        if closing != -1:
            content = content[:closing] + ',' + new_block + '\n' + content[closing:]
        else:
            return {'success': False, 'error': 'Impossibile trovare dove inserire l\'attività in fidelup-config.js'}

    with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
        f.write(content)

    return {
        'success': True,
        'message': f"✅ Attività '{data['name']}' aggiunta con successo.",
        'urls': {
            'cliente': f'index.html?negocio={biz_id}' if features.get('ruleta') else None,
            'dashboard': f'dashboard.html?negocio={biz_id}',
            'offerta': f'offerta-di-benvenuto.html?negocio={biz_id}' if features.get('offerta') else None,
            'club': f'cliente-di-fiducia.html?negocio={biz_id}' if features.get('club') else None
        }
    }


def delete_business(biz_id):
    """Elimina un'attività da fidelup-config.js"""
    with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
        content = f.read()
    
    pattern = (
        r'\n\s*// ──────────────────────────────────────────────────\n'
        r'\s*// NEGOCIO: [^\n]*\n'
        r'\s*// URL del cliente: index\.html\?negocio=' + re.escape(biz_id) + r'\n'
        r'\s*// Dashboard:[^\n]*\n'
        r'\s*// ──────────────────────────────────────────────────\n'
        r'\s*' + re.escape(biz_id) + r': \{.*?\n    \},?(?=\n\s*// ──────────────────────────────────────────────────|\n\};)'
    )
    
    new_content = re.sub(pattern, '', content, flags=re.DOTALL)
    
    if new_content == content:
        return {'success': False, 'error': f"Attività '{biz_id}' non trovata."}
    
    with open(CONFIG_FILE, 'w', encoding='utf-8') as f:
        f.write(new_content)
    
    return {'success': True, 'message': f"🗑️ Attività '{biz_id}' eliminata con successo."}


class AdminHandler(http.server.SimpleHTTPRequestHandler):
    """Handler personalizzato con API REST."""

    # ── Cabeceras CORS comunes ────────────────────────────────────────────────
    def _cors_headers(self):
        self.send_header('Access-Control-Allow-Origin', 'http://localhost:8081')
        self.send_header('Access-Control-Allow-Credentials', 'true')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Vary', 'Origin')

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors_headers()
        self.end_headers()

    def do_GET(self):
        if self.path == '/api/businesses':
            # Lectura pública: no requiere sesión (solo muestra IDs/nombres)
            businesses = read_businesses()
            self._send_json({'success': True, 'businesses': businesses})
        elif self.path == '/api/session':
            # El frontend puede consultar si hay sesión activa
            session_token = _get_session_cookie(self.headers)
            self._send_json({'authenticated': _is_valid_session(session_token)})
        else:
            super().do_GET()

    def do_POST(self):
        content_length = int(self.headers.get('Content-Length', 0))
        body = self.rfile.read(content_length).decode('utf-8')

        # ── Endpoint público: login ───────────────────────────────────────────
        if self.path == '/api/login':
            try:
                data = json.loads(body) if body else {}
            except json.JSONDecodeError:
                self._send_json({'success': False, 'error': 'JSON non valido'}, 400)
                return

            username = data.get('username', '')
            password = data.get('password', '')

            # Comparación segura en tiempo constante para evitar timing attacks
            user_ok = secrets.compare_digest(username, FIDELUP_ADMIN_USER)
            pass_ok = secrets.compare_digest(password, FIDELUP_ADMIN_TOKEN)

            if user_ok and pass_ok:
                session_token = _create_session()
                self.send_response(200)
                self.send_header('Content-Type', 'application/json')
                self.send_header(
                    'Set-Cookie',
                    f'session={session_token}; HttpOnly; SameSite=Strict; Path=/; Max-Age={SESSION_TTL}'
                )
                self._cors_headers()
                self.end_headers()
                self.wfile.write(json.dumps({'success': True}).encode('utf-8'))
            else:
                self._send_json({'success': False, 'error': 'Credenziali non valide'}, 401)
            return

        # ── Endpoint público: logout ──────────────────────────────────────────
        if self.path == '/api/logout':
            session_token = _get_session_cookie(self.headers)
            _revoke_session(session_token)
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header(
                'Set-Cookie',
                'session=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'
            )
            self._cors_headers()
            self.end_headers()
            self.wfile.write(json.dumps({'success': True}).encode('utf-8'))
            return

        # ── Rutas protegidas: verificar sesión ────────────────────────────────
        session_token = _get_session_cookie(self.headers)
        if not _is_valid_session(session_token):
            self._send_json({'success': False, 'error': 'Non autorizzato. Effettua il login.'}, 401)
            return

        try:
            data = json.loads(body) if body else {}
        except json.JSONDecodeError:
            self._send_json({'success': False, 'error': 'JSON non valido'}, 400)
            return

        if self.path == '/api/businesses/add':
            result = add_business(data)
            self._send_json(result)
        elif self.path == '/api/businesses/update':
            biz_id = data.get('id', '')
            delete_business(biz_id)  # Removemos el viejo
            result = add_business(data)  # Insertamos el nuevo
            result['message'] = f"🔄 Attività '{data['name']}' aggiornata con successo."
            self._send_json(result)
        elif self.path == '/api/businesses/delete':
            biz_id = data.get('id', '')
            result = delete_business(biz_id)
            self._send_json(result)
        else:
            self._send_json({'success': False, 'error': 'Endpoint non trovato'}, 404)

    def _send_json(self, data, status=200):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self._cors_headers()
        self.end_headers()
        self.wfile.write(json.dumps(data, ensure_ascii=False).encode('utf-8'))

    def log_message(self, format, *args):
        print(f"  [{self.log_date_time_string()}] {format % args}")


if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))

    with socketserver.TCPServer(("", PORT), AdminHandler) as httpd:
        print(f"""
╔══════════════════════════════════════════════════╗
║         🚀 FidelUp Admin Server                  ║
║──────────────────────────────────────────────────║
║  Pannello: http://localhost:{PORT}/admin.html     ║
║  API:      http://localhost:{PORT}/api/businesses  ║
║  Usuario:  {FIDELUP_ADMIN_USER:<38}║
║  Sesión:   cookie HttpOnly · TTL {SESSION_TTL // 3600}h             ║
╚══════════════════════════════════════════════════╝
""")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\n👋 Server fermato.")
