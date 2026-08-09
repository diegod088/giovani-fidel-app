# 🚀 Guía de Escalabilidad: Multi-Negocio (White-Label)

¡Felicidades! El proyecto FidelUp ahora está estructurado como un sistema **Multi-Tenant (White-Label)**. 
Esto significa que **NUNCA MÁS tendrás que duplicar los archivos HTML, CSS o JS** para venderlo a un nuevo restaurante, barbería o boutique. 

Un solo código fuente maneja infinitos clientes.

## 🛠️ Cómo agregar un nuevo negocio en 4 pasos:

### Paso 1: Configurar su Base de Datos (Google Sheets)
Cada cliente debe tener sus datos separados por privacidad.
1. Haz una copia del Google Sheet actual.
2. Ve a **Extensiones > Apps Script**.
3. Cambia la constante `CONFIG` al inicio del archivo `google-apps-script.gs` con los datos del nuevo cliente:
   - `SHEET_ID`: El ID del nuevo Google Sheet.
   - `DASHBOARD_AUTH.BUSINESS_KEY`: Una contraseña única para este cliente (ej. `PIZZERIA2024`).
   - `DASHBOARD_AUTH.BUSINESS_NAME`: El nombre del cliente.
4. Dale a **Implementar > Nueva Implementación** y copia la URL web (`https://script.google.com/.../exec`).

### Paso 2: Registrar el negocio en `fidelup-config.js`
1. Abre el archivo `fidelup-config.js`.
2. Copia uno de los bloques de negocios existentes (ej. el bloque de `giovani`).
3. Pégalo abajo y cámbiale el `id` (por ejemplo, `id: 'pizzeria'`).
4. Personaliza los colores, premios y pega la **URL del Webhook (Apps Script)** obtenida en el Paso 1.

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
