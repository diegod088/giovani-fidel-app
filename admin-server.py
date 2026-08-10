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
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, 'public')
CONFIG_FILE = os.path.join(PUBLIC_DIR, 'fidelup-config.js')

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

# ── Webhook Maestro (opcional — si no se define, se deja el placeholder) ────────
# Configura con: export FIDELUP_MASTER_WEBHOOK='https://script.google.com/...'
FIDELUP_MASTER_WEBHOOK = os.environ.get('FIDELUP_MASTER_WEBHOOK', '')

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


# ── Helpers de seguridad ──────────────────────────────────────────────────────

def js(value: str) -> str:
    """
    Serializa un string Python como literal JavaScript seguro.

    Usa json.dumps() que produce comillas dobles con escaping completo
    (barras invertidas, comillas dobles internas, caracteres de control).
    Ningún valor de usuario puede romper el contexto de string JS.

    Ejemplo:
        js("test'}; alert(1); //")  →  '"test\'\'}; alert(1); //"'
        En JS resultante:  name: "test'}; alert(1); //"
        → las comillas simples son inocuas dentro de un string con comillas dobles.
    """
    return json.dumps(str(value), ensure_ascii=False)


# Patrón que detecta intentos de inyección HTML/JS en campos de texto.
_INJECTION_RE = re.compile(
    r'<[a-z/!]'              # etiquetas HTML: <script, </div, <!—
    r'|javascript:'           # pseudo-protocolo
    r'|on\w+\s*='             # atributos de eventos inline: onclick=
    r"|\'\s*[}\];)]",         # cierre de string JS: '}  '];  )
    re.IGNORECASE
)

# Longitud máxima permitida para campos de texto libre
_MAX_FIELD_LEN = 300
_MAX_ID_LEN    = 40


def validate_input(data: dict) -> str | None:
    """
    Valida los campos del formulario antes de escribir en disco.
    Devuelve None si todo está bien, o un string con el mensaje de error.
    """
    biz_id = data.get('id', '')

    # — ID: solo minúsculas, números y guiones; sin espacios; longitud razonable —
    if not re.fullmatch(r'[a-z0-9-]{1,' + str(_MAX_ID_LEN) + r'}', biz_id):
        return (
            f"ID inválido: '{biz_id}'. "
            f"Solo se permiten letras minúsculas, números y guiones (máx. {_MAX_ID_LEN} chars)."
        )

    # — Campos de texto libre: longitud y ausencia de inyección —
    text_fields = [
        ('name',             data.get('name', '')),
        ('subtitle',         data.get('subtitle', '')),
        ('logo',             data.get('logo', '')),
        ('dashboardKey',     data.get('dashboardKey', '')),
        ('webhook',          data.get('webhook', '')),
        ('couponPrefix',     data.get('couponPrefix', '')),
        ('offertaCodePrefix',data.get('offertaCodePrefix', '')),
        ('offertaPrizeName', data.get('offertaPrizeName', '')),
        ('offertaPrizeDesc', data.get('offertaPrizeDesc', '')),
    ]

    for prize in data.get('prizes', []):
        text_fields.append(('prize.text', prize.get('text', '')))

    for benefit in (data.get('clubBenefits') or data.get('benefits', [])):
        text_fields.append(('benefit', benefit))

    for quote in data.get('mascotQuotes', []):
        text_fields.append(('mascotQuote', quote))

    for field_name, value in text_fields:
        value = str(value)
        if len(value) > _MAX_FIELD_LEN:
            return f"El campo '{field_name}' supera el límite de {_MAX_FIELD_LEN} caracteres."
        if _INJECTION_RE.search(value):
            return (
                f"El campo '{field_name}' contiene caracteres no permitidos. "
                "No se admiten etiquetas HTML, atributos de evento ni secuencias de escape JS."
            )

    return None  # todo OK


# ──────────────────────────────────────────────────────────────────────────────

def read_businesses():
    """Legge fidelup-config.js e estrae le attività registrate."""
    with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
        content = f.read()

    biz_block = re.search(r'window\.FIDELUP_BUSINESSES\s*=\s*(\{.+?\n\};)', content, re.DOTALL)
    if not biz_block:
        return []

    block_text = biz_block.group(1)

    keys = re.findall(r'\n    ([a-zA-Z0-9_-]+):\s*\{', block_text)
    businesses = []

    for k in keys:
        pattern = r'\b' + re.escape(k) + r':\s*\{(.*?)(?=\n\s*[a-zA-Z0-9_-]+:\s*\{|\n\};)'
        m = re.search(pattern, block_text, re.DOTALL)
        chunk = m.group(1) if m else ""

        id_m = re.search(r'id:\s*[\'"]([^\'"]+)[\'"]', chunk)
        name_m = re.search(r'name:\s*[\'"]([^\'"]+)[\'"]', chunk)
        cat_m = re.search(r'category:\s*[\'"]([^\'"]+)[\'"]', chunk)

        biz_id = id_m.group(1) if id_m else k
        biz_name = name_m.group(1) if name_m else k
        biz_cat = cat_m.group(1) if cat_m else 'general'

        businesses.append({
            'key':      k,
            'id':       biz_id,
            'name':     biz_name,
            'category': biz_cat,
        })

    return businesses


def add_business(data):
    """
    Aggiunge una nuova attività direttamente a fidelup-config.js.

    Todos los strings de usuario se serializan con js() (= json.dumps()),
    que produce comillas dobles con escaping completo. Ningún valor de
    formulario puede romper el contexto de string JavaScript.
    """
    # — Validación de input antes de tocar el disco —
    validation_error = validate_input(data)
    if validation_error:
        return {'success': False, 'error': validation_error}

    with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
        content = f.read()

    biz_id = data['id'].strip().lower()

    # Detectar duplicado (acepta comillas simples o dobles para compatibilidad)
    if re.search(r'[\'"]' + re.escape(biz_id) + r'[\'"]', content):
        return {'success': False, 'error': f"L'attività '{biz_id}' esiste già nella configurazione."}

    # — Webhook: usar el Maestro si no se proporciona uno específico —
    webhook_url = data.get('webhook', '').strip() or FIDELUP_MASTER_WEBHOOK or 'INCOLLA_QUI_URL_GOOGLE_APPS_SCRIPT_MASTER'
    features = data.get('features', {'ruleta': True, 'offerta': True, 'club': True})
    features_str = (
        f"ruleta: {'true' if features.get('ruleta') else 'false'}, "
        f"offerta: {'true' if features.get('offerta') else 'false'}, "
        f"club: {'true' if features.get('club') else 'false'}"
    )

    # — Parse premi: cada text se serializa con js() —
    prizes_raw = data.get('prizes', [])
    prizes_lines = []
    for p in prizes_raw:
        text_js = js(p.get('text', '').strip())
        if p.get('isPremium', False):
            prizes_lines.append(f"                {{ text: {text_js}, isPremium: true }}")
        else:
            prizes_lines.append(f"                {{ text: {text_js} }}")
    prizes_str = ',\n'.join(prizes_lines)

    # — Parse benefits —
    benefits = (
        data.get('clubBenefits')
        or data.get('benefits', ['Sconti esclusivi', 'Appuntamenti prioritari', 'Promozioni riservate'])
    )
    benefits_str = ', '.join(js(b) for b in benefits)

    # — Parse mascot quotes —
    quotes = data.get('mascotQuotes', [
        'Benvenuto nel nostro programma fedeltà! \U0001f389',
        'Gira la ruota e vinci premi incredibili! \U0001f381',
        'Grazie per la tua fedeltà! \u2b50',
    ])
    quotes_str = ',\n'.join(f"            {js(q)}" for q in quotes)

    # — Color fields: validar que sean hex válidos; si no, usar default —
    def safe_color(val, default):
        v = str(val).strip()
        return v if re.fullmatch(r'#[0-9a-fA-F]{3,8}', v) else default

    new_block = f"""
    // ──────────────────────────────────────────────────
    // NEGOCIO: {data['name'].upper()}
    // URL del cliente: index.html?negocio={biz_id}
    // Dashboard:       dashboard.html?negocio={biz_id}
    // ──────────────────────────────────────────────────
    {biz_id}: {{
        // — Identità dell'attività —
        id: {js(biz_id)},
        name: {js(data['name'])},
        subtitle: {js(data.get('subtitle', 'PROGRAMMA FEDELTÀ'))},
        logo: {js(data.get('logo', biz_id[0].upper()))},
        category: {js(data.get('category', 'barbershop'))},

        // — Accesso al Dashboard —
        dashboardKey: {js(data.get('dashboardKey', biz_id.upper() + '2024'))},

        // — Colori dell'attività —
        colors: {{
            primary: {js(safe_color(data.get('colorPrimary', ''), '#D4AF37'))},
            secondary: {js(safe_color(data.get('colorSecondary', ''), '#b8891a'))},
            background: {js(safe_color(data.get('colorBackground', ''), '#FDFBF9'))},
            text: {js(safe_color(data.get('colorText', ''), '#1E1A17'))}
        }},

        // — Servizi Attivi —
        features: {{ {features_str} }},

        // — Webhook (Maestro Global — no requiere configuración por negocio) —
        webhooks: {{
            googleSheets: {js(webhook_url)}
        }},

        // — Ruota: premi —
        ruleta: {{
            prizes: [
{prizes_str}
            ],
            winningPrizeIndex: 1,
            couponPrefix: {js(data.get('couponPrefix', biz_id.upper()))},
            couponDescription: "Mostra questo codice per riscattare il tuo premio.",
            enableAntiAbuse: true
        }},

        // — Offerta di Benvenuto —
        offerta: {{
            prizeName: {js(data.get('offertaPrizeName', 'Regalo di Benvenuto'))},
            prizeDescription: {js(data.get('offertaPrizeDesc', 'Valido per 30 giorni.'))},
            codePrefix: {js(data.get('offertaCodePrefix', 'BENVENUTO'))}
        }},

        // — Club Fedeltà —
        club: {{
            memberPrefix: {js(data.get('memberPrefix', data.get('logo', biz_id[:2].upper())))},
            benefits: [{benefits_str}]
        }},

        // — Mascotte (messaggi di benvenuto) —
        mascotQuotes: [
{quotes_str}
        ]
    }},"""

    marker = "    // ──────────────────────────────────────────────────\n    // ➕ AGGIUNGERE NUOVO NEGOCIO"
    
    if marker in content:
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
        # ── Strip query strings (cache busting) ──────────────────────────────
        path = self.path.split('?')[0]

        # ── Defensa en profundidad: Bloquear paths inseguros ──────────────────
        if '..' in path or '/.' in path:
            self.send_error(403, "Access denied: dotfiles and directory traversals are blocked.")
            return

        if path == '/api/businesses':
            businesses = read_businesses()
            self._send_json({'success': True, 'businesses': businesses})
        elif path == '/api/session':
            session_token = _get_session_cookie(self.headers)
            self._send_json({'authenticated': _is_valid_session(session_token)})
        elif path == '/api/webhook-url':
            url = FIDELUP_MASTER_WEBHOOK
            if not url:
                try:
                    with open(CONFIG_FILE, 'r', encoding='utf-8') as f:
                        m = re.search(r"window\.FIDELUP_MASTER_WEBHOOK\s*=\s*['\"]([^'\"]+)['\"]", f.read())
                        if m and m.group(1) != 'INCOLLA_QUI_URL_GOOGLE_APPS_SCRIPT_MASTER':
                            url = m.group(1)
                except Exception:
                    pass
            self._send_json({'success': True, 'url': url or ''})
        else:
            # Serve static files with no-cache headers
            original_path = self.path
            self.path = path  # remove query string before serving
            # We hook send_response to inject no-cache headers
            self._serve_static()
            self.path = original_path

    def _serve_static(self):
        """Serve a static file with no-cache headers."""
        import os as _os
        # Resolve file path
        file_path = self.translate_path(self.path)
        if _os.path.isdir(file_path):
            # Let parent handle directory listing
            super().do_GET()
            return
        try:
            with open(file_path, 'rb') as f:
                content = f.read()
        except FileNotFoundError:
            self.send_error(404, "File not found")
            return
        except PermissionError:
            self.send_error(403, "Access denied")
            return

        import mimetypes
        ctype, _ = mimetypes.guess_type(file_path)
        if not ctype:
            ctype = 'application/octet-stream'

        self.send_response(200)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(content)))
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        self.send_header('Pragma', 'no-cache')
        self.send_header('Expires', '0')
        self.end_headers()
        self.wfile.write(content)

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

        try:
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
            elif self.path == '/api/test-webhook':
                import urllib.request
                import urllib.error
                url = data.get('url', '').strip()
                if not url.startswith('https://script.google.com/'):
                    self._send_json({'success': False, 'error': "L'URL deve iniziare con https://script.google.com/"})
                    return
                try:
                    req = urllib.request.Request(url, headers={'User-Agent': 'FidelUp Admin'})
                    with urllib.request.urlopen(req, timeout=8) as response:
                        if response.status == 200:
                            self._send_json({'success': True, 'message': '✅ Webhook connesso e funzionante!'})
                        else:
                            self._send_json({'success': False, 'error': f'Codice inatteso: {response.status}'})
                except urllib.error.URLError as e:
                    self._send_json({'success': False, 'error': f'Errore di connessione: {str(e.reason)}'})
                except Exception as e:
                    self._send_json({'success': False, 'error': f'Errore imprevisto: {str(e)}'})
            else:
                self._send_json({'success': False, 'error': 'Endpoint non trovato'}, 404)
        except Exception as e:
            self._send_json({'success': False, 'error': f'Errore interno del server: {str(e)}'}, 500)

    def _send_json(self, data, status=200):
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self._cors_headers()
        self.end_headers()
        self.wfile.write(json.dumps(data, ensure_ascii=False).encode('utf-8'))

    def log_message(self, format, *args):
        print(f"  [{self.log_date_time_string()}] {format % args}")


class ReusableTCPServer(socketserver.TCPServer):
    allow_reuse_address = True


if __name__ == '__main__':
    os.chdir(PUBLIC_DIR)

    with ReusableTCPServer(("", PORT), AdminHandler) as httpd:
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
