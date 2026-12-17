# Spec 008 — Rutas Dedicadas de Soluciones y Héroes Fotográficos Hiperrealistas

Estado: implementada

## Contexto y objetivo

Actualmente, las tres soluciones residenciales de **Panelios** (`On-Grid`, `Off-Grid` e `Híbrido`) conviven dentro de una sola página (`/soluciones`) sin una dirección web propia para cada una ni una portada fotográfica dedicada que muestre cómo se integra el equipamiento real (paneles solares en techo, inversor mural y, cuando corresponde, banco de baterías) en una vivienda.

Esta especificación persigue dos objetivos complementarios:

1. **Rutas dedicadas por solución:** habilitar una página propia, navegable y prerenderizable para cada solución solar residencial (`/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido`), transformando `/soluciones` en una página índice/catálogo limpia (conservando el carrusel de 2 paneles y convirtiendo las 3 tarjetas en enlaces directos hacia cada ruta, sin repetir debajo la maqueta 2.5D que ahora protagoniza cada subruta) y actualizando los puntos de entrada del sitio (barra de navegación y sección `#soluciones` en Inicio).
2. **Héroes fotográficos hiperrealistas con carrusel de 3 imágenes aprobadas por solución:** dotar a cada una de las tres rutas dedicadas de una portada (Hero) a pantalla completa que replique exactamente la estructura visual, tipográfica, de contraste, controles de galería, efecto Ken Burns y comportamiento de barra de navegación del Hero de la página principal (`/`), rotando **3 fotografías hiperrealistas aprobadas por ruta** (9 imágenes finales en total) seleccionadas explícitamente por el usuario mediante una compuerta previa de aprobación visual.

## Usuarios

- **Propietarios de viviendas urbanas o rurales en Santiago (37 comunas):** personas que evalúan instalar energía solar en su casa y desean comprender de forma directa qué incluye y cómo funciona la alternativa específica que les interesa (`On-Grid`, `Off-Grid` o `Híbrido`) antes de pasar al cotizador en línea.
- **Visitantes que llegan por enlace directo o búsqueda orgánica:** personas que acceden directamente a `/soluciones/on-grid`, `/soluciones/off-grid` o `/soluciones/hibrido` y esperan una portada clara, información propia de esa solución, visualización limpia del flujo energético y acceso inmediato a cotizar.
- **Responsable del proyecto (aprobador visual):** quien revisa las propuestas fotográficas preliminares y aprueba o rechaza cada imagen hasta completar exactamente 3 imágenes aprobadas por solución antes de su incorporación definitiva al repositorio y a las portadas.

## Historias de usuario

- **HU-1.** Como propietario interesado en reducir mi cuenta mensual conectado a la red, quiero acceder directamente a `/soluciones/on-grid` para ver viviendas reales con paneles e inversor (sin baterías) en un Hero rotativo de 3 fotos, entender cómo funciona el sistema y pasar a cotizar con un clic.
- **HU-2.** Como propietario de una vivienda o parcela sin conexión confiable a la red, quiero acceder directamente a `/soluciones/off-grid` para visualizar viviendas en parcelas del sur de Chile con paneles, inversor y banco de baterías, comprender su operación día/noche y cotizar mi proyecto.
- **HU-3.** Como propietario que busca ahorro diario y respaldo ante cortes eléctricos o sismos, quiero acceder directamente a `/soluciones/hibrido` para ver casas urbanas chilenas con Cordillera de los Andes, paneles, inversor y batería inteligente en pared lateral, revisar su maqueta energética limpia y avanzar al cotizador.
- **HU-4.** Como visitante que navega desde la barra superior, el menú móvil, la página principal (`/`) o el catálogo (`/soluciones`), quiero que elegir `On-Grid`, `Off-Grid` o `Híbrido` me lleve a su ruta dedicada sin errores ni pasos intermedios innecesarios.
- **HU-5.** Como responsable del proyecto, quiero revisar y aprobar **3 fotografías hiperrealistas por cada solución** (9 finales en total, en formato panorámico `16:9`, incluyendo al menos 1 casa suburbana de un solo piso por solución) antes de que entre ninguna imagen al repositorio.

## Definiciones

- **Compuerta de aprobación de imágenes preliminares:** etapa obligatoria y previa a la integración en la cual se generan y presentan propuestas fotográficas hiperrealistas `16:9` exclusivamente en el directorio de artefactos fuera del repositorio hasta contar con **3 imágenes aprobadas explícitamente por el usuario para cada solución** (**9 imágenes finales en total**). Solo las 9 imágenes aprobadas se copian al repositorio (`public/assets/solutions/on-grid-1.jpg`..`on-grid-3.jpg`, `public/assets/solutions/off-grid-1.jpg`..`off-grid-3.jpg`, `public/assets/solutions/hibrido-1.jpg`..`hibrido-3.jpg`); ninguna propuesta descartada entra jamás al repositorio.
- **Equipamiento y ambientación visible por solución:**
  - **On-Grid:** vivienda residencial (incluyendo al menos 1 casa suburbana de un solo piso) + paneles solares en la cubierta + inversor solar mural visible (sin banco de baterías).
  - **Off-Grid:** parcelas del sur de Chile (incluyendo al menos 1 vivienda residencial de un solo piso) + paneles solares en la cubierta + inversor solar mural visible + banco de baterías mural visible, sin dependencia de red pública.
  - **Híbrido:** casa urbana chilena con Cordillera de los Andes (incluyendo al menos 1 casa suburbana de un solo piso) + paneles solares en la cubierta + inversor solar híbrido y batería inteligente visibles en pared lateral oblicua.
- **Estructura Hero de Inicio (versión carrusel de 3 fotos en soluciones):** portada a pantalla completa (`100vh` / `100svh`, respaldo `#0b1526`) con carrusel rotativo de **3 fotografías** (crossfade `1.35s cubic-bezier(0.4, 0, 0.2, 1)`, `object-fit: cover`, `object-position: center 48%`, efecto Ken Burns `scale(1.0) → scale(1.06)` en `7s ease-out` sobre la diapositiva activa), doble velo arquitectónico oscuro `.hero-scrim`, bloque inferior `.hero-body` con titular `<h1>` + subtítulo breve a la izquierda y columna derecha `.hero-right-corner` con botón blanco en píldora `Cotizar` + flecha SVG hacia `/cotizador` y controles `.slide-controls` (3 barras `.slide-bar` / `.slide-bar-fill` con `SLIDE_DURATION = 5200 ms` y botón `.pause-btn` `❚❚`/`▶`), sin ventanas modales (`#quoteModal`).
- **Ruta Hero (`isHeroRoute(pathname)`):** conjunto cerrado de rutas que inician con portada fotográfica a pantalla completa y habilitan el comportamiento de barra fija de dos etapas: `"/"`, `"/soluciones/on-grid"`, `"/soluciones/off-grid"` y `"/soluciones/hibrido"`.
- **Superficie de barra sobre Hero (`hero-overlay` → pastilla flotante):** comportamiento de dos etapas y tres superficies regido por `heroThreshold = Math.max(0, heroHeight - navbarBottomOffset)`: transparente (`hero-overlay`) cuando `scrollY < 40 px` y `scrollY < heroThreshold`, pastilla oscura con glassmorphism (`dark-surface`) cuando `40 px <= scrollY < heroThreshold` o al solapar bandas oscuras (`[data-navbar-dark-section]`), y pastilla clara (`light-surface`) sobre secciones de fondo blanco.
- **Maqueta isométrica 2.5D limpia:** escenario animado `<SolutionCanvasStage />` propio de cada solución mostrado únicamente con el título de la solución arriba y el lienzo a ancho completo debajo, sin textos superpuestos, tarjetas laterales ni controles sobre el lienzo.

## Requisitos funcionales

### Compuerta de propuestas fotográficas preliminares

- **RF-1.** ANTES de incorporar cualquier fotografía al repositorio o a las rutas dedicadas de soluciones, EL SISTEMA (en el flujo de producción de activos) generará y presentará al usuario propuestas fotográficas hiperrealistas en relación de aspecto panorámica `16:9`, almacenadas únicamente en el directorio de artefactos fuera del repositorio, hasta reunir **3 imágenes explícitamente aprobadas por cada solución** (`On-Grid`, `Off-Grid`, `Híbrido`), totalizando **9 imágenes finales aprobadas**.
- **RF-2.** EL SISTEMA garantizará que, dentro de las 3 imágenes aprobadas de **cada** solución, **al menos 1 corresponda a una casa suburbana residencial de un solo piso**, y las otras 2 presenten variaciones arquitectónicas residenciales coherentes con el uso y contexto chileno de esa solución.
- **RF-3.** EL SISTEMA garantizará que cada propuesta fotográfica muestre de forma clara, proporcionada y realista los componentes y entorno propios de su solución:
  - Para `On-Grid`: casa residencial + paneles solares en el techo + inversor mural visible, **sin** baterías visibles.
  - Para `Off-Grid`: parcelas del sur de Chile + casa residencial + paneles solares en el techo + inversor mural visible + banco de baterías mural visible.
  - Para `Híbrido`: casa urbana chilena con Cordillera de los Andes + paneles solares en el techo + inversor mural híbrido y batería inteligente visibles en pared lateral oblicua.
- **RF-4.** EL SISTEMA garantizará que el encuadre `16:9` de todas las propuestas deje visibles y sin obstrucción el techo con paneles, el inversor y (si aplica) la batería en las zonas superior y central, reservando espacio visual despejado en el borde superior (para la barra de navegación) y en el tercio inferior (para el titular, subtítulo, botón `Cotizar` y controles del carrusel).
- **RF-5.** SI el usuario rechaza una o más propuestas preliminares de una solución, ENTONCES EL SISTEMA generará nuevas alternativas hasta completar las 3 aprobaciones de esa ruta; únicamente las **9 imágenes definitivas aprobadas** (3 por solución) se copiarán al repositorio en:
  - `public/assets/solutions/on-grid-1.jpg`, `public/assets/solutions/on-grid-2.jpg`, `public/assets/solutions/on-grid-3.jpg`
  - `public/assets/solutions/off-grid-1.jpg`, `public/assets/solutions/off-grid-2.jpg`, `public/assets/solutions/off-grid-3.jpg`
  - `public/assets/solutions/hibrido-1.jpg`, `public/assets/solutions/hibrido-2.jpg`, `public/assets/solutions/hibrido-3.jpg`
  asegurando que ninguna propuesta descartada entre al repositorio.
  - *Estado registrado de la compuerta (COMPLETADA Y APROBADA):* el usuario aprobó y entregó las **9 fotografías finales definitivas** con el siguiente mapeo exacto hacia `public/assets/solutions/`:
    - **On-Grid (`/soluciones/on-grid`):**
      - `public/assets/solutions/on-grid-1.jpg` ← foto #6 (`C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087298_9c20e935.jpg`)
      - `public/assets/solutions/on-grid-2.jpg` ← foto #7 (`C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087302_01e1ba72.jpg`)
      - `public/assets/solutions/on-grid-3.jpg` ← foto #8 (`C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087304_07a9a2ae.jpg`)
    - **Off-Grid (`/soluciones/off-grid`):**
      - `public/assets/solutions/off-grid-1.jpg` ← foto #3 (`C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087290_6eb6c9d8.jpg`)
      - `public/assets/solutions/off-grid-2.jpg` ← foto #4 (`C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087292_961cbb99.jpg`)
      - `public/assets/solutions/off-grid-3.jpg` ← foto #9 (`C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087320_212e7273.jpg`)
    - **Híbrido (`/soluciones/hibrido`):**
      - `public/assets/solutions/hibrido-1.jpg` ← foto #1 (`C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087272_9e55f470.jpg`)
      - `public/assets/solutions/hibrido-2.jpg` ← foto #2 (`C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087287_18a88137.jpg`)
      - `public/assets/solutions/hibrido-3.jpg` ← foto #5 (`C:/Users/danie/.gemini/antigravity/brain/594f6f19-bbf9-4573-a098-8fe238d710f8/.user_uploaded/media_1796414087294_7c81a2c9.jpg`)

### Rutas dedicadas, metadatos y navegación

- **RF-6.** EL SISTEMA expondrá tres rutas públicas dedicadas y prerenderizables estáticamente:
  - `/soluciones/on-grid`
  - `/soluciones/off-grid`
  - `/soluciones/hibrido`
- **RF-7.** EL SISTEMA asignará a cada ruta dedicada sus metadatos literales exclusivos de marca **Panelios** (sin el carácter `%` ni menciones a marcas retiradas):
  - **`/soluciones/on-grid`:**
    - `<title>`: `"Sistema On-Grid | Panelios — Energía Solar Residencial"`
    - `<meta name="description">`: `"Reduce tu cuenta de luz mes a mes con un sistema solar On-Grid conectado a la red y medición neta Net Billing en Chile. Cotiza en línea en CLP con Panelios."`
  - **`/soluciones/off-grid`:**
    - `<title>`: `"Sistema Off-Grid | Panelios — Autonomía Eléctrica Total"`
    - `<meta name="description">`: `"Independencia energética total para tu casa con paneles solares, inversor y banco de baterías sin depender de la red eléctrica. Cotiza en línea con Panelios."`
  - **`/soluciones/hibrido`:**
    - `<title>`: `"Sistema Híbrido | Panelios — Ahorro Diario y Respaldo Inteligente"`
    - `<meta name="description">`: `"Combina ahorro solar conectado a la red con batería inteligente de respaldo automático ante cortes y sismos. Cotiza tu sistema híbrido en Panelios."`
- **RF-8.** EL SISTEMA mantendrá `/soluciones` como página índice/catálogo funcional que conserva intacto el bloque superior con el carrusel de los 2 modelos de paneles solares (`Renesola 585W` y `Jinko All Black 445W`, cambio automático cada `15 s` y flechas laterales) y las 3 tarjetas de soluciones (`On-Grid`, `Off-Grid`, `Híbrido`), y **retira** la sección `.flow-diagram-section` (`<SolutionCanvasStage />`) de `/soluciones` debido a que cada solución exhibe ahora su propia maqueta isométrica 2.5D protagonista en su ruta dedicada.
- **RF-9.** CUANDO el usuario interactúe con cualquiera de las 3 tarjetas de soluciones en `/soluciones`, EL SISTEMA las renderizará como enlaces reales `<Link>` hacia `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido` respectivamente, con la etiqueta visible `"Explorar solución"` acompañada de flecha SVG, retirando `role="button"`, `aria-pressed` y el estado `.is-selected`, y navegando sin producir errores `404`.
- **RF-10.** CUANDO el usuario abra el submenú desplegable `Soluciones` en escritorio o los subenlaces `.mobile-sublinks` en el menú móvil de la barra de navegación, EL SISTEMA ofrecerá los 3 enlaces directos definidos en `SOLUTIONS_SUBMENU_ITEMS` (`src/lib/navbar-logic.ts`):
  - `On-Grid` → `/soluciones/on-grid`
  - `Off-Grid` → `/soluciones/off-grid`
  - `Híbrido` → `/soluciones/hibrido`
- **RF-11.** MIENTRAS el usuario se encuentre en `/soluciones`, `/soluciones/on-grid`, `/soluciones/off-grid` o `/soluciones/hibrido`, EL SISTEMA marcará el enlace padre `Soluciones` como activo (`aria-current="page"` y estilo activo correspondiente); además, CUANDO `pathname` coincida con una subruta dedicada de solución, EL SISTEMA marcará también con `aria-current="page"` el subenlace exacto dentro del dropdown de escritorio y dentro de `.mobile-sublinks`, cerrando automáticamente los menús al completar la navegación.
- **RF-12.** CUANDO el usuario haga clic en las filas `On-Grid`, `Off-Grid` o `Híbrido` de `HOME_SOLUTIONS` (`src/lib/home-data.ts`) en la sección `#soluciones` de Inicio (`/`), EL SISTEMA navegará directamente a `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido` respectivamente, preservando intacta la fila `Financiamiento` → `/financiamiento` y el elemento inactivo `Tecnologías` (`aria-disabled="true"`) en la barra de navegación.

### Estructura del Hero con carrusel de 3 imágenes en las 3 rutas de soluciones y comportamiento de la barra fija

- **RF-13.** EL SISTEMA renderizará en la parte superior de `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido` un componente Hero (`SolutionHero`) a pantalla completa (`min-height: 100vh` y `100svh`, fondo de respaldo `#0b1526`, reutilizando exactamente las clases `.hero` y `.oasis-accent` de `src/components/hero-section.css` sin crear nuevas reglas de `background-clip: text` en `hero-section.css`) que replique la estructura visual y mecánica de `HeroSection` de Inicio con **3 fotografías hiperrealistas aprobadas por solución**:
  - **Carrusel rotativo de 3 diapositivas:** transición crossfade de `1.35s cubic-bezier(0.4, 0, 0.2, 1)`, encuadre `object-fit: cover` y `object-position: center 48%`, efecto **Ken Burns (`scale(1.0) → scale(1.06)` en `7s ease-out`)** en la diapositiva activa, atributo `alt` descriptivo específico por solución y diapositiva, `loading="eager"` en la primera foto y `loading="lazy"` en las 2 restantes, más respaldo individual `onError` por diapositiva sobre `#0b1526`.
  - **Doble velo oscuro `.hero-scrim`** idéntico al Hero de Inicio.
  - **Bloque inferior `.hero-body`:**
    - Columna izquierda (`.hero-copy`): titular `<h1>` literal con la palabra clave envuelta en `<span className="oasis-accent">` y subtítulo literal:
      - **`/soluciones/on-grid`:**
        - `<h1>`: `Reduce tu cuenta con energía <span className="oasis-accent">solar</span> conectada a la red.`
        - Subtítulo: `"Tus paneles abastecen tu hogar de día, inyectan excedentes a la red eléctrica como crédito y compensan tu consumo nocturno."`
      - **`/soluciones/off-grid`:**
        - `<h1>`: `Independencia eléctrica <span className="oasis-accent">total</span> en cualquier lugar.`
        - Subtítulo: `"Genera tu propia electricidad de día, almacena el excedente en tu banco de baterías y disfruta energía continua día y noche sin conexión a la red."`
      - **`/soluciones/hibrido`:**
        - `<h1>`: `Ahorro diario y respaldo <span className="oasis-accent">inmediato</span> ante cortes.`
        - Subtítulo: `"Alimenta tu casa y carga tu batería inteligente de día, inyecta excedentes a la red y mantén tu hogar encendido automáticamente si se corta la luz."`
    - Columna derecha (`.hero-right-corner`): botón principal blanco en píldora `.btn-primary` `Cotizar` + flecha SVG hacia `/cotizador` y controles `.slide-controls` con **3 barras de progreso `.slide-bar` / `.slide-bar-fill`** y botón pausa/reanudar `.pause-btn`.
- **RF-14.** MIENTRAS el Hero de una ruta de solución esté montado, EL SISTEMA ejecutará exactamente la misma máquina de tiempo y controles que `HeroSection` de Inicio sobre sus **3 diapositivas** (excluyendo cualquier ventana modal `#quoteModal`):
  - Avance continuo vía `requestAnimationFrame` con `SLIDE_DURATION = 5200 ms` y recorte de delta `dt <= 100 ms`, actualizando el ancho porcentual de las 3 barras `.slide-bar-fill`.
  - Selección manual instantánea de cualquiera de las 3 fotografías al activar su `.slide-bar` (`aria-current="true"` en la activa).
  - Botón `.pause-btn` (`❚❚` / `▶`) con `aria-pressed` y `aria-label` dinámico (`"Pausar galería"` / `"Reanudar galería"`) para pausar o reanudar manualmente.
  - Pausa automática cuando `document.hidden === true`, reanudando al volver a primer plano únicamente si el usuario no había activado la pausa manual.
  - Bajo `prefers-reduced-motion: reduce`, el carrusel arranca pausado (`data-reduced-motion="true"`) y sin efecto Ken Burns, manteniendo operativa la selección manual con `.slide-bar` y la reanudación manual con `.pause-btn` (sin activar Ken Burns).
- **RF-15.** CUANDO el usuario haga clic o active con teclado el botón `Cotizar` del Hero en cualquiera de las 3 rutas de soluciones, EL SISTEMA navegará directamente a `/cotizador`.
- **RF-16.** MIENTRAS el usuario se encuentre en cualquier ruta reconocida por `isHeroRoute(pathname)` (`"/"`, `"/soluciones/on-grid"`, `"/soluciones/off-grid"` o `"/soluciones/hibrido"`), EL SISTEMA aplicará en `resolveNavbarSurface` (`src/lib/navbar-logic.ts`) y en el estado inicial de `Navbar` (`src/components/Navbar.tsx`, `heroHeight: isHeroRoute(pathname) ? 800 : 0`) el mismo comportamiento de dos etapas y tres superficies conservando intacta la regla de borde `heroThreshold = Math.max(0, heroHeight - navbarBottomOffset)`:
  - `dark-surface` si solapa una sección oscura (`[data-navbar-dark-section]`, como el pie de página).
  - `hero-overlay` (plana y transparente, logotipo y textos blancos) cuando `heroHeight > 0`, `scrollY < 40 px` y `scrollY < heroThreshold`.
  - `dark-surface` (pastilla flotante oscura con glassmorphism) cuando `heroHeight > 0` y `40 px <= scrollY < heroThreshold`.
  - `light-surface` (pastilla flotante clara con logotipo y textos `#0b1526`) en las secciones claras por debajo de `heroThreshold`.

### Contenido debajo del Hero en cada ruta dedicada

- **RF-17.** EL SISTEMA mostrará debajo del Hero de cada ruta dedicada una sección clara sobre `#ffffff` con la propuesta y los 3 beneficios clave literales de esa solución, **prohibiendo absolutamente el carácter `%`** (usando `"carga completa"` / `"autonomía total"` en lugar de `"100%"`) y cualquier término prohibido (`industrial`, `empresas`, `WhatsApp`, `testimonio`, `reseña`, `portafolio`):
  - **`/soluciones/on-grid`:**
    1. `"Consumo directo de la energía generada por tus paneles durante el día."`
    2. `"Inyección de excedentes desde el inversor hacia la red eléctrica bajo Net Billing."`
    3. `"Consumo nocturno desde la red descontando el crédito acumulado de día."`
  - **`/soluciones/off-grid`:**
    1. `"Autonomía completa sin depender de postes ni compañías distribuidoras."`
    2. `"Abastecimiento diurno directo junto con carga inteligente del banco de baterías."`
    3. `"Suministro nocturno íntegro respaldado por la energía almacenada en tu hogar."`
  - **`/soluciones/hibrido`:**
    1. `"Carga prioritaria de tu batería inteligente hasta carga completa antes de inyectar excedentes."`
    2. `"Inyección de excedentes a la red eléctrica para optimizar tu cuenta mensual."`
    3. `"Transferencia automática a batería en cortes nocturnos manteniendo tu casa encendida."`
- **RF-18.** EL SISTEMA presentará a continuación una sección protagonista compuesta **únicamente** por el título de la solución arriba y la maqueta isométrica 2.5D limpia `<SolutionCanvasStage />` correspondiente a esa solución (`"on-grid"`, `"off-grid"` o `"hibrido"`) a ancho completo debajo, sin tarjetas laterales, controles ni textos superpuestos sobre el lienzo.
- **RF-19.** EL SISTEMA incluirá debajo de la maqueta isométrica:
  1. Un bloque compacto de navegación cruzada hacia las otras 2 rutas de soluciones compuesto por **2 tarjetas sobre superficie clara** (`#f8fafc`, borde `1px solid #b6c2cc`, textos `#0f172a` / `#475569`), cada una mostrando el título de la solución destino, un resumen de 1 línea sin `%` ni términos prohibidos y el indicador `"Ver solución →"`.
  2. Un bloque de cierre CTA que reutiliza la clase clara existente `.cta-closing-banner` (superficie `#edf1f4`, sin `data-navbar-dark-section`) con titular `"Calcula tu sistema ideal en minutos"` y botón `.btn-electric` con etiqueta `"Simular en el Cotizador"` navegando a `/cotizador`.
  3. El pie de página oscuro compartido `<Footer />` de Panelios.

### Evolución controlada de contratos y pruebas heredadas de Spec 006

- **RF-20.** EL SISTEMA actualizará de forma controlada los contratos heredados de Spec 006 que enlazaban a `/soluciones` plano o restringían `hero-overlay` únicamente a `"/"`, junto con sus pruebas automatizadas correspondientes:
  - `src/lib/navbar-logic.ts`, `src/components/Navbar.tsx`, `navbar-logic.test.ts` y `Navbar.test.tsx`: incorporar `isHeroRoute(pathname)`, actualizar los `href` de `SOLUTIONS_SUBMENU_ITEMS` a las 3 subrutas y validar `aria-current="page"` en padre + subenlace exacto.
  - `src/lib/home-data.ts`, `home-data.test.ts` y `HomePage.test.tsx`: actualizar `HOME_SOLUTIONS` para enlazar `On-Grid`, `Off-Grid` e `Híbrido` a `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido`, manteniendo intactas la 4ª fila (`Financiamiento` → `/financiamiento`) y la verificación de unicidad de `background-clip: text`.
  - `SubpagesPalette.test.tsx` y `subpage-layout-css.test.ts`: reflejar `/soluciones` como índice con tarjetas `<Link>` sin `.flow-diagram-section` y validar el renderizado de `<SolutionCanvasStage />` en las 3 rutas dedicadas.

## Requisitos no funcionales

- **RNF-1. Fidelidad de paleta y marca:** `0` apariciones de los 21 colores retirados del sistema de diseño en la auditoría automática de paleta (`palette-audit.test.ts`) y `0` menciones a `Solar Wave` en interfaz, metadatos y textos alternativos. Todas las secciones bajo el Hero respetan los tokens Platino & Aqua Volt (`#ffffff`, `#edf1f4`, `#f8fafc`, `#0f172a`, `#475569`, `#0e7490`, `#b6c2cc`, `#64748b`, con `#0c1317`/`#142026` y `#2dd4bf` + `#04262b` solo en módulos oscuros aprobados).
- **RNF-2. Tipografía unificada, excepciones y documentación (`DESIGN.md`):** tipografía global `Inter` (`400`, `500`, `600`, `700`) sin incorporar fuentes adicionales; sin etiquetas kicker en mayúsculas sobre títulos; sin emojis editoriales; cero nuevas reglas `background-clip: text` en `hero-section.css` (reutilizando exactamente `.hero .oasis-accent`) y actualización de `DESIGN.md` documentando que `.hero .oasis-accent` cubre Inicio y los 3 Héroes de solución, así como la nueva arquitectura de `/soluciones` + sus 3 subrutas con carruseles de 3 fotos.
- **RNF-3. Accesibilidad (WCAG 2.1 AA):**
  - Contraste mínimo `>= 4,5:1` en textos normales y `>= 3:1` en textos grandes y bordes interactivos (`#64748b` / `#0e7490` sobre claro).
  - Un único landmark `<header>`, un único `<main>`, un único `<h1>` por página y jerarquía semántica ordenada (`<h1>` → `<h2>` → `<h3>`).
  - Navegación completa por teclado con `:focus-visible` claramente visible en todos los enlaces, botones, barras `.slide-bar` y `.pause-btn`, objetivos táctiles de al menos `44 × 44 px` en enlaces/botones principales y `aria-current="page"` en el enlace padre `Soluciones` y el subenlace activo cuando corresponda.
  - Atributo `alt` descriptivo específico por solución y diapositiva en las 3 imágenes de `SolutionHero`, controles de galería con `aria-label="Control de galería de fondo"`, `aria-current="true"` en la barra activa y `aria-pressed` + `aria-label` dinámico (`"Pausar galería"` / `"Reanudar galería"`) en `.pause-btn`, además de etiqueta accesible (`role="img"` + `aria-label`) en la maqueta isométrica 2.5D.
- **RNF-4. Responsividad y geometría:** sin desborde horizontal (`scrollWidth <= innerWidth`) en anchos de `360 px` a `1440 px+`, garantizando despeje superior mínimo de `96 px` en el contenido del Hero en `360 × 640` para evitar solapamiento con la barra fija superior.
- **RNF-5. Movimiento reducido, rendimiento y calidad de build:** carrusel de 3 diapositivas impulsado por funciones puras compartidas con Inicio (`SLIDE_DURATION = 5200 ms`, `dt <= 100 ms`), carga `eager` en la primera diapositiva y `lazy` en las 2 restantes, respeto estricto en vivo de `prefers-reduced-motion: reduce` (arranca pausado sin Ken Burns en el Hero y fotograma estático sereno en `<SolutionCanvasStage />`) **sin añadir reglas universales `prefers-reduced-motion` en `globals.css`**; compilación estática limpia (`npm run build`), verificación de tipos (`npm run typecheck`) y suite completa de pruebas (`npm test`) en verde.

## Casos límite

- **CL-1. Fallo de carga individual de una o más diapositivas del Hero:** SI cualquiera de las 3 imágenes del carrusel de `SolutionHero` dispara `onError` o no logra cargarse, ENTONCES EL SISTEMA ocultará únicamente la imagen rota de esa diapositiva (`data-image-fallback="true"`) manteniendo el fondo sólido `#0b1526`, el doble velo `.hero-scrim`, la legibilidad total de la barra superior, el `<h1>`, el subtítulo, el botón `Cotizar` y el funcionamiento normal de las otras diapositivas y controles `.slide-controls`.
- **CL-2. Borde `heroThreshold` y scroll inicial en rutas Hero:** SI el usuario abre o recarga `/soluciones/on-grid`, `/soluciones/off-grid` o `/soluciones/hibrido` en `scrollY = 0`, ENTONCES la barra superior iniciará en `hero-overlay` (usando `heroHeight: isHeroRoute(pathname) ? 800 : 0` en el render inicial) sin parpadeo a superficie clara; SI `heroHeight <= navbarBottomOffset` (haciendo `heroThreshold = Math.max(0, heroHeight - navbarBottomOffset) === 0`) o el scroll supera `heroThreshold`, ENTONCES `resolveNavbarSurface` devolverá `light-surface` (o `dark-surface` si solapa una sección oscura).
- **CL-3. Cambio de ruta entre soluciones desde el submenú o bloque cruzado:** CUANDO el usuario navegue desde `/soluciones/on-grid` hacia `/soluciones/off-grid` o `/soluciones/hibrido` (ya sea mediante la barra superior, el menú móvil o las 2 tarjetas de navegación cruzada), EL SISTEMA cerrará cualquier menú abierto, reiniciará limpiamente el carrusel en la 1.ª diapositiva de la nueva solución, actualizará el Hero, los beneficios, la maqueta isométrica 2.5D y `aria-current="page"` al subenlace de la nueva solución, manteniendo activo el ítem `Soluciones`.
- **CL-4. Pantallas estrechas (`360 × 640`) o de baja altura:** CUANDO una ruta de solución se visualice en móvil estrecho (`360 px`), EL SISTEMA apilará de forma legible el texto del Hero, el botón `Cotizar` y los controles `.slide-controls` (3 barras `.slide-bar` + `.pause-btn`) sin recortes, sin tapar la barra superior y sin desborde horizontal, y adaptará el bloque de beneficios y las 2 tarjetas de navegación cruzada a una sola columna.
- **CL-5. Preferencia de movimiento reducido y pestaña oculta (`document.hidden`):**
  - CUANDO `prefers-reduced-motion: reduce` esté activo al montar o se active en vivo, `SolutionHero` se pausará automáticamente sin efecto Ken Burns (`data-reduced-motion="true"`), permitiendo igualmente cambiar de foto con las 3 barras `.slide-bar` o reanudar manualmente el avance con `.pause-btn` sin Ken Burns, mientras `<SolutionCanvasStage />` adopta su fotograma estático sereno.
  - CUANDO la pestaña quede oculta (`document.hidden === true`), el carrusel del Hero y `<SolutionCanvasStage />` pausarán su bucle `requestAnimationFrame` y, al regresar a primer plano, el Hero reanudará solo si la pausa manual no estaba activa (sin saltos temporales gracias al recorte `dt <= 100 ms`).
- **CL-6. Aprobación parcial en la compuerta de imágenes:** MIENTRAS alguna de las 3 soluciones tenga menos de 3 imágenes aprobadas por el usuario, la compuerta permanece bloqueada para completar las 9 imágenes definitivas; ninguna imagen rechazada o sin aprobar entrará en `public/assets/solutions/`. (Compuerta satisfecha con las 9 fotos definitivas registradas en `RF-5`.)
- **CL-7. Ruta inexistente bajo `/soluciones/*`:** SI el usuario accede a una subruta no contemplada (p. ej. `/soluciones/desconocida`), EL SISTEMA responderá con la página 404 estándar de la aplicación sin romper el enrutamiento de las 3 rutas válidas ni del índice `/soluciones`.

## Fuera de alcance

- Creación de la página `/tecnologias` (el enlace `Tecnologías` en la barra de navegación permanece como placeholder inactivo `aria-disabled="true"`).
- Modificaciones al flujo, cálculos, tarifas o maqueta del cotizador interactivo en `/cotizador`.
- Rediseño del carrusel de 2 paneles solares o de las animaciones internas de `<SolutionCanvasStage />` (se reutilizan intactas).
- Mantener la maqueta `<SolutionCanvasStage />` dentro de `/soluciones` (se retira del índice porque ahora cada solución protagoniza su maqueta en su ruta dedicada).
- Incorporación de calculadoras embebidas, formularios de contacto emergentes, modales de cotización (`#quoteModal`), WhatsApp, testimonios, reseñas o porcentajes (`%`) en las rutas de soluciones.

## Criterios de finalización

1. El usuario aprobó explícitamente **3 fotografías hiperrealistas `16:9` por cada solución** (**9 imágenes finales en total**), cumpliendo en cada solución con al menos 1 casa suburbana de un solo piso y el equipamiento/entorno requerido (`On-Grid`: paneles + inversor sin baterías; `Off-Grid`: parcelas del sur de Chile con paneles + inversor + banco de baterías; `Híbrido`: casa urbana chilena con Cordillera de los Andes, paneles e inversor/batería en pared lateral oblicua).
2. Únicamente las **9 imágenes aprobadas** fueron copiadas al repositorio en `public/assets/solutions/on-grid-1..3.jpg`, `public/assets/solutions/off-grid-1..3.jpg` y `public/assets/solutions/hibrido-1..3.jpg` (ninguna propuesta descartada entró al repositorio).
3. Las 3 rutas `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido` cargan sin errores, se prerenderizan estáticamente con los `<title>` y `<meta name="description">` literales de `RF-7` y muestran:
   - `SolutionHero` full-bleed replicando `HeroSection` de Inicio con **carrusel rotativo de 3 imágenes aprobadas** (crossfade `1.35s`, `object-position: center 48%`, Ken Burns `scale(1.0) → scale(1.06)` en `7s`, `SLIDE_DURATION = 5200 ms`, `dt <= 100 ms`, 3 barras `.slide-bar` / `.slide-bar-fill`, botón `.pause-btn` `❚❚`/`▶`, pausa automática en `document.hidden`, arranque pausado sin Ken Burns en `prefers-reduced-motion: reduce` y fallback `onError` por diapositiva sobre `#0b1526`), reutilizando exactamente `.hero` y `.oasis-accent` de `hero-section.css` (sin nuevas reglas `background-clip: text`), `<h1>` y subtítulo literales de `RF-13` y botón blanco `Cotizar` → `/cotizador` (sin modal `#quoteModal`).
   - Barra de navegación fija con `isHeroRoute(pathname)` y `heroThreshold = Math.max(0, heroHeight - navbarBottomOffset)` iniciando en `hero-overlay` transparente con `scrollY < 40 px`, haciendo morph a pastilla flotante (`dark-surface` / `light-surface`) al desplazarse y marcando con `aria-current="page"` tanto `Soluciones` como el subenlace exacto en dropdown y `.mobile-sublinks`.
   - Sección clara de propuesta y los 3 beneficios literales de `RF-17` con `0` apariciones del carácter `%` y `0` términos prohibidos.
   - Sección protagonista con únicamente el título de la solución arriba y `<SolutionCanvasStage />` limpio a ancho completo debajo.
   - Bloque de 2 tarjetas claras (`#f8fafc`, borde `1px solid #b6c2cc`, `"Ver solución →"`) hacia las otras 2 soluciones, cierre `.cta-closing-banner` (`#edf1f4`, `"Calcula tu sistema ideal en minutos"` + `.btn-electric` `"Simular en el Cotizador"` → `/cotizador`) y `<Footer />` compartido.
4. `/soluciones` se mantiene operativa como página índice/catálogo conservando el carrusel de los 2 paneles solares, retirando `.flow-diagram-section` (`<SolutionCanvasStage />`) y convirtiendo las 3 tarjetas en enlaces `<Link>` reales con etiqueta `"Explorar solución"` + flecha SVG hacia `/soluciones/on-grid`, `/soluciones/off-grid` y `/soluciones/hibrido`.
5. `SOLUTIONS_SUBMENU_ITEMS`, `HOME_SOLUTIONS` y las pruebas heredadas de Spec 006 (`navbar-logic.test.ts`, `Navbar.test.tsx`, `home-data.test.ts`, `HomePage.test.tsx`, `SubpagesPalette.test.tsx`, `subpage-layout-css.test.ts`) quedan actualizadas de forma consistente, junto con `DESIGN.md`.
6. La auditoría de paleta arroja `0` colores retirados, existen `0` menciones a `Solar Wave`, no se agregan reglas universales `prefers-reduced-motion` en `globals.css`, y `npm test`, `npm run typecheck` y `npm run build` finalizan en verde.

## Dudas abiertas

Ninguna — la especificación y la compuerta de las 9 fotografías definitivas (3 por solución) fueron aprobadas explícitamente por el usuario según el mapeo exacto registrado en `RF-5`.
