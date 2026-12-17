# Spec 007 — Reemplazo fiel 1:1 del Cotizador Solar Interactivo de Panelios (`/cotizador`)

Estado: implementada

## Contexto y objetivo

La página `/cotizador` actualmente presenta una calculadora monolítica heredada (con selección de región, bloqueo de departamento, distancia al medidor por tramos de `$50.000 CLP`, fórmula de `$680.000 CLP` por panel, mapa SVG estático y barra lateral de contacto). El usuario ha entregado un archivo HTML autocontenido definitivo de **Panelios** (`PANELIOS — Cotizador Solar Interactivo`) y solicita reemplazar por completo la antigua sección de cotizador por esta experiencia exacta **1:1**, sin alterar su diseño visual, estructura, textos literales, validaciones, fórmulas ni animaciones.

Esta especificación persigue cuatro objetivos verificables:

1. **Eliminar por completo el antiguo cotizador, su mapa SVG huérfano y sus clases CSS exclusivas:** retirar toda la interfaz, lógica de cálculo, pantalla de carga intermedia, el componente de mapa exclusivo del cotizador anterior (`src/components/RoofMapPicker.tsx`) y las clases huérfanas exclusivas del antiguo cotizador en `src/app/globals.css`, conservando intactas todas las clases compartidas usadas por `/soluciones`, `/financiamiento` y `/nosotros`.
2. **Portar fielmente 1:1 el nuevo Cotizador Solar Interactivo de Panelios en `/cotizador`:** reproducir con exactitud la experiencia 50/50 Split-Screen a pantalla completa (sin barra de navegación externa superpuesta ni pie de página), la maqueta arquitectónica isométrica 2.5D animada en vivo en `<canvas>` (con 6 techos texturizados, paneles rectangulares con descenso diferencial y equipamiento mural modular), el mapa satelital interactivo Leaflet + Esri World Imagery con geocodificación Nominatim sobre las **37 comunas del Gran Santiago**, las **tarifas reguladas vigentes (Nov 2026)** y el asistente guiado de **7 pasos**.
3. **Conectar la vuelta al Inicio y la persistencia no bloqueante sin agregar elementos visuales:** enlazar el lockup superior **`PANELIOS`** hacia `/` conservando su apariencia idéntica, y registrar en segundo plano cada envío del formulario final mediante `POST /api/cotizaciones` sin modificar ni retrasar la confirmación visual exacta del diseño entregado.
4. **Preservar el resto del sitio sin regresiones:** mantener intactos Inicio (`/`), `/soluciones`, `/financiamiento`, `/nosotros`, `Navbar`, `Footer`, `/api/cotizaciones`, la auditoría de paleta (`0` colores retirados) y el rebranding integral (`0` menciones a `Solar Wave`).

## Decisiones de integración (confirmadas por el usuario)

Visualmente, `/cotizador` reproduce **100 % idénticamente** el archivo `cotizador-panelios-source.html` sin ningún cambio visual, de copy, de color, de fórmula ni de animación. Ambas integraciones funcionales mínimas (invisibles visualmente) fueron **confirmadas explícitamente por el usuario** al aprobar esta spec:

1. **Retorno al Inicio desde el lockup de marca (`.brand-lockup`):** el bloque superior **`PANELIOS`** (presente en escritorio dentro de `.pane-header` y en móvil dentro de `.mobile-brand-bar`) se renderiza como `<Link href="/">` manteniendo exactamente la misma clase `.brand-lockup`, dimensiones, tipografía y cero cambios visuales, para permitir regresar a Inicio sin añadir botones ni barras externas. **(Confirmado por el usuario).**
2. **Persistencia silenciosa y no bloqueante en `/api/cotizaciones`:** al enviar `#finalForm` en el Paso 7, se mantiene exactamente el mismo comportamiento visual del archivo fuente (mostrar `#sentBanner` y cambiar el texto del botón a `'✓ Solicitud enviada'`) y se despacha en segundo plano un único `POST /api/cotizaciones` con los datos estructurados de la cotización para respaldo administrativo con folio `PNL-`, sin retrasar ni bloquear la UI ante fallos de red. **(Confirmado por el usuario).**

## Usuarios

- **Propietario de casa en el Gran Santiago (o cotizador para un tercero):** recorre los 7 pasos del cotizador mientras observa construirse en vivo su casa isométrica (techo real, paneles solares, inversor y baterías), ubica su techo en la vista satelital real y obtiene su inversión estimada en CLP, ahorro mensual con Net Billing y retorno de inversión.
- **Arrendatario de vivienda:** recibe de inmediato un aviso explicativo claro en el Paso 1 que impide avanzar como arrendatario y le orienta a cotizar para un tercero si cuenta con interés del propietario.
- **Residente sin conexión eléctrica (Off-Grid):** activa la opción dedicada en el Paso 4 para preseleccionar automáticamente un sistema `Off-Grid` autónomo con baterías y bloquear `On-Grid`.
- **Usuario móvil (`<= 900 px`):** responde los 6 primeros pasos en una vista limpia a ancho completo con encabezado compacto y descubre la casa isométrica 2.5D completamente construida al llegar al Paso 7 (Resumen final).

## Historias de usuario

- **HU-1.** Como propietario en el Gran Santiago, quiero avanzar paso a paso por 7 preguntas claras mientras veo instalarse en tiempo real mi techo, mis paneles solares (Tier 1 o Full Black), el inversor y las baterías sobre una casa isométrica 2.5D, para entender visualmente cómo quedará configurado mi sistema Panelios.
- **HU-2.** Como propietario, quiero buscar mi comuna entre las 37 del Gran Santiago, seleccionar mi distribuidora eléctrica cuando mi comuna tiene más de una, buscar mi dirección escrita y arrastrar el pin dorado sobre la foto satelital real de mi techo, para que el cálculo use la tarifa vigente de mi comuna y los ingenieros ubiquen mi casa exacta.
- **HU-3.** Como visitante que estima su consumo, quiero ajustar mi gasto mensual en CLP o en kWh, ver descender o retirarse solo los paneles añadidos/eliminados tras soltar el control, y comparar los sistemas `On-Grid`, `Híbrido` y `Off-Grid` junto con mi preferencia estética (1 al 10), para conocer al instante la potencia, inversión, ahorro mensual con saldo a favor Net Billing y retorno de inversión.
- **HU-4.** Como interesado listo para recibir propuesta formal, quiero enviar mi nombre, WhatsApp/teléfono y correo en el Paso 7 y ver inmediatamente la confirmación de envío de Panelios, sabiendo que mi cotización queda respaldada y que puedo regresar al Inicio haciendo clic en la marca `PANELIOS`.

## Definiciones

- **Archivo HTML fuente 1:1:** documento HTML entregado verbatim por el usuario (`PANELIOS — Cotizador Solar Interactivo`), fuente de verdad exacta para estructura, paleta, tipografía, copy, tooltips, animaciones 2.5D, 37 comunas, tarifas Nov 2026 y fórmulas de `/cotizador`.
- **Animación diferencial:** estrategia de animación en el lienzo isométrico donde únicamente los elementos recién agregados o retirados (paneles solares individuales, inversor o módulos individuales de batería) inician una transición, sin reiniciar ni perturbar los elementos que ya estaban instalados.
- **Techo compatible con acabado negro (`blackRoofApplied`):** condición verdadera únicamente cuando la preferencia estética es mayor a `5` (`6` a `10`) y el material de techo seleccionado pertenece al conjunto `{teja-asfaltica, teja-cemento, zinc}`, oscureciendo el color del techo y aplicando paneles `Full Black 445W`.
- **Comuna multi-distribuidora:** cualquiera de las **4 comunas** del Gran Santiago donde operan dos distribuidoras eléctricas y el usuario debe elegir cuál figura en su boleta para poder avanzar del Paso 2:
  - `Puente Alto`: `CGE` / `EEPA`
  - `Maipú`: `Enel` (`Enel Distribución`) / `CGE`
  - `Lo Barnechea`: `Enel` (`Enel Distribución`) / `Luz Andes`
  - `La Granja`: `Enel` (`Enel Distribución`) / `CGE`
- **Comunas 100 % CGE:** conjunto de **6 comunas** del Gran Santiago con distribuidora única `CGE`: `El Bosque`, `La Pintana`, `Padre Hurtado`, `Pirque`, `San Bernardo` y `San José de Maipo`. Las **27 comunas** restantes de las 37 tienen distribuidora única `Enel`.
- **Tarifas reguladas vigentes (Nov 2026 — Gran Santiago):** tabla exacta de compra BT1 (`buyRate`, $/kWh c/IVA) e inyección Net Billing BT (`injectRate`, $/kWh neto):
  - `Enel` (`Enel Distribución`): compra `246.51`, inyección `110.46`
  - `CGE` (`CGE`): compra `248.38`, inyección `107.24`
  - `EEPA` (`EEPA`): compra `273.44`, inyección `100.05`
  - `Luz Andes` (`Luz Andes`): compra `240.62`, inyección `110.46`
  - `Sin conexión` (`Sin conexión eléctrica`): compra `246.51`, inyección `0`

## Requisitos funcionales

### Reemplazo integral, layout 50/50, metadatos y navegación

- **RF-1 (Eliminación del antiguo cotizador, mapa huérfano y clases exclusivas en `globals.css`):** EL SISTEMA elimina por completo la antigua interfaz y lógica de cálculo (`$680.000 CLP/panel`, tramos de medidor, pantalla intermedia de carga de `2,2 s`, tabla de desglose anterior, enlaces WhatsApp/`mailto:`, bloqueo de `Departamento` y barra lateral de contacto) de `/cotizador`, y retira del repositorio el componente exclusivo `src/components/RoofMapPicker.tsx`. Asimismo, EL SISTEMA elimina de `src/app/globals.css` todas las clases exclusivas y huérfanas del antiguo cotizador tras verificar que ni `/soluciones`, ni `/financiamiento`, ni `/nosotros` las utilizan (incluyendo `.cotizador-layout`, `.step-rail`, `.step-rail-node`, `.roof-map-box`, `.quote-result-ledger`, `.ledger-table`, `.contact-sidebar-card`, `.contact-detail-row`, `.blocker-banner`, `.choice-pill`, `.form-grid`, `.form-field`, `.form-label`, `.form-input`, `.form-select`, `.hybrid-autonomy-box`, `.aesthetic-slider-wrap`, `.range-input`, `.btn-whatsapp`, `.btn-secondary-light` y sus reglas de `@media` huérfanas), conservando intactas todas las clases compartidas usadas por `/soluciones`, `/financiamiento` y `/nosotros` (`.subpage-shell`, `.subpage-container`, `.subpage-header`, `.subpage-title`, `.subpage-lead`, `.cotizador-card`, `.subpage-card`, `.form-section-title`, `.btn-electric`, `.cta-closing-banner`, `.tabular-num`, entre otras).
- **RF-2 (Layout 50/50 Split-Screen, metadatos literales de ruta y retorno al Inicio):**
  1. `src/app/cotizador/page.tsx` se implementa como **Server Component** que exporta `metadata: Metadata` con:
     - `title`: `"PANELIOS — Cotizador Solar Interactivo"`
     - `description`: `"Configura tu casa solar Panelios paso a paso con vista 2.5D en vivo, ubicación satelital y cálculo estimado inmediato en CLP."`
     y renderiza el Client Component `CotizadorInteractivo`.
  2. EL SISTEMA renderiza `/cotizador` como una vista dedicada a pantalla completa (`min-height: 100vh`) dividida en 2 columnas iguales (`1fr 1fr`) en escritorio (`> 900 px`) y 1 columna (`1fr`) en móvil (`<= 900 px`), **sin** barra `Navbar` externa superpuesta y **sin** `Footer`.
  3. EL SISTEMA renderiza el lockup superior **`PANELIOS`** (isotipo vectorial Helios de 11 polígonos `34 × 21 px` en `#0b1526` + texto `PANELIOS` en `0.96rem`, peso `600`, `letter-spacing: 0.22em`), tanto en el panel izquierdo de escritorio como en la barra móvil, como `<Link href="/">` con la misma clase `.brand-lockup`, apariencia 100 % idéntica (sin subrayado ni elementos visuales añadidos) y `aria-label="Panelios — Volver al inicio"`.
- **RF-3 (Fidelidad visual, aislamiento CSS, tipografía `Inter` y barra de progreso exactas):**
  1. EL SISTEMA aloja todo el CSS específico del nuevo cotizador en `src/app/cotizador/cotizador.css` y **encapsula** todos los selectores globales del archivo fuente (`*`, variables `:root`, `font-family`, `input[type="range"]`) dentro del contenedor raíz `.panelios-cotizador-root` para garantizar `0` fugas hacia `/`, `/soluciones`, `/financiamiento` y `/nosotros`.
  2. EL SISTEMA aplica exactamente los colores, radios, sombras, animaciones `fadeSlide` y estados del archivo HTML fuente (`--ink: #0b1526`, `--slate: #475569`, `--muted: #64748b`, `--bg: #ffffff`, `--stage-bg: #f1f5f9`, `--border: #e2e8f0`, `--gold: #d97706`, `--emerald: #059669`, `--danger: #dc2626`), usando `font-family: var(--font-inter), Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;` (heredando la fuente `Inter` de `layout.tsx`) y `tabular-nums` en montos y cifras.
  3. EL SISTEMA hereda limpiamente `:focus-visible`, `::selection` y `caret-color` de `src/app/globals.css` (mejora de accesibilidad sin alterar la apariencia en reposo) y **no** declara `height: 100%` sobre `html, body` desde el cotizador.
  4. En el encabezado de progreso del panel derecho, EL SISTEMA muestra `Paso X de 7` en los pasos 1 a 6, `Resumen final` en el paso 7, el porcentaje redondeado `Math.round((step / 7) * 100)%` (`14%`, `29%`, `43%`, `57%`, `71%`, `86%`, `100%`) y la barra con relleno `linear-gradient(90deg, #0b1526 0%, #d97706 100%)`.

### Escenario isométrico 2.5D en vivo (`house-pane` y resumen móvil)

- **RF-4 (Panel izquierdo sticky real, cabecera viva y tooltip de leyenda):** MIENTRAS el ancho de pantalla sea `> 900 px`, EL SISTEMA fija el panel izquierdo (`position: sticky; top: 0; height: 100vh`) con fondo `radial-gradient(circle at 50% 42%, #f8fafc 0%, #e8eef5 100%)` y borde derecho `1px solid #e2e8f0`. Para garantizar que `position: sticky` opere efectivamente en escritorio, EL SISTEMA reemplaza en `src/app/globals.css` `body { overflow-x: hidden; }` por `overflow-x: clip;` (con respaldo seguro) y asegura que ningún ancestro de `.house-pane` cree un contenedor de recorte que bloquee `sticky`. El panel izquierdo muestra:
  1. Cabecera con el lockup `PANELIOS` (`<Link href="/">`), la insignia de estado viva (`.live-badge` con punto verde `#059669` y estado dinámico inicialmente `Casa base lista`) y el botón circular `i` (`aria-label="Información de los elementos de la animación"`).
  2. Tooltip oscuro (`#0b1526`, ancho `328 px`, visible en `:hover` y `:focus-visible`) titulado **`Elementos de tu casa solar`** con los **3 SVG isométricos exactos** (`viewBox="0 0 48 48"`):
     - **`Paneles solares`:** cambia relleno/borde/línea según Full Black (`#0b101b` / `#273043` / `rgba(148,163,184,0.25)`) vs Tier 1 (`#12325c` / `#e2e8f0` / `rgba(226,232,240,0.55)`) y muestra `${panelType} · ${panels} unid. · ${kwp.toFixed(2)} kWp totales` cuando hay paneles o `${panelType} · ${panelWatts}W por panel` cuando no hay.
     - **`Inversor`:** caja isométrica oscura con LED verde `#10b981` y descripción `${inverterLabel}. Convierte la energía solar para el consumo de tu casa.` al elegir sistema (o `Convierte la energía solar en electricidad utilizable para tu hogar.` antes).
     - **`Baterías`:** módulo mural blanco isométrico con barra LED verde `#10b981` y descripción `${batteryCount} ${batteryCount === 1 ? 'batería' : 'baterías'} de respaldo · ${batteryCount * 6} kWp para energía continua ante cortes.` cuando hay baterías (o `Almacenamiento en muro para respaldo ante cortes en sistemas Híbrido y Off-Grid.` cuando no hay).
  3. Barra inferior `.live-specs-bar` de 4 indicadores actualizados en vivo: `Sistema` (`Por definir` o sistema elegido), `Techo` (`Base` o nombre del techo, usando `Zinc metálico` para `zinc`), `Paneles` (`—` o `${panels} (${isFullBlack ? 'Black' : '580W'})`) y `Generación` (`—` o `${estKwhMonth} kWh/m`).
- **RF-5 (Renderizado arquitectónico isométrico 2.5D en `<canvas>`):** EL SISTEMA dibuja continuamente en `<canvas>` (DPR acotado a `<= 2`, proyección `ISO_X = 0.866`, `ISO_Y = 0.46`) la escena arquitectónica exacta del archivo fuente:
  1. Grilla arquitectónica sutil, sombra difusa, zócalo de terreno, jardín verde `#d8e4dc`, patio `#f1f5f9` y casa base blanca/gris con puerta frontal `#8c6244` y ventanal `#bae6fd` con parteluz.
  2. **6 materiales de techo con animación de descenso (`0.72 s` ease-out cúbico desde `+78` en Z + rebote sinusoidal de `3.5` unidades y 3 líneas guía verticales punteadas):** `teja-chilena` (7×14 tejas curvas de arcilla `#b9542b`/`#9a411f`), `teja-asfaltica` (8×10 tejuelas alternadas), `zinc` (16 nervaduras metálicas con brillo), `pizarreno` (22 ondas de fibrocemento + 2 juntas horizontales), `teja-cemento` (7 hiladas rectas y 11 ranuras verticales) y `losa-cemento` (techo plano con parapeto y soportes inclinados para paneles). En techos compatibles (`teja-asfaltica`, `teja-cemento`, `zinc`), aplica automáticamente tonos oscuros cuando `aesthetics > 5`.
  3. **Equipamiento mural lateral diferencial:** instala o retira de forma independiente en el muro derecho el inversor oscuro con LED verde (al elegir cualquier sistema, `0.42 s` ease-out) y hasta **3 módulos de batería mural blanca** con barra vertical LED verde (`batteryModules = min(3, batteryCount)`, `0.42 s` con retardo escalonado de `0.14 s` al añadir / `0.10 s` al retirar) sin reiniciar nunca módulos ya instalados.
  4. **Hasta 20 paneles solares rectangulares con animación diferencial desordenada:** dispuestos en 1 fila (`<= 6` paneles) o 2 filas (`> 6` paneles), donde solo los paneles nuevos descienden desde `+165` en Z en orden aleatorio (`delay = rank * 0.14 s`, duración `0.72 + (i % 4) * 0.08 s`, rebote de `3.0` unidades e hilos guía punteados) y solo los sobrantes se retraen (`delay = rank * 0.09 s`), cambiando su paleta entre `Tier 1` (`#12325c` / borde `#e2e8f0`) y `Full Black` (`#0b101b` / borde `#273043`).
- **RF-6 (Adaptación móvil `<= 900 px` y revelación en Paso 7):** MIENTRAS el ancho de pantalla sea `<= 900 px`, EL SISTEMA oculta el panel izquierdo `.house-pane`, muestra `.mobile-brand-bar` con el lockup `PANELIOS` (`<Link href="/">`) y un resumen dinámico (`Paso X/7` o `${panels} paneles · ${sistema || 'Solar'}`), y al ingresar al Paso 7 muestra el contenedor `.mobile-final-house` (`height: 240px`) renderizando la misma escena isométrica 2.5D construida.

### Flujo exacto de 7 pasos, validaciones e interacciones

- **RF-7 (Paso 1 — Relación con la propiedad y bloqueo de arrendatario):** EN el Paso 1, EL SISTEMA presenta el único encabezado `<h1>` de la página (`¿Cuál es tu relación con la propiedad?`), el subtítulo literal y las 3 tarjetas (`Soy dueño/a de la propiedad`, `Estoy cotizando para un tercero`, `Soy arrendatario/a`) inicialmente sin selección y con `Siguiente →` deshabilitado y `← Anterior` deshabilitado.
  - CUANDO el usuario selecciona `Soy arrendatario/a`, EL SISTEMA muestra el aviso de bloqueo rojo (`#tenantNotice`) con el texto literal del archivo fuente, actualiza el estado del escenario a `Requiere autorización del dueño` y mantiene `Siguiente →` deshabilitado.
  - CUANDO el usuario selecciona `Soy dueño/a de la propiedad` o `Estoy cotizando para un tercero`, EL SISTEMA oculta `#tenantNotice`, actualiza el estado del escenario a `Propiedad verificada` y habilita `Siguiente →`.
- **RF-8 (Paso 2 — Combobox de 37 comunas, distribuidoras dinámicas, geocodificación y mapa satelital):** EN el Paso 2 (`¿Dónde está ubicada tu casa?`), EL SISTEMA provee:
  1. **Combobox buscable de las 37 comunas del Gran Santiago** (valor inicial `La Florida`, coordenadas `-33.5227, -70.5983`, distribuidora inicial `Enel`): despliega todas las comunas al enfocar o pulsar el botón `Mostrar comunas`, filtra con debounce de **`300 ms`** normalizando tildes (NFD) y mayúsculas, muestra `No se encontraron comunas` si no hay coincidencias, y cierra al elegir una comuna o hacer clic fuera. Al seleccionar una comuna, actualiza las coordenadas a 4 decimales, desplaza el mapa satelital (`zoom 16`) y reposiciona el pin.
  2. **Selector condicional de distribuidora eléctrica:** en las **4 comunas multi-distribuidora** (`Puente Alto`: CGE/EEPA; `Maipú`: Enel Distribución/CGE; `Lo Barnechea`: Enel Distribución/Luz Andes; `La Granja`: Enel Distribución/CGE) despliega los botones de elección con el texto `${comuna} tiene más de una distribuidora eléctrica. Elige cuál aparece en tu boleta:` y **deshabilita `Siguiente →`** mientras no se elija una distribuidora (salvo si está activo `Sin conexión`). CUANDO el usuario hace clic en un chip de distribuidora en Paso 2, EL SISTEMA selecciona esa distribuidora, desactiva `Sin conexión` (actualizando la etiqueta del toggle a `'No'`, ocultando `#offgridAutoNotice`), rehabilita la tarjeta `On-Grid` del Paso 5 y actualiza la visualización de consumo. En las 6 comunas 100 % CGE asigna `CGE` automáticamente y en las 27 restantes asigna `Enel` (salvo si está activo `Sin conexión`).
  3. **Búsqueda de dirección escrita vía Nominatim:** permite ingresar la dirección y buscar con el botón `Buscar` o la tecla `Enter` contra `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=cl&q=${direccion}, ${comuna}, Chile`, mostrando los 4 mensajes literales de estado (dirección vacía, buscando, ubicada con `zoom 18` y coordenadas a 5 decimales, no encontrada o error de red).
  4. **Mapa satelital interactivo Leaflet 1.9.4 + Esri World Imagery (`height: 220px`) con carga asíncrona:** carga la hoja de estilos `https://unpkg.com/leaflet@1.9.4/dist/leaflet.css` y el script `https://unpkg.com/leaflet@1.9.4/dist/leaflet.js` mediante `next/script` con `strategy="afterInteractive"`. Inicializa el mapa al entrar al Paso 2 en `zoom 17` con pin circular dorado (`20 × 20 px`, `#f59e0b`, borde `#ffffff`) arrastrable y reubicable mediante clic en cualquier punto del mapa, actualizando en vivo las coordenadas mostradas; SI el usuario llega al Paso 2 antes de que Leaflet termine de cargar, el callback `onLoad` de `next/script` invoca automáticamente `initMap()` al finalizar la carga.
- **RF-9 (Paso 3 — Material del techo):** EN el Paso 3 (`¿De qué material es el techo de tu casa?`), EL SISTEMA presenta las 6 tarjetas en grilla de 2 columnas (1 en móvil) con sus muestras de color y subtítulos literales (`Teja chilena`, `Teja asfáltica`, `Zinc`, `Pizarreño`, `Teja de cemento`, `Losa de cemento`). CUANDO el usuario selecciona un material, EL SISTEMA dispara la animación de instalación de techo en el escenario, actualiza los paneles si ya había paneles visibles, actualiza `#stageStatus` literalmente a `` `Instalando techo de ${ROOF_NAMES[state.roof].toLowerCase()}` `` (por ejemplo, `Instalando techo de zinc metálico` para `zinc`, `Instalando techo de teja chilena`, `Instalando techo de teja asfáltica`, `Instalando techo de pizarreño`, `Instalando techo de teja de cemento`, `Instalando techo de losa de cemento`) y habilita `Siguiente →`. SI el material seleccionado es `Pizarreño`, ENTONCES EL SISTEMA muestra además el aviso técnico ámbar (`#pizarrenoNotice`) sin bloquear el avance.
- **RF-10 (Paso 4 — Gasto mensual / kWh, retardo de 500 ms y toggle Off-Grid):** EN el Paso 4 (`¿Cuál es tu gasto mensual de electricidad?`), EL SISTEMA presenta:
  1. Al ingresar al Paso 4 (`goToStep(4)`), EL SISTEMA actualiza `#stageStatus` literalmente a `${panels} paneles en tu techo` si `panels > 0` o a `Mueve la barra de gasto mensual para instalar paneles` si `panels === 0`.
  2. Conmutador de modo `Cuenta en CLP` (`0` a `260.000`, paso `5.000`, valor inicial `0`) y `Consumo en kWh` (`0` a `1.600`, paso `25`), convirtiendo ambos valores en vivo al mover el slider usando `buyRate` de la distribuidora activa (`kwhMonth = Math.round(clp / buyRate)` en modo CLP; `billClp = Math.round((kwh * buyRate) / 5000) * 5000` en modo kWh) y mostrando los equivalentes literales. Al alternar desde `Consumo en kWh` de vuelta a `Cuenta en CLP`, EL SISTEMA preserva literalmente el valor actual de `state.billClp` (ya redondeado a múltiplos de `$5.000`) y posiciona el slider en dicho valor sin recalcularlo hasta que el usuario mueva el slider.
  3. CUANDO el usuario suelta el control deslizante (`change`), EL SISTEMA actualiza `#stageStatus` a `Calculando ${panels} paneles...` (o `Ajusta tu gasto mensual para ver paneles` si `panels === 0`) y tras **`500 ms`** ejecuta la animación diferencial de paneles en el techo y actualiza `#stageStatus` a `${panels} paneles (${panelWatts}W) en tu techo` (o `Sin paneles asignados` si `panels === 0`).
  4. Toggle **`Donde vivo no llega conexión eléctrica (Off-Grid)`** (`No` / `Sí · Off-Grid`): al activarse fija `utility = 'Sin conexión'`, cambia la etiqueta a `Sí · Off-Grid`, muestra el aviso verde `#offgridAutoNotice`, deshabilita la opción `On-Grid` del Paso 5 y preselecciona `Off-Grid` (disparando la animación de inversor y baterías). Al desactivarse, replica literalmente `cotizador-panelios-source.html:2235`: asigna la distribuidora por defecto de la comuna o, si es multi-distribuidora, `MULTI_UTILITY_COMUNAS[comuna][0]` (con respaldo `'Enel'`), cambia la etiqueta a `No`, oculta `#offgridAutoNotice`, rehabilita `On-Grid` y **conserva `state.system` actual** sin resetearlo automáticamente.
  5. EL SISTEMA habilita `Siguiente →` únicamente mientras `billClp > 0`.
- **RF-11 (Paso 5 — Tipo de sistema):** EN el Paso 5 (`¿Qué tipo de sistema solar buscas?`), EL SISTEMA presenta las 3 tarjetas literales (`On-Grid` con etiqueta `Máximo ahorro`, `Híbrido` con etiqueta `Oasis de luz`, y `Off-Grid`). CUANDO el usuario elige un sistema habilitado, EL SISTEMA ejecuta la sincronización diferencial de inversor y baterías en el muro de la casa, actualiza `#stageStatus` a `Inversor On-Grid añadido al muro` o `Inversor ${sys} + batería instalados` y habilita `Siguiente →`.
- **RF-12 (Paso 6 — Preferencia estética del 1 al 10):** EN el Paso 6 (`Del 1 al 10, ¿cuánto te importa que se vea el panel solar?`), EL SISTEMA muestra:
  1. Indicador `${aesthetics} / 10` (por defecto `5 / 10`), insignia `#aesBadge` (`Monocristalino 580W` con fondo `rgba(16, 185, 129, 0.12)` y tinta `#059669` en `1..5`; `Full Black 445W` con fondo `rgba(15, 23, 42, 0.10)` y tinta `#0b1526` en `6..10`), los 10 botones `1` a `10` y la leyenda (`1 · Priorizo solo rendimiento` / `10 · Máxima integración estética`).
  2. Aviso `#aesInfo` con sus **4 estados literales exactos**:
     - Estado inicial antes de pulsar un botón de estética: `Usando paneles Tier 1 Monocristalino 580W. Sube sobre 5 para cambiar a Full Black 445W.`
     - Al pulsar un valor `> 5` con techo compatible (`teja-asfaltica`, `teja-cemento`, `zinc`): `Activamos ${panels} paneles Full Black (445W) y teja negra compatible para máxima elegancia.`
     - Al pulsar un valor `> 5` con techo no compatible: `Activamos ${panels} paneles Full Black (445W) con marco negro anodizado.`
     - Al pulsar un valor `<= 5`: `Usando ${panels} paneles Tier 1 Monocristalino (580W) para máxima potencia por panel.`
  3. CUANDO el usuario selecciona un valor, EL SISTEMA actualiza al instante el modelo y cantidad de paneles en el techo, aplica teja/acabado negro si `aesthetics > 5` y el techo es compatible, actualiza `#stageStatus` literalmente a `Actualizado a ${panels} paneles Full Black` (si `> 5`) o `Actualizado a ${panels} paneles Tier 1 (580W)` (si `<= 5`), actualiza el tooltip y los cálculos, y mantiene `Siguiente →` habilitado.
- **RF-13 (Paso 7 — Resumen final, tooltip de ahorro y envío con respaldo en API):** EN el Paso 7 (`Tu casa Panelios está lista`), EL SISTEMA oculta el botón `Siguiente →` conservando `← Anterior` habilitado para editar pasos previos, actualiza `#stageStatus` a `Tu casa Panelios configurada` y muestra:
  1. En móvil (`<= 900 px`), el lienzo con la casa 2.5D construida.
  2. **Banner de inversión (`.cost-banner`):** etiqueta `Estimación de instalación`, monto total `${totalCostClp.toLocaleString('es-CL')} CLP` y detalle `Sistema ${sys}` (sin desgloses de multiplicaciones ni leyendas adicionales).
  3. **Cuatro tarjetas de resumen (`.summary-grid`):**
     - `Tecnología`: lista en negrita con `${panels} paneles solares`, `Inversor ${sys} ${invKw} kW` y, si `batteryCount > 0`, `${batteryCount} ${batteryCount === 1 ? 'batería' : 'baterías'} (${batteryCount * 6} kWp)`.
     - `Tipo de paneles`: únicamente `Full Black 445W` o `Tier 1 Monocristalino 580W`.
     - `Ahorro`: `${monthlyBenefitClp} / mes`, `${annualSavingsClp} / año`, píldora verde `+$${surplusClpMonth} / mes a favor` únicamente cuando `canInject && surplusClpMonth > 0`, y botón `i` (`aria-label="Detalle del cálculo de ahorro mensual"`) con el tooltip dinámico exacto `#savingsCalcTooltip` para escenarios con inyección Net Billing y para escenarios Off-Grid / Sin conexión. Manteniendo intacta la grilla de 2 columnas `.summary-grid` y todo el diseño del HTML en escritorio y móvil, únicamente bajo `@media (max-width: 520px)` EL SISTEMA posiciona `#savingsCalcTooltip` relativo a su *containing block* `button.info-trigger` con `left: calc(-50vw + 61px); right: auto; width: min(265px, calc(100vw - 48px)); max-width: calc(100vw - 48px)` para alinearlo a `24 px` del borde izquierdo con `0 px` de desborde lateral en el rango `320–520 px` (incluido `360×640`).
     - `Retorno de inversión`: duración formateada en años y meses (`X mes(es)`, `Y año(s)`, `Y año(s) y M mes(es)`, o `—`).
  4. **Formulario final de contacto (`#finalForm`) y contrato exacto de `POST /api/cotizaciones`:** campos obligatorios `Tu nombre` (`Ej. Francisca Soto`), `WhatsApp / Teléfono` (`+56 9 1234 5678`) y `Correo para recibir tu cotización formal` (`nombre@correo.com`), y botón `Recibir cotización formal de Panelios`.
     - CUANDO el usuario envía `#finalForm` válido por primera vez, EL SISTEMA muestra de inmediato `#sentBanner` (`✓ ¡Cotización enviada! Un ingeniero de Panelios revisará la ubicación satelital de tu techo y te enviará la propuesta formal.`), cambia el texto del botón a `✓ Solicitud enviada`, marca `hasSubmitted = true` y despacha un único `POST /api/cotizaciones` no bloqueante con el payload JSON exacto:
       ```json
       {
         "source": "cotizador-interactivo-panelios",
         "owner": "owner | third",
         "ubicacion": { "comuna": "string", "address": "string", "lat": 0, "lng": 0, "utility": "string" },
         "consumo": { "billMode": "clp | kwh", "billClp": 0, "kwhMonth": 0 },
         "sistema": "On-Grid | Híbrido | Off-Grid",
         "techo": "teja-chilena | teja-asfaltica | zinc | pizarreno | teja-cemento | losa-cemento",
         "estetica": 5,
         "calculo": {
           "panels": 0,
           "panelWatts": 580,
           "panelType": "string",
           "kwp": 0,
           "estKwhMonth": 0,
           "inverterLabel": "string",
           "batteryCount": 0,
           "batteryKwh": 0,
           "totalCostClp": 0,
           "monthlyBenefitClp": 0,
           "annualSavingsClp": 0,
           "surplusClpMonth": 0,
           "paybackYears": 0
         },
         "contacto": { "nombre": "string", "telefono": "string", "email": "string" }
       }
       ```
     - SI el usuario vuelve a enviar `#finalForm` (doble clic o re-envío sin recargar la página) mientras `hasSubmitted === true`, ENTONCES EL SISTEMA mantiene visible `#sentBanner` y el texto `✓ Solicitud enviada` **sin** disparar llamadas duplicadas a `POST /api/cotizaciones`.

### Fórmulas exactas de dimensionamiento, precios y ahorro

- **RF-14 (Motor determinista de dimensionamiento, precios y Net Billing):** EL SISTEMA calcula todos los valores de `/cotizador` aplicando **exactamente** las siguientes fórmulas sin modificar ninguna constante:
  1. `wattsNeeded = billClp / 17.6`; `kwpNeeded = wattsNeeded / 1000`.
  2. `panelWatts = aesthetics > 5 ? 445 : 580`; `panels = billClp <= 0 ? 0 : Math.max(1, Math.min(20, Math.ceil(wattsNeeded / panelWatts)))`.
  3. `kwp = (panels * panelWatts) / 1000`; `estKwhMonth = Math.round(kwp * 126)`.
  4. Potencia del inversor: `3 kW` (`kwp <= 3.2`), `5 kW` (`3.2 < kwp <= 5.2`), `8 kW` (`5.2 < kwp <= 8.2`), `10 kW` (`kwp > 8.2`).
  5. Baterías y costos:
     - `On-Grid`: `$850.000 CLP/kWp`, `0` baterías.
     - `Híbrido` y `Off-Grid`: `$920.000 CLP/kWp` + `$1.300.000 CLP` por batería, con `batteryCount = kwp > 0 ? Math.max(1, Math.ceil(kwp / 6)) : 1`, cobertura `batteryCount * 6 kWp` y `batteryModules = Math.min(3, batteryCount)` dibujados en muro.
     - `totalCostClp = kwp > 0 ? Math.round(kwp * pricePerKwp) + batteryCount * 1300000 : 0`.
  6. Ahorro y retorno:
     - `canInject = sys !== 'Off-Grid' && utility !== 'Sin conexión'`.
     - `surplusKwp = kwp > 0 ? Math.max(0, kwp - kwpNeeded) : 0`.
     - `surplusKwhMonth = canInject ? Math.round(surplusKwp * 126) : 0`.
     - `surplusClpMonth = canInject ? Math.round(surplusKwp * 126 * tariff.injectRate) : 0`.
     - `billCoveredClp = kwp > 0 ? billClp : 0`; `monthlyBenefitClp = billCoveredClp + surplusClpMonth`; `annualSavingsClp = monthlyBenefitClp * 12`.
     - `paybackYears = (annualSavingsClp > 0 && totalCostClp > 0) ? totalCostClp / annualSavingsClp : 0`.

### No regresión e integridad del sitio

- **RF-15 (No regresión de rutas existentes y actualización de documentación y pruebas):** EL SISTEMA **no modifica** Inicio (`/`), `/soluciones`, `/financiamiento`, `/nosotros`, `Navbar`, `Footer` ni el endpoint `/api/cotizaciones`. EL SISTEMA actualiza:
  1. `DESIGN.md` para documentar el nuevo cotizador interactivo de 7 pasos y retirar referencias al antiguo `RoofMapPicker` y a la fórmula anterior.
  2. `src/app/__tests__/subpage-layout-css.test.ts`: retira el requisito heredado de `.subpage-container` sobre `src/app/cotizador/page.tsx` y las aserciones de clases exclusivas retiradas del viejo cotizador, reemplazándolas por el contrato CSS de Spec 007 (`cotizador.css` encapsulado bajo `.panelios-cotizador-root`, `overflow-x: clip` en `globals.css` y preservación de clases compartidas de `/financiamiento`, `/nosotros` y `/soluciones`).
  3. `src/app/__tests__/SubpagesPalette.test.tsx`: retira las aserciones del viejo cotizador y del viejo `RoofMapPicker` / `.btn-whatsapp` / `.blocker-banner` (incluida la prueba de foco de `.roof-map-box` que residía en el bloque de `Soluciones`), y agrega cobertura para el nuevo cotizador, preservando `0` menciones a `Solar Wave` y `0` folios `SW-`.

## Requisitos no funcionales

- **RNF-1 (Auditoría de paleta y aislamiento de estilos):** Todo el código fuente bajo `src/` mantiene **`0` apariciones** de los 21 colores heredados retirados verificados por la suite de paleta. Todos los estilos específicos de `/cotizador` viven en `src/app/cotizador/cotizador.css` estrictamente encapsulados bajo `.panelios-cotizador-root` (incluidos `*`, variables y `input[type="range"]`) sin fuga de estilos ni afectación a `html, body` en el resto de las rutas.
- **RNF-2 (Responsividad sin desborde):** `/cotizador` se renderiza sin desborde horizontal desde `360×640` (móvil estrecho) hasta `1440 px+` (escritorio), respetando exactamente el punto de quiebre `@media (max-width: 900px)` del archivo fuente y aplicando únicamente el anclaje de seguridad `@media (max-width: 520px)` sobre `#savingsCalcTooltip` para evitar su recorte lateral en `360 px`.
- **RNF-3 (Accesibilidad y navegación por teclado):** Todos los controles interactivos (tarjetas, combobox de comunas, buscador de dirección, botones de distribuidora, slider, escala estética, tooltips `i` accesibles por `:focus-visible`, botones `← Anterior` / `Siguiente →`, formulario final y enlace `PANELIOS` hacia `/`) son operables mediante teclado, heredan `:focus-visible` de `globals.css` y cuentan con etiquetas accesibles descriptivas (`label`, `aria-label`, `role="listbox"`, `role="tooltip"`).
- **RNF-4 (Limpieza de recursos y resiliencia en entornos sin Canvas/Leaflet):** Al desmontar `/cotizador`, EL SISTEMA cancela el bucle `requestAnimationFrame`, limpia todos los temporizadores pendientes (debounce de `300 ms`, retardo de `500 ms` de paneles, inicializaciones diferidas), desconecta los listeners globales (`resize`, `click` de documento) y destruye la instancia del mapa Leaflet sin fugas de memoria. Cuando `getContext("2d")` o la librería Leaflet no estén disponibles (por ejemplo, en pruebas automatizadas JSDOM o ante fallo de carga externa), la página opera de forma segura sin lanzar excepciones.
- **RNF-5 (Verificación automatizada completa):** La suite completa de pruebas (`npm test`, incluyendo auditoría de paleta y pruebas unitarias/integración del nuevo cotizador), la comprobación estricta de tipos (`npm run typecheck`) y la compilación de producción (`npm run build`) finalizan en verde sin errores.

## Casos límite

- **CL-1 (Arrendatario que cambia de opinión a Tercero o Dueño):** SI el usuario selecciona `Soy arrendatario/a` en Paso 1 (mostrando el bloqueo y deshabilitando `Siguiente →`) y luego selecciona `Estoy cotizando para un tercero` o `Soy dueño/a de la propiedad`, ENTONCES el aviso de bloqueo se oculta de inmediato, el estado cambia a `Propiedad verificada` y `Siguiente →` se habilita.
- **CL-2 (Cambio de comuna hacia y desde una de las 4 comunas multi-distribuidora):** SI el usuario cambia de `La Florida` (`Enel`) a `Puente Alto` (`CGE` / `EEPA`), ENTONCES `utility` se reinicia a `null`, se muestra el selector de 2 distribuidoras y `Siguiente →` se deshabilita hasta elegir `CGE` o `EEPA`. SI el usuario ya tenía seleccionado `CGE` en `El Bosque` y cambia a `Maipú` (`Enel` / `CGE`), ENTONCES `CGE` sigue siendo válida y seleccionada. SI tenía activo `Sin conexión`, cambiar de comuna no sobrescribe `Sin conexión`.
- **CL-3 (Fallo o resultado vacío en Nominatim):** SI el usuario busca una dirección inexistente o el servicio externo Nominatim falla o devuelve error HTTP, ENTONCES el cotizador muestra el mensaje correspondiente en `#addrStatus` sin lanzar errores no controlados y permite continuar posicionando el pin manualmente en el mapa.
- **CL-4 (Carga diferida o fallo al cargar Leaflet / teselas satelitales):** SI el usuario entra al Paso 2 antes de que el script de Leaflet (`afterInteractive`) termine de cargar, ENTONCES la vista no falla y al dispararse `onLoad` se invoca `initMap()` automáticamente. SI el script de Leaflet nunca logra cargarse (offline o CDN caído), ENTONCES el Paso 2 no lanza excepciones, mantiene visibles las coordenadas de la comuna seleccionada y permite completar la cotización sin bloquear el avance.
- **CL-5 (Slider movido repetidamente antes de 500 ms, cambio CLP↔kWh o regreso a `$0`):** SI el usuario mueve y suelta el slider varias veces seguidas en menos de `500 ms`, ENTONCES cada nuevo movimiento cancela el temporizador previo y solo se dispara la animación diferencial `500 ms` después del último `change`. SI el usuario cambia de `Consumo en kWh` a `Cuenta en CLP`, `state.billClp` mantiene su valor redondeado a `$5.000` sin recalcularse hasta mover el slider. SI el usuario regresa el gasto a `$0` (o `0 kWh`), ENTONCES `Siguiente →` vuelve a deshabilitarse y los paneles se retraen a `0`.
- **CL-6 (Tope máximo de 20 paneles y cambio de estética de 580W a 445W):** SI el usuario configura un gasto alto (p. ej. `$260.000 CLP`) y sube la estética de `5` (`580W`) a `6+` (`445W`), ENTONCES la cantidad de paneles nunca supera el límite de `20`, solo los paneles adicionales descienden (sin reiniciar los ya instalados), y el techo adopta acabado negro únicamente si es `teja-asfaltica`, `teja-cemento` o `zinc` (nunca en `teja-chilena`, `pizarreno` ni `losa-cemento`).
- **CL-7 (Activación/desactivación de `Sin conexión` y selección de chip de distribuidora en Paso 2):** SI el usuario había seleccionado `On-Grid`, vuelve al Paso 4 y activa `Donde vivo no llega conexión eléctrica (Off-Grid)`, ENTONCES el sistema cambia automáticamente a `Off-Grid`, deshabilita `On-Grid`, anima las baterías en el muro y el cálculo de ahorro muestra `0` excedente inyectable y el tooltip Off-Grid. SI luego desactiva el toggle en una comuna multi-distribuidora (p. ej. `Puente Alto`), `utility` toma `MULTI_UTILITY_COMUNAS[comuna][0]` (`CGE`), `On-Grid` vuelve a habilitarse y `state.system` actual (`Off-Grid`) se conserva. SI en lugar de desactivar el toggle el usuario vuelve al Paso 2 y pulsa un chip de distribuidora, ENTONCES `Sin conexión` se desactiva automáticamente (`No`, aviso oculto) y `On-Grid` vuelve a habilitarse.
- **CL-8 (Fallo de `/api/cotizaciones` y protección contra doble envío en Paso 7):** SI `POST /api/cotizaciones` falla por error de red o HTTP 500 al enviar `#finalForm`, ENTONCES el usuario igualmente ve la confirmación inmediata `#sentBanner` y el botón `✓ Solicitud enviada` sin errores visibles ni bloqueos. SI el usuario hace doble clic o vuelve a enviar `#finalForm` sin recargar, ENTONCES `hasSubmitted` evita enviar una segunda petición `POST /api/cotizaciones`.
- **CL-9 (Regreso desde Paso 7 a pasos anteriores):** SI el usuario pulsa `← Anterior` desde el Paso 7 y modifica techo, consumo, sistema o estética, ENTONCES al volver al Paso 7 el costo total, la lista de tecnología, el tipo de paneles, el ahorro/excedente, el tooltip y el retorno de inversión reflejan exactamente los valores recalculados.

## Fuera de alcance

- Modificar Inicio (`/`), `/soluciones`, `/financiamiento`, `/nosotros` (incluidos su copy, tarjetas y estructura actuales), `Navbar`, `Footer` o el contrato del endpoint `/api/cotizaciones`.
- Reintroducir elementos del antiguo cotizador (selección de región fuera del Gran Santiago, bloqueo de departamentos, distancia al medidor, método de pago, plazo de instalación, botones WhatsApp/`mailto:` o barra lateral de contacto).
- Agregar barra de navegación fija externa, pie de página, banners promocionales o pasos adicionales dentro de `/cotizador` que rompan la fidelidad 1:1 del archivo entregado.
- Cambiar fórmulas de dimensionamiento, precios por kWp/batería, tarifas Nov 2026 o textos literales del archivo fuente.

## Criterios de finalización

1. La ruta `/cotizador` exporta el `<title>` literal `"PANELIOS — Cotizador Solar Interactivo"` desde un Server Component y reproduce fielmente **1:1** la apariencia, estructura 50/50 Split-Screen con `position: sticky` operativo en escritorio (y vista móvil `<= 900 px` con revelación de la casa en Paso 7 y tooltip `#savingsCalcTooltip` sin recorte en `360×640`), paleta, textos literales, tooltips, validaciones, fórmulas y animaciones isométricas 2.5D del archivo HTML entregado, sin `Navbar` ni `Footer` externos y con el lockup `PANELIOS` enlazado a `/`.
2. El antiguo cotizador, `src/components/RoofMapPicker.tsx` y sus clases exclusivas huérfanas en `src/app/globals.css` están completamente eliminados del repositorio, mientras `/`, `/soluciones`, `/financiamiento` y `/nosotros` permanecen sin modificaciones ni regresiones visuales o funcionales.
3. Todas las pruebas unitarias e integración para las fórmulas exactas (dimensionamiento 580W/445W, tope 20 paneles, inversor 3/5/8/10 kW, precios On-Grid/Híbrido/Off-Grid y baterías, tarifas Nov 2026 de las 4 distribuidoras + Sin conexión, saldo a favor Net Billing y retorno de inversión) y para el flujo interactivo de los 7 pasos (incluidos bloqueos, 37 comunas, 4 comunas multi-distribuidora, retardo `500 ms`, toggle Off-Grid y chips de distribuidora, estética `> 5`, tooltips y envío idempotente con payload exacto a `POST /api/cotizaciones`) pasan en verde, junto con las suites actualizadas `subpage-layout-css.test.ts` y `SubpagesPalette.test.tsx`.
4. `DESIGN.md` documenta el nuevo cotizador interactivo de 7 pasos, la auditoría de paleta reporta **`0` colores retirados** en todo `src/`, `cotizador.css` está encapsulado bajo `.panelios-cotizador-root` sin fugas globales, y no existen menciones a `Solar Wave` ni folios `SW-`.
5. `npm test`, `npm run typecheck` y `npm run build` finalizan exitosamente sin errores, y la verificación visual en escritorio y móvil (`360×640`) confirma fidelidad 1:1 y `0` desborde horizontal.

## Dudas abiertas

Ninguna. Todas las definiciones técnicas y las 2 integraciones funcionales mínimas (`.brand-lockup` como `<Link href="/">` y `POST /api/cotizaciones` no bloqueante al enviar `#finalForm`) fueron confirmadas y aprobadas explícitamente por el usuario.
