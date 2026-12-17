# Plan Técnico — Spec 009: Panel de Administración y Super Administración de Panelios

Basado en: `specs/009-panel-administracion/spec.md` (`Estado: aprobada`).
Stack del proyecto: Next.js 15 (App Router, runtime Node.js), React 19, TypeScript 5.7, CSS modular por funcionalidad (`Platino & Aqua Volt`), `lucide-react`, Vitest + Testing Library + jsdom.

---

## 1. Archivos y responsabilidades

### 1.1 Dominio y funciones puras (`src/lib/`)

| Archivo | Responsabilidad | RF / RNF / CL cubiertos |
|---|---|---|
| `src/lib/admin-types.ts` | Tipos compartidos y constantes cerradas: `AdminRole` (`"Super Admin" \| "Admin"`), `AdminAccountStatus` (`"Activo" \| "Suspendido"`), `LeadStatus` (`"Nuevo" \| "Contactado" \| "Visita técnica" \| "Cerrado" \| "Descartado"`), `LEAD_STATUSES`, `NormalizedQuote`, `QuoteFilters`, `DashboardStats`, `PricingConfig`, `EditableUtilityTariffs`, `PlatformSwitches`, `PlatformConfig`, `PublicAdminAccount`, `AuditEntry`, `AdminBackupPayload`. | RF-13, RF-15 a RF-31 |
| `src/lib/admin-quotes-logic.ts` | Funciones puras para normalizar registros nuevos y heredados de `data/cotizaciones.json`, mapear estados antiguos, extraer coordenadas válidas, normalizar techos/distribuidoras, filtrar cotizaciones (folio, nombre, teléfono, correo, comuna, dirección + selectores), calcular los 4 KPIs y los 4 gráficos (excluyendo `Descartado` del pipeline/ticket y usando denominadores válidos `> 0`) y generar CSV UTF-8 con BOM de 18 columnas con neutralización de fórmulas. | RF-15, RF-16, RF-17, RF-18, RF-21, RF-22, CL-3, CL-4, CL-8 |
| `src/lib/admin-config-logic.ts` | Constantes `DEFAULT_PLATFORM_CONFIG` (precios base + tarifas Nov 2026), validación numérica de precios y tarifas, derivación automática de `"Sin conexión"` (compra = `Enel`, inyección = `0`), y resolución pura del acceso público (`resolvePublicSiteAccess(pathname, config)`). | RF-26, RF-27, RF-28, RF-29, CL-5, CL-6 |
| `src/lib/admin-auth-logic.ts` | Funciones puras de autenticación y gobierno de cuentas: `SESSION_IDLE_TIMEOUT_MS` (8 h), normalización/validación de correos, validación de alta de cuentas (contraseña `>= 8`, rol estrictamente `Admin \| Super Admin`, unicidad), cálculo de expiración con `now: Date`, reglas de protección de titular/propia/último `Super Admin`, sanitización de cuentas (sin hashes ni salts), iniciales de avatar y recorte de auditoría (`>= 200` entradas, tope 500). | RF-5, RF-8, RF-9, RF-10, RF-23, RF-25, RF-30, RF-31, RNF-2 |
| `src/lib/cotizador-logic.ts` *(extensión retrocompatible)* | Acepta parámetro opcional `runtimePricing?: CotizadorRuntimePricing` en `computeQuote` y `tariffs?: Readonly<Record<UtilityKey, UtilityTariff>>` en `getActiveTariff`, manteniendo valores por defecto idénticos cuando no se pasan (0 roturas en pruebas existentes). | RF-26, RF-28 |
| `src/lib/navbar-logic.ts` *(extensión acotada)* | Agrega `NAVBAR_LOGIN_ITEM` (`{ key: "ingresar", label: "Ingresar", href: "/ingresar" }`) y función pura `shouldShowAdminLoginInNavbar(pathname)` que retorna `true` exclusivamente cuando `normalizePathname(pathname) === "/"`. | RF-1 |

### 1.2 Persistencia atómica y seguridad en servidor Node.js (`src/lib/server/`)

| Archivo | Responsabilidad | RF / RNF / CL cubiertos |
|---|---|---|
| `src/lib/server/admin-storage.ts` | Lectura y escritura atómica (`writeFile` a temporal + `rename`, con `PANELIOS_DATA_DIR` configurable para aislamiento en pruebas) sobre `data/cotizaciones.json`, `data/admin-accounts.json`, `data/admin-sessions.json`, `data/admin-platform.json` y `data/admin-audit.json`. Helper `appendAuditEntry(actor, action, now)` garantizando orden inverso y conservación de al menos `200` eventos (límite 500). | RF-17, RF-20, RF-21, RF-27, RF-29, RF-31, RNF-5 |
| `src/lib/server/admin-auth.ts` | Hashing y verificación de contraseñas con `node:crypto` (`scryptSync` + salt aleatorio de 16 bytes + `timingSafeEqual`), siembra segura de cuentas iniciales según `NODE_ENV` y variables de entorno (`PANELIOS_SUPERADMIN_*`, `PANELIOS_ADMIN_*`, fail-closed en producción si faltan credenciales), manejo de cookie `HttpOnly` `panelios_admin_session`, almacén de sesiones con expiración por inactividad de 8 h (inyectable `now: Date`), `getCurrentAdminSession(now)`, `requireAdminSession(role?, now)`, `destroyCurrentSession(now)` e `invalidateSessionsForAccount(accountId)`. | RF-3, RF-4, RF-5, RF-8, RF-9, RF-10, RF-11, RF-12, RF-25, RNF-2, CL-1, CL-2, CL-9 |

### 1.3 Endpoints REST (`src/app/api/`)

| Ruta | Métodos y protección | RF / CL cubiertos |
|---|---|---|
| `src/app/api/admin/auth/login/route.ts` | `POST` público: valida credenciales sin enumeración de correos (`"Correo o contraseña incorrectos"`), devuelve aviso de cuenta suspendida solo ante coincidencia exacta de cuenta `Suspendido`, bloquea en producción sin credenciales configuradas (`503`), crea sesión + cookie `HttpOnly` + auditoría. | RF-8, RF-9, RF-10, RF-11, RNF-2 |
| `src/app/api/admin/auth/logout/route.ts` | `POST`: invalida sesión en servidor, limpia cookie y registra auditoría. | RF-12 |
| `src/app/api/admin/auth/me/route.ts` | `GET`: verifica sesión activa vigente y devuelve `{ authenticated, user }`. | RF-3, RF-6, RF-11, CL-9 |
| `src/app/api/cotizaciones/route.ts` *(actualizado)* | `GET` protegido (`Admin \| Super Admin`, `401` sin sesión): devuelve cotizaciones normalizadas + 5 estados oficiales. `POST` público: lee configuración vigente en vivo; rechaza con `503` si `!cotizadorActive \|\| maintenanceMode`; recalcula/guarda con `status: "Nuevo"` y folio `PNL-`. | RF-4, RF-17, RF-28, RF-29, CL-1, CL-6, CL-7 |
| `src/app/api/admin/cotizaciones/[id]/route.ts` | `PATCH` (`Admin \| Super Admin`): valida y actualiza `status` (5 estados) y/o `notes` (campo único), persiste atómicamente y registra auditoría. | RF-20, RF-21, CL-10 |
| `src/app/api/admin/cotizaciones/export/route.ts` | `GET` (`Admin \| Super Admin`): aplica filtros de query (`q`, `system`, `roof`, `status`), si hay `0` resultados responde `409` con mensaje determinista `"No hay cotizaciones para exportar con los filtros actuales"`, si hay `>= 1` responde `text/csv; charset=utf-8` con BOM + `Content-Disposition: attachment` y registra auditoría. | RF-22, CL-3, CL-8 |
| `src/app/api/admin/accounts/route.ts` | `GET`, `POST` (solo `Super Admin`, `401` sin sesión, `403` si `Admin`): lista cuentas sanitizadas y crea cuenta `Admin \| Super Admin` con hash `scrypt` + auditoría. | RF-5, RF-23, RF-24, CL-2, CL-5 |
| `src/app/api/admin/accounts/[id]/route.ts` | `PATCH`, `DELETE` (solo `Super Admin`): suspende/reactiva o revoca definitivamente aplicando `canModifyAccountStatusOrRevoke`, invalida sesiones activas de la cuenta afectada y registra auditoría. | RF-5, RF-24, RF-25, CL-2, CL-9 |
| `src/app/api/platform-config/route.ts` | `GET` público (`Cache-Control: no-store`): devuelve únicamente la configuración pública vigente (`pricing`, `tariffs`, `switches`), sin secretos, cuentas ni cotizaciones. | RF-28, RF-29 |
| `src/app/api/admin/platform-config/route.ts` | `GET`, `PUT` (solo `Super Admin`): actualiza precios/tarifas (con validación estricta), restaura valores por defecto (`action: "restore-defaults"`) o conmuta interruptores globales; registra auditoría. | RF-5, RF-26, RF-27, RF-29, CL-2, CL-5 |
| `src/app/api/admin/audit/route.ts` | `GET` (solo `Super Admin`): devuelve historial cronológico inverso (`>= 200` eventos). | RF-5, RF-31, CL-2 |
| `src/app/api/admin/backup/route.ts` | `GET` (solo `Super Admin`): genera descarga JSON con marca de tiempo (`config`, `accounts` sanitizadas sin contraseñas/hashes/salts, `quotes`, `audit`) y registra auditoría. | RF-5, RF-30, RNF-2, CL-2 |

### 1.4 Rutas de página y componentes de interfaz (`src/app/` y `src/components/`)

| Archivo | Responsabilidad | RF / RNF / CL cubiertos |
|---|---|---|
| `src/app/layout.tsx` *(actualizado)* | Server Component dinámico (`export const dynamic = "force-dynamic"`): lee `getPlatformConfig().switches.maintenanceMode` en Node.js y envuelve `{children}` con `<MaintenanceGate initialMaintenanceMode={maintenanceMode}>` dentro de `PageTransitionProvider`. | RF-29, CL-6 |
| `src/components/MaintenanceGate.tsx` + `src/components/MaintenanceScreen.tsx` + `src/components/maintenance-screen.css` | Compuerta global que usa `usePathname()` y `resolvePublicSiteAccess` para pausar todas las rutas públicas cuando `maintenanceMode === true` (renderizando `<MaintenanceScreen />` con Logo Helios 3A `#0b1526` y paleta Platino & Aqua Volt incluso en SSR sin parpadeo), dejando siempre abiertas `/ingresar`, `/administrador*` y `/admin*`. | RF-29, RNF-1, RNF-4, CL-6 |
| `src/components/Navbar.tsx` + `src/components/navbar.css` *(actualizados)* | Renderiza el enlace `"Ingresar"` (`/ingresar`) exclusivamente cuando `shouldShowAdminLoginInNavbar(pathname)` es `true` (`/`): junto a `"Cotizar"` en `.nav-actions` en `> 860 px` (oculto en barra en `<= 860 px`) y dentro de `.mobile-drawer` en `<= 860 px`, adaptado a las 3 superficies (`hero-overlay`, `dark-surface`, `light-surface`). | RF-1, RNF-1, RNF-3, RNF-4 |
| `src/app/cotizador/page.tsx` + `src/components/CotizadorInteractivo.tsx` *(actualizados)* | `page.tsx` (`force-dynamic`) lee `getPlatformConfig()` en el servidor y pasa `initialConfig` a `<CotizadorInteractivo />`. El componente: (a) muestra pantalla de pausa limpia si `!cotizadorActive` (y respeta `maintenanceMode`), (b) calcula en vivo con `pricing` y `tariffs` vigentes, (c) cuando `!showPricesToClient` oculta únicamente el banner de inversión en CLP y la tarjeta `Retorno de inversión` manteniendo visibles el ahorro mensual CLP y datos técnicos (enviando igual el cálculo completo interno en CLP), y (d) muestra aviso de error si `POST /api/cotizaciones` responde `503`. | RF-28, RF-29, RNF-1, CL-6, CL-7 |
| `src/app/ingresar/page.tsx` + `src/components/admin/AdminLoginForm.tsx` + `src/app/ingresar/admin-login.css` | Server Component (`force-dynamic`): si ya existe sesión válida redirige a `/administrador`; si no, muestra formulario dedicado claro `#ffffff` / `#edf1f4` con `PaneliosLogo` 3A (`#0b1526`), correo, contraseña con toggle visible/oculto, botón `"Ingresar"`, enlace de retorno a `/` y mensajes de error accesibles (`role="alert"`). | RF-2, RF-6, RF-7, RF-9, RF-10, RF-11, RNF-1, RNF-3, RNF-4 |
| `src/app/administrador/page.tsx` + `src/app/administrador/[...slug]/page.tsx` + `src/app/admin/page.tsx` + `src/app/admin/[...slug]/page.tsx` | Server Components (`force-dynamic`) protegidos con `requireAdminSession()`: cualquier petición sin sesión válida redirige en servidor a `/ingresar` antes de renderizar nada; `/admin` y `/admin/*` redirigen a `/administrador` (o a `/ingresar` sin sesión); `/administrador/*` autenticado redirige a `/administrador`. | RF-2, RF-3, RF-5, CL-1 |
| `src/components/admin/AdminPanelApp.tsx` + `src/app/administrador/admin-panel.css` | Shell de aplicación completa (sin `Navbar` ni `Footer` públicos): sidebar carbono `#0c1317` (módulo oscuro de ruta privada) con `PaneliosLogo` 3B `#ffffff` + `PANELIOS`, navegación condicionada estrictamente al `session.role` (2 vistas para `Admin`, 5 para `Super Admin`, sin selector de rol), ficha de usuario con avatar iniciales + `"Cerrar sesión"`, cajón móvil en `<= 900 px`, cabecera clara con título/subtítulo dinámico, badge de rol y botón `"Exportar CSV"` en vistas comerciales, más notificaciones toast/banner accesibles. | RF-12, RF-13, RF-14, RNF-1, RNF-3, RNF-4 |
| `src/components/admin/AdminDashboardView.tsx` | Vista 1 (`Resumen y estadísticas`): 4 tarjetas KPI con `font-variant-numeric: tabular-nums` + 4 bloques analíticos (dona SVG de soluciones, barras de techos, Top 6 comunas, bloque estética y distribuidoras) 100 % en paleta Platino & Aqua Volt + estado vacío limpio con 0 cotizaciones. | RF-15, RF-16, RNF-1, CL-3 |
| `src/components/admin/AdminLeadsView.tsx` + `src/components/admin/AdminLeadDrawer.tsx` | Vista 2 (`Base de cotizaciones`): filtros combinados en vivo (texto libre incluyendo folio y teléfono, solución, techo, estado + limpiar filtros), tabla con selector de estado en línea (con reversión optimista ante error), botón `"Ver detalle"` abriendo drawer accesible (`Escape`, clic fuera, foco manejado), enlace externo seguro `"Ver techo en Google Maps"` cuando hay coordenadas válidas y campo único `"Notas internas del equipo"` + `"Guardar nota"`. | RF-17, RF-18, RF-19, RF-20, RF-21, RF-22, RNF-1, RNF-3, RNF-4, CL-3, CL-4, CL-8, CL-10 |
| `src/components/admin/AdminAccountsView.tsx` | Vista 3 (solo `Super Admin`): formulario de creación (`nombre`, `correo`, `contraseña >= 8`, rol `Admin \| Super Admin`), tabla de cuentas con estado `Activo`/`Suspendido`, botones `Suspender`/`Reactivar` y `Revocar` con diálogo de confirmación y bloqueos visuales+servidor para titular/propia/último `Super Admin`. | RF-23, RF-24, RF-25, CL-5, CL-9, CL-10 |
| `src/components/admin/AdminPricingView.tsx` | Vista 4 (solo `Super Admin`): formulario de los 4 parámetros comerciales + tabla editable de las 4 distribuidoras (Nov 2026), validación numérica, `"Guardar precios y tarifas"` y `"Restaurar valores por defecto"`, preservando valores ante error de servidor. | RF-26, RF-27, CL-5, CL-10 |
| `src/components/admin/AdminPlatformView.tsx` | Vista 5 (solo `Super Admin`): 3 interruptores globales accesibles (`role="switch"`, `aria-checked`) con reversión ante error, botón `"Descargar respaldo JSON"` y tabla cronológica inversa `Registro de auditoría`. | RF-29, RF-30, RF-31, CL-10 |
| `DESIGN.md` *(actualizado en T10)* | Documenta extensión de `Navbar` en `/` (`"Ingresar"`), vista dedicada `/ingresar`, módulo oscuro de ruta privada en `/administrador` y pantallas de pausa/mantención. | RNF-1 |

---

## 2. Funciones puras (con `now: Date` inyectable)

Todas las reglas de negocio críticas viven en funciones puras sin efectos secundarios, recibiendo `now: Date` cuando dependen del reloj:

1. **`isSessionExpired(lastActivityAtIso: string, now: Date, idleTimeoutMs = 8 * 60 * 60 * 1000): boolean`** (`admin-auth-logic.ts`): parsea `lastActivityAtIso`; si es inválido o `now.getTime() - lastMs > idleTimeoutMs` retorna `true`.
2. **`canModifyAccountStatusOrRevoke(target, actorId, accounts): { allowed: boolean; reason?: string }`** (`admin-auth-logic.ts`):
   - Rechaza si `target.isOwner === true`.
   - Rechaza si `target.id === actorId`.
   - Rechaza si `target.role === "Super Admin"` y el conteo de otros `Super Admin` en estado `"Activo"` es `0` (al suspender o revocar).
3. **`validateNewAccountInput(input, existingEmails)`** (`admin-auth-logic.ts`): exige nombre no vacío, correo válido y único normalizado (`trim().toLowerCase()`), contraseña `>= 8` caracteres y rol dentro de `["Admin", "Super Admin"]`.
4. **`normalizeLegacyStatus(raw: unknown): LeadStatus`** (`admin-quotes-logic.ts`): mapea los 5 estados vigentes y los 7 estados antiguos de forma determinista; fallback `"Nuevo"`.
5. **`extractValidCoordinates(raw: unknown): { lat: number; lng: number } | null`** (`admin-quotes-logic.ts`): inspecciona `ubicacion.lat/lng` y respaldo heredado `ubicacion.roofPin.lat/lng`; valida `Number.isFinite`, `-90 <= lat <= 90`, `-180 <= lng <= 180` y `!(lat === 0 && lng === 0)`.
6. **`normalizeQuoteRecord(raw: unknown): NormalizedQuote`** (`admin-quotes-logic.ts`): unifica registros actuales (`cotizador-interactivo-panelios`) y registros históricos (`PNL-*` planos y `SW-*`), normalizando techo a los 6 oficiales o `"Otro / sin especificar"`, distribuidora a las 5 oficiales o `"Sin especificar"`, panel efectivo, montos numéricos (`null` si faltan o `<= 0`), estado, notas y fecha ISO.
7. **`filterQuotes(quotes, filters): NormalizedQuote[]`** (`admin-quotes-logic.ts`): filtra por búsqueda normalizada sin tildes ni mayúsculas sobre `folio`, `nombre`, `telefono`, `email`, `comuna`, `direccion`, más filtros exactos de `sistema`, `techo` y `status`.
8. **`computeDashboardStats(quotes): DashboardStats`** (`admin-quotes-logic.ts`):
   - `totalQuotes = quotes.length`, `newCount` (`status === "Nuevo"`).
   - `pipelineQuotes = quotes.filter(q => q.status !== "Descartado" && q.totalCostClp !== null && q.totalCostClp > 0)`: `pipelineClp = sum`, `avgTicketClp = pipelineQuotes.length > 0 ? round(sum / len) : 0`.
   - `avgKwp`: promedio sobre registros con `kwp !== null && kwp > 0` (`0` si ninguno).
   - `avgPanels`: promedio sobre registros con `panels !== null && panels > 0` (`0` si ninguno).
   - `visitsOrClosedCount` (`status === "Visita técnica" || status === "Cerrado"`) y `visitsOrClosedPct` (`0` si `totalQuotes === 0`).
   - `bySystem` (`On-Grid`, `Híbrido`, `Off-Grid`), `byRoof` (6 oficiales + `"Otro / sin especificar"` si count > 0), `topComunas` (Top 6 orden desc por conteo + `a.name.localeCompare(b.name, "es-CL")`), `aestheticsBreakdown` (por `panelType` efectivo guardado; fallback `estetica > 5` si falta `panelType`; omitiendo registros sin ambos datos), `byUtility` (5 oficiales + `"Sin especificar"` si count > 0).
9. **`buildQuotesCsv(quotes): string | null`** (`admin-quotes-logic.ts`): retorna `null` si `quotes.length === 0`; en caso contrario genera `\uFEFF` + cabecera exacta de 18 columnas + filas escapadas (`"` duplicadas y neutralización de celdas que comiencen con `=`, `+`, `-`, `@`, `\t` o `\r` anteponiendo `'`).
10. **`validatePricingAndTariffs(input)`** y **`buildEffectiveUtilityTariffs(tariffs)`** (`admin-config-logic.ts`): valida finitos y rangos (`> 0` para precios y `buyRate`, `>= 0` para `injectRate`); construye mapa completo con `"Sin conexión"` heredando `buyRate` de `Enel` e `injectRate: 0`.
11. **`resolvePublicSiteAccess(pathname, config)`** (`admin-config-logic.ts`):
    - Si `pathname` es `/ingresar`, `/administrador`, `/admin` o comienza con `/administrador/` o `/admin/` → `"allow"`.
    - Si `config.switches.maintenanceMode` → `"maintenance"`.
    - Si `pathname === "/cotizador"` y `!config.switches.cotizadorActive` → `"cotizador-paused"`.
    - En cualquier otro caso → `"allow"`.
12. **`formatBackupFilename(now: Date): string`** (`admin-auth-logic.ts`): genera `panelios-respaldo-YYYY-MM-DD-HHmm.json` de forma determinista con `now`.

---

## 3. Algoritmo en pseudocódigo

### 3.1 Autenticación, verificación de sesión y bloqueo inmediato (Node.js)

```text
FUNCIÓN verificarSesionActual(now = new Date()):
  token = leerCookieHttpOnly("panelios_admin_session")
  SI !token: RETORNAR null

  tokenHash = sha256(token)
  sesiones = leerArchivo("admin-sessions.json")
  sesion = sesiones.find(s => s.tokenHash === tokenHash)
  SI !sesion: RETORNAR null

  SI isSessionExpired(sesion.lastActivityAt, now, 8h):
    eliminar sesion de sesiones y guardar atómicamente
    RETORNAR null

  cuentas = asegurarCuentasIniciales()
  cuenta = cuentas.find(c => c.id === sesion.accountId)
  SI !cuenta O cuenta.status !== "Activo":
    eliminar sesiones de sesion.accountId y guardar atómicamente
    RETORNAR null

  sesion.lastActivityAt = now.toISOString()
  guardar sesiones atómicamente
  RETORNAR sanitizeAccountForPublic(cuenta)
```

```text
FUNCIÓN login(email, password, now = new Date()):
  SI entornoEsProduccion() Y faltanCredencialesBaseEnEntorno() Y !existenCuentasPersistidas():
    RETORNAR 503 { error: "Acceso administrativo no configurado en el servidor." }

  cuentas = asegurarCuentasIniciales()
  cuenta = cuentas.find(c => normalizeEmail(c.email) === normalizeEmail(email))
  SI !cuenta:
    RETORNAR 401 { error: "Correo o contraseña incorrectos" }

  coincide = verificarScryptTimingSafe(password, cuenta.salt, cuenta.passwordHash)
  SI !coincide:
    RETORNAR 401 { error: "Correo o contraseña incorrectos" }

  SI cuenta.status === "Suspendido":
    RETORNAR 403 { error: "Tu cuenta se encuentra suspendida. Contacta al Super Admin." }

  token = randomBytes(32).hex()
  guardar sesion { tokenHash: sha256(token), accountId: cuenta.id, createdAt: now, lastActivityAt: now }
  appendAuditEntry(cuenta, "Inició sesión en el panel", now)
  setCookieHttpOnly("panelios_admin_session", token, maxAge: 8h, sameSite: "lax", secure: prod)
  RETORNAR 200 { ok: true, user: sanitizeAccountForPublic(cuenta) }
```

### 3.2 Protección de rutas y Modo Mantención sin romper Edge Runtime

```text
// En RootLayout (Server Component, force-dynamic, Node.js runtime):
config = leerPlatformConfigDesdeDisco()
RENDERIZAR <PageTransitionProvider>
  <MaintenanceGate initialMaintenanceMode={config.switches.maintenanceMode}>
    {children}
  </MaintenanceGate>
</PageTransitionProvider>

// En MaintenanceGate (Client Component con SSR síncrono vía usePathname):
acceso = resolvePublicSiteAccess(pathname, { switches: { maintenanceMode, cotizadorActive: true, showPricesToClient: true } })
SI acceso === "maintenance":
  RENDERIZAR <MaintenanceScreen variant="maintenance" />
SINO:
  RENDERIZAR {children}

// En /administrador/page.tsx (Server Component, force-dynamic):
usuario = await verificarSesionActual()
SI !usuario: redirect("/ingresar")
datosIniciales = cargarDatosSegunRol(usuario.role)
RENDERIZAR <AdminPanelApp user={usuario} initialData={datosIniciales} />

// En /admin/page.tsx y /admin/[...slug]/page.tsx:
usuario = await verificarSesionActual()
SI !usuario: redirect("/ingresar")
SINO: redirect("/administrador")
```

### 3.3 Cotizador en vivo y bloqueo en servidor (`POST /api/cotizaciones`)

```text
// Al cargar /cotizador (Server Component force-dynamic):
config = leerPlatformConfigDesdeDisco()
RENDERIZAR <CotizadorInteractivo initialConfig={config} />

// Al enviar POST /api/cotizaciones:
config = leerPlatformConfigDesdeDisco()
SI config.switches.maintenanceMode O !config.switches.cotizadorActive:
  RETORNAR 503 { ok: false, error: "El cotizador no se encuentra disponible temporalmente." }

record = {
  id: "PNL-" + now.getTime(),
  createdAt: now.toISOString(),
  status: "Nuevo",
  notes: "",
  notifyTargets: { email: "gmromanivan@gmail.com", whatsapp: "+569 65919089" },
  ...payload
}
persistir record al inicio de data/cotizaciones.json atómicamente
RETORNAR 200 { ok: true, quote: record }
```

---

## 4. Interfaz y contrato visual

- **Barra de navegación en `/` (`Navbar.tsx` + `navbar.css`):**
  - En escritorio (`> 860 px`), solo cuando `pathname === "/"`, añade `<Link href="/ingresar" className="nav-login-btn">Ingresar</Link>` dentro de `.sw-navbar-actions` antes de `Cotizar` (estilo pill secundario sutil: transparente con borde blanco sutil sobre `hero-overlay`/`dark-surface`, y borde `#64748b` con texto `#0b1526` y hover `#0e7490` sobre `light-surface`).
  - En móvil (`<= 860 px`), `.nav-login-btn` se oculta en la barra superior y aparece como enlace dentro de `.mobile-drawer` únicamente cuando `pathname === "/"`.
- **Pantalla `/ingresar` (`admin-login.css`):**
  - Vista dedicada a pantalla completa sobre superficie clara `#edf1f4` con tarjeta elevada `#ffffff`, borde `1px solid #b6c2cc`, sombra suave `--shadow-card`, `PaneliosLogo` (`width={44}`, `height={28}`, `#0b1526`) + `PANELIOS`, `<h1>` único `"Acceso al panel"`, controles con borde `#64748b` en reposo y `#0e7490` al enfocar, botón principal `#0e7490` (hover `#155e75`, texto `#ffffff`, `min-height: 44px`), alertas en `#dc2626` sobre `#fef2f2`, y enlace `"Volver a Panelios"` hacia `/`.
- **Panel `/administrador` (`admin-panel.css`):**
  - **Sidebar carbono** (`#0c1317`, `272 px` en escritorio, cajón deslizable en `<= 900 px` con botón hamburguesa `44×44 px` y backdrop): cabecera con `PaneliosLogo` (`#ffffff`, Logo 3B) + `PANELIOS`, elementos activos en `#142026` con borde/indicador y texto en Aqua Volt `#2dd4bf`, contadores en cápsulas con `tabular-nums`, pie con avatar Aqua Volt `#2dd4bf` + tinta `#04262b` (cumpliendo *The Aqua Ink Rule*) y botón `"Cerrar sesión"`.
  - **Área principal clara** (`#edf1f4` fondo de lienzo, `#ffffff` tarjetas y tablas con borde `1px solid #b6c2cc`, tintas `#0f172a` / `#475569`, controles con borde `#64748b`, botones primarios `#0e7490` / `#155e75` con texto `#ffffff`, badges de estado/solución usando exclusivamente tokens de Platino & Aqua Volt: `#0e7490`, `#155e75`, `#ecfeff`, `#0c1317`, `#2dd4bf` + `#04262b`, `#edf1f4` + `#475569`, `#fef2f2` + `#dc2626`).
  - **Gráficos SVG/CSS puros** (sin librerías externas de charting): dona SVG con `stroke-dasharray` en `#0e7490`, `#2dd4bf` y `#0f172a`, barras horizontales proporcionales con `tabular-nums`, sin kickers en mayúsculas ni emojis.
  - **Drawer de detalle:** panel fijo a la derecha (`max-width: 480 px`, `100%` en móvil), `role="dialog"`, `aria-modal="true"`, foco inicial controlado y cierre por `Escape`, botón cerrar o backdrop.

---

## 5. Decisiones justificadas y alternativas descartadas

| Decisión | Justificación | Alternativa descartada |
|---|---|---|
| **Sesiones opacas en servidor (`data/admin-sessions.json`) + cookie `HttpOnly` + `scrypt`** | Permite revocación inmediata al cerrar sesión o al suspender/revocar una cuenta desde otro navegador (`CL-9`, `RF-11`), expiración real de 8 h por inactividad (`RF-9`) y cero dependencias externas nuevas. | **JWT stateless en cookie:** no puede invalidarse instantáneamente cuando un `Super Admin` suspende o revoca a un `Admin` activo sin igualmente consultar almacenamiento en servidor. |
| **Protección de rutas y `Modo mantención` en Node.js Server Components + `MaintenanceGate` (sin `middleware.ts` leyendo disco)** | `middleware.ts` en Next.js 15 corre en Edge Runtime y carece de `node:fs` / `node:crypto` para leer `data/admin-sessions.json` y `data/admin-platform.json`. Evaluarlo en Server Components `force-dynamic` + `MaintenanceGate` garantiza SSR inmediato sin parpadeo, compatibilidad 100 % con `next build` y tests en Vitest. | **Edge `middleware.ts` con `fs`:** falla en compilación/runtime Edge. **Verificación solo en cliente (`useEffect`):** violaría `RF-3` y `CL-1` al filtrar el HTML o parpadear antes de redirigir. |
| **Persistencia atómica en `data/*.json` con `PANELIOS_DATA_DIR`** | Sigue exactamente la arquitectura actual del proyecto (`data/cotizaciones.json`), sin requerir infraestructura externa nueva ni migraciones bloqueantes, y permite tests de integración reales y aislados en directorios temporales. | **SQLite / Prisma / Supabase:** requiere dependencias nativas o credenciales externas que exceden el alcance actual del repositorio y complican el entorno local. |
| **Gráficos nativos SVG + CSS en paleta Platino & Aqua Volt** | Cero peso extra de bundle, control total sobre colores exactos (garantizando `0` colores retirados en `palette-audit.test.ts`), accesibilidad semántica directa y renderizado limpio en jsdom. | **Chart.js / Recharts:** agrega dependencias pesadas, problemas frecuentes de `ResizeObserver` en jsdom y colores por defecto fuera de la paleta Panelios. |
| **CSV generado y auditado vía `GET /api/admin/cotizaciones/export` usando `buildQuotesCsv` puro** | Garantiza verificación de sesión en servidor, auditoría fiable de cada exportación, aplicación exacta de filtros activos, respuesta determinista sin descarga cuando hay 0 filas (`CL-3`) y neutralización de inyección de fórmulas (`CL-8`). | **Exportación únicamente en cliente:** permitiría exportar sin auditoría garantizada en servidor y dificultaría verificar autorización en el endpoint. |

---

## 6. Estrategia de tests (Vitest + Testing Library + jsdom)

1. **Tests unitarios de lógica pura (`src/lib/__tests__/`):**
   - `admin-quotes-logic.test.ts`: normalización de los 4 registros reales actuales (2 nuevos + 2 heredados), mapeo de 7 estados antiguos → 5 nuevos, extracción de coordenadas válidas y rechazo de `(0, 0)`/fuera de rango, filtros combinados incluyendo folio/teléfono/tildes, cálculo de KPIs excluyendo `Descartado` del pipeline/ticket y usando denominadores `> 0`, gráficos (techo `"Otro / sin especificar"`, distribuidora `"Sin especificar"`, estética por panel efectivo + fallback `> 5` + omisión sin datos, Top 6 con desempate español), CSV 18 columnas con BOM, escape y neutralización de fórmulas, retorno `null` con `0` filas (`RF-15..RF-18`, `RF-22`, `CL-3`, `CL-4`, `CL-8`).
   - `admin-config-logic.test.ts` + extensión de `cotizador-logic.test.ts`: validación de precios y tarifas, defaults Nov 2026, derivación automática de `"Sin conexión"`, prioridad `maintenanceMode > cotizadorActive`, y cálculo en vivo en `computeQuote` con precios/tarifas personalizadas (`RF-26..RF-29`, `CL-5`, `CL-6`).
   - `admin-auth-logic.test.ts`: expiración de sesión a 8 h usando `now: Date` fijo (7h59m válida vs 8h01m expirada), validación de alta (`>= 8` chars, roles permitidos, unicidad case-insensitive), protección titular/propia/último `Super Admin`, sanitización sin secretos y recorte de auditoría `>= 200` (`RF-8..RF-11`, `RF-23`, `RF-25`, `RF-30`, `RF-31`).
   - `navbar-logic.test.ts`: pruebas de `shouldShowAdminLoginInNavbar` (`true` solo en `"/"`, `false` en todas las demás rutas) (`RF-1`).
2. **Tests de servidor y endpoints (`src/lib/server/__tests__/` y `src/app/api/**/__tests__/`):**
   - `admin-auth.test.ts`: hash `scrypt` + verificación, creación/expiración sliding de 8 h, invalidación inmediata al suspender/revocar (`CL-9`), bloqueo fail-closed en `NODE_ENV=production` sin credenciales (`RF-8`), usando directorio temporal `PANELIOS_DATA_DIR`.
   - `src/app/api/cotizaciones/__tests__/route.test.ts` *(evolución controlada)*: `GET` responde `401` sin sesión y `200` con sesión `Admin`/`Super Admin` devolviendo 5 estados; `POST` guarda `status: "Nuevo"` y responde `503` cuando `cotizadorActive = false` o `maintenanceMode = true` (`RF-4`, `RF-17`, `RF-29`, `CL-6`).
   - `src/app/api/admin/__tests__/admin-routes.test.ts`: login sin enumeración (`"Correo o contraseña incorrectos"` vs suspendido solo con match exacto), logout, `PATCH` cotizaciones, `GET` export CSV (`409` con 0 filas / `200` CSV con filas), `403` para `Admin` en cuentas/precios/plataforma/auditoría/respaldo (`CL-2`), CRUD de cuentas con protecciones (`RF-25`), guardado/restauración de precios y switches, respaldo JSON sin `passwordHash`/`salt` (`RF-30`) y auditoría (`RF-31`).
3. **Tests de interfaz y páginas (`src/components/__tests__/` y `src/app/__tests__/`):**
   - `Navbar.test.tsx` y `HomePage.test.tsx` *(evolución controlada)*: `"Ingresar"` (`/ingresar`) presente solo en `/` (desktop `.nav-actions` y móvil `.mobile-drawer`), ausente en `/soluciones`, `/soluciones/*`, `/financiamiento`, `/nosotros`, `/cotizador` (`RF-1`).
   - `MaintenanceGate.test.tsx` y extensión de `CotizadorInteractivo.test.tsx`: `Modo mantención` bloquea rutas públicas y permite `/ingresar` y `/administrador`; `cotizadorActive = false` pausa `/cotizador`; `showPricesToClient = false` oculta solo inversión CLP y `Retorno de inversión` conservando ahorro mensual CLP y datos técnicos; precios/tarifas en vivo recalculan montos; error `503` al enviar muestra aviso claro (`RF-28`, `RF-29`, `CL-6`, `CL-7`).
   - `AdminLoginForm.test.tsx` y `AdminRoutesProtection.test.tsx`: validación cliente, toggle contraseña, errores genéricos/suspendido, redirección en servidor de `/administrador`, `/administrador/cualquiera`, `/admin`, `/admin/x` sin sesión → `/ingresar`, y `/ingresar` con sesión → `/administrador` (`RF-2`, `RF-3`, `RF-6`, `RF-7`, `RF-10`, `CL-1`).
   - `AdminPanelApp.test.tsx`: render según rol (`Admin` ve 2 vistas, `Super Admin` ve 5, sin selector demo de rol, logo Helios 3B en sidebar carbono), KPIs y 4 gráficos con datos y en estado vacío, filtros + tabla + cambio de estado con reversión en error (`CL-10`), drawer con Google Maps + guardado de nota única, exportación CSV, y las 3 vistas de `Super Admin` (cuentas + confirmación revocar, precios/tarifas + restaurar defaults, switches + respaldo + auditoría) (`RF-12` a `RF-31`).
4. **Auditoría automática de marca, paleta, tipos y compilación:**
   - `src/lib/__tests__/palette-audit.test.ts` (0 de los 21 colores retirados en todo `src/`).
   - `npm test`, `npm run typecheck` y `npm run build` en verde.
