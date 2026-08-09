# 🚀 Guía de Escalabilidad: Multi-Negocio (White-Label)

¡Felicidades! El proyecto FidelUp ahora está estructurado como un sistema **Multi-Tenant (White-Label)**. 
Esto significa que **NUNCA MÁS tendrás que duplicar los archivos HTML, CSS o JS** para venderlo a un nuevo restaurante, barbería o boutique. 

Un solo código fuente maneja infinitos clientes.

## 🛠️ Cómo agregar un nuevo negocio en 4 pasos:

### Paso 1: Configurar su Base de Datos (Google Sheets)
Cada cliente debe tener sus datos separados por privacidad.
1. Haz una copia del Google Sheet actual.
2. Ve a **Extensiones > Apps Script**.
3. El archivo `google-apps-script.gs` lee sus credenciales **exclusivamente** desde
   `PropertiesService` (ver sección de seguridad más abajo). Configura allí:
   - `SHEET_ID`: El ID del nuevo Google Sheet.
   - `DASHBOARD_KEY`: Una contraseña única para este cliente (ej. `PIZZERIA2024`).
4. Dale a **Implementar > Nueva Implementación** y copia la URL web (`https://script.google.com/.../exec`).

### Paso 2: Registrar el negocio en `fidelup-config.js`
1. Abre el archivo `fidelup-config.js`.
2. Copia uno de los bloques de negocios existentes (ej. el bloque de `giovani`).
3. Pégalo abajo y cámbiale el `id` (por ejemplo, `id: 'pizzeria'`).
4. Personaliza los colores, premios y pega la **URL del Webhook (Apps Script)** obtenida en el Paso 1.

> **⚠️ Para negocios reales en producción:** no commitees su URL de webhook en el repo.
> Usa el patrón de archivo local descrito en la sección de seguridad.

### Paso 3: Entregar los enlaces al cliente
El sistema usa el parámetro `?negocio=ID` para saber qué colores y premios cargar.

Si alojas tu web en `https://mi-agencia.com/fidelup`, los enlaces para tu nuevo cliente serían:
- **Dashboard:** `https://mi-agencia.com/fidelup/dashboard.html?negocio=pizzeria`
- **Ruleta:** `https://mi-agencia.com/fidelup/index.html?negocio=pizzeria`
- **Club:** `https://mi-agencia.com/fidelup/cliente-di-fiducia.html?negocio=pizzeria`

### Paso 4: Login en el Dashboard
Cuando el dueño de la pizzería entre al Dashboard, verá su logo y colores. 
Debe ingresar la clave que configuraste en el Paso 1 (ej. `PIZZERIA2024`). 
¡Listo! Solo verá a sus propios clientes y sus propias estadísticas.

---

## 🎨 Personalización Automática
El sistema inyecta dinámicamente los estilos basándose en `fidelup-config.js`:
- `colors.primary`: Cambia todos los botones, bordes y el 50% de la ruleta.
- `category`: Carga la tipografía y estilo general (`barbershop`, `boutique`, `restaurant`).
- `mascotQuotes`: Textos personalizados del camaleón adaptados al negocio.

¡Con este sistema puedes vender a 100 clientes distintos alojando el proyecto una sola vez en un único servidor!

---

## 🔐 Seguridad y Gestión de Credenciales

> [!CAUTION]
> **ACCIÓN URGENTE REQUERIDA — Credenciales expuestas en historial de Git**
>
> Antes del commit que añade esta sección, el repositorio contenía credenciales reales:
> - `SHEET_ID` de Google Sheets hardcodeado en `google-apps-script.gs`
> - `LOOPY_API_KEY` de Loopy Loyalty hardcodeada en `google-apps-script.gs`
> - URL real del webhook de Apps Script (negocio Giovani) en `fidelup-config.js`
>
> **Borrarlas del archivo actual NO es suficiente.** Siguen siendo visibles en el historial
> de commits de GitHub. Debes rotarlas/regenerarlas:
>
> 1. **LOOPY_API_KEY** → Genera una clave nueva en el panel de Loopy Loyalty y **revoca la anterior** inmediatamente.
> 2. **URL del webhook de Apps Script** → Ve a `Implementar → Administrar implementaciones`, crea una nueva implementación y **elimina la anterior** desde ese mismo panel. La URL nueva será diferente.
> 3. **SHEET_ID** → No es un secreto criptográfico, pero si tu hoja es privada, revisa sus permisos de compartir en Google Drive.

---

### Configurar credenciales en Google Apps Script (PropertiesService)

El archivo `google-apps-script.gs` **no tiene valores hardcodeados**. Lee las
claves desde `PropertiesService`, que las almacena cifradas en los servidores de Google,
fuera del código versionado.

**Cómo configurarlas:**

1. Abre tu proyecto en [script.google.com](https://script.google.com).
2. Ve a **Configuración del proyecto** (ícono de engranaje ⚙️).
3. Sección **Propiedades del script** → **Agregar propiedad**.
4. Añade estas claves:

| Propiedad | Descripción | Obligatoria |
|---|---|---|
| `SHEET_ID` | ID de tu Google Sheet (parte de la URL entre `/d/` y `/edit`) | ✅ Sí |
| `LOOPY_API_KEY` | Clave de API de Loopy Loyalty (regenerada) | ✅ Sí |
| `LOOPY_CAMPAIGN_ID` | ID de campaña de Loopy | Solo si usas Loopy |
| `DASHBOARD_KEY` | Contraseña del dashboard de este negocio | No (default: FIDELUP2024) |

5. Guarda y ve a **Implementar → Administrar implementaciones → Actualizar**.

> ⚠️ **Nunca pongas valores reales directamente en el código `.gs`** — ese archivo se sube al repo público.

---

### Manejar webhooks de negocios reales sin versionarlos

El archivo `fidelup-config.js` del repo contiene **solo placeholders** en el
campo `googleSheets` de los negocios. Para producción, tienes dos opciones:

#### Opción A: Archivo local (recomendada para desarrollo)

Crea **`fidelup-config.local.js`** (ya está en `.gitignore`, nunca se commitea)
con los bloques que sobreescriben los webhooks:

```js
// fidelup-config.local.js  ← está en .gitignore, NO aparece en el repo
// Debe cargarse DESPUÉS de fidelup-config.js en el HTML

window.FIDELUP_BUSINESSES.giovani.webhooks.googleSheets =
    'https://script.google.com/macros/s/TU_URL_REAL_AQUI/exec';
```

Y añadir en los HTML, justo después del `<script src="fidelup-config.js">`:
```html
<!-- Solo en producción local; este archivo no existe en el repo -->
<script src="fidelup-config.local.js" onerror="void(0)"></script>
```

#### Opción B: Panel de administración (recomendada para producción)

El Panel Admin (`/admin.html`) puede escribir la URL real directamente en
`fidelup-config.js` **del servidor**, sin que ese cambio se commitee.
El archivo del servidor y el del repo son cosas distintas.
