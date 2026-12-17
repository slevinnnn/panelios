# Spec 001 — Rediseño de la página de Inicio y barra de navegación fija

Estado: implementada

## Contexto y objetivo

Solar Wave se especializa exclusivamente en instalaciones solares residenciales para casas urbanas y rurales en las 52 comunas de la Región Metropolitana de Santiago, Chile, combinando integración estética discreta en el techo con cotización transparente en pesos chilenos (CLP).

Actualmente, la página de Inicio utiliza una estética oscura y crema con tarjetas superpuestas sobre la fotografía de la vivienda y una grilla de tipos de techo que ya no responden a la identidad editorial buscada. Además, la barra de navegación superior desaparece cuando el visitante recorre la página.

El objetivo de esta spec es rediseñar integralmente la página de Inicio sobre una base visual blanca y luminosa —presentando una fotografía arquitectónica urbana cercana y en perspectiva elevada de una casa residencial con paneles solares al atardecer a pantalla completa, luminosa y despejada— e implementar en todo el sitio una barra de navegación superior fija, flotante con forma de píldora redondeada y fondo transparente difuminado que acompañe siempre al visitante y facilite el acceso directo al Cotizador y a las soluciones residenciales.

Esta spec actualiza deliberadamente las directrices visuales previas del sitio en tres puntos:
1. **Base visual clara para Inicio:** fondo blanco luminoso para las secciones principales de Inicio, combinado con fondo oscuro de contraste en el bloque de cierre final y el pie de página.
2. **Nuevo color de acento:** adopta **Verde Petróleo Arquitectónico (Teal)** (tono principal `#0f766e` y variante luminosa de interacción `#14b8a6`) en reemplazo del acento ámbar anterior (`#ca6829`) para los elementos interactivos, botones destacados, estados activos y acentos visuales de la nueva portada, la barra fija y el pie de página.
3. **Datos de contacto en el pie de página:** incorpora los datos de contacto oficiales de Solar Wave en el nuevo pie de página visible en Inicio, Soluciones, Financiamiento y Nosotros (sin alterar el contenido actual de la página de Cotizador durante esta etapa).

## Usuarios

- **Propietario de vivienda residencial en Santiago (escritorio y tableta):** Dueño de casa en comunas urbanas o rurales de la Región Metropolitana que busca comprender rápidamente la propuesta de Solar Wave, revisar soluciones residenciales y avanzar al cotizador en línea en CLP.
- **Visitante desde teléfono móvil:** Propietario que navega desde pantallas pequeñas (incluyendo anchos estrechos de 360 píxeles u orientación horizontal) y necesita consultar la información principal, desplegar el menú y acceder en cualquier momento al botón de Cotizador o a los canales de contacto oficiales.

## Historias de usuario

- HU-1. Como propietario de una casa, quiero ver al ingresar una portada a pantalla completa con la casa residencial equipada con paneles solares, una propuesta clara y accesos directos al cotizador y a las soluciones, para entender de inmediato qué ofrece Solar Wave.
- HU-2. Como visitante en cualquier página del sitio, quiero que la barra de navegación flotante transparente y difuminada permanezca siempre visible y legible en la parte superior mientras recorro la pantalla, para cambiar de sección o abrir el cotizador sin volver arriba.
- HU-3. Como propietario interesado en energía solar doméstica, quiero explorar desde el menú superior y desde la portada las opciones On-Grid, Off-Grid, Híbrido y Financiamiento, para identificar qué alternativa se ajusta a mi vivienda.
- HU-4. Como potencial cliente, quiero conocer la trayectoria verificada de Solar Wave, sus beneficios clave, su propuesta de ahorro y sus datos de contacto oficiales en el pie de página, para confiar en la empresa antes de solicitar una cotización.
- HU-5. Como visitante en celular, quiero operar un menú desplegable cómodo manteniendo siempre visibles la marca y el botón destacado de Cotizador en la parte superior, para recorrer el sitio sin fricción.

## Definiciones

- **Barra de navegación fija flotante transparente difuminada:** Barra con silueta flotante tipo píldora redondeada, anclada permanentemente al borde superior visible de la ventana durante el desplazamiento, cuyo fondo translúcido difumina suavemente el contenido posterior conservando alto contraste en sus textos y botones.
- **Acento Verde Petróleo Arquitectónico (Teal):** Color de acento principal `#0f766e` y variante luminosa de interacción `#14b8a6`, utilizado en botones principales, botón destacado de Cotizador, estados activos y detalles interactivos de la nueva portada, barra fija y pie de página.
- **Portada a pantalla completa:** Primera vista de la página de Inicio que ocupa todo el ancho y al menos el alto inicial visible del dispositivo, mostrando una fotografía arquitectónica urbana cercana en perspectiva elevada de una casa residencial con paneles solares al atardecer —luminosa, limpia y libre de tarjetas superpuestas—, con un velo de contraste ligero localizado únicamente detrás del bloque de texto izquierdo sin apagar el atardecer ni la vivienda.
- **Visual interactiva de flujo solar residencial:** Pieza visual moderna y animada de la sección "Propuesta de ahorro" que representa el recorrido energético de una casa (radiación solar → paneles integrados en el techo → medidor y ahorro en CLP) en la paleta Verde Petróleo (`#0f766e` / `#14b8a6`), con flujo animado continuo e iluminación interactiva sutil al pasar el puntero, sin porcentajes ni métricas inventadas.
- **Cifras reales de respaldo:** Indicadores verificados entregados por Solar Wave: `+5` años de experiencia, `+100` instalaciones y `52` comunas · Región Metropolitana.
- **Datos de contacto oficiales:** Correo electrónico `gmromanivan@gmail.com`, teléfono `+569 65919089` y horario de atención `Lunes a Viernes de 9:00 a 18:00 hrs`.

## Requisitos funcionales

### Barra de navegación superior (en todo el sitio)

- RF-1: EL SISTEMA mostrará en todas las páginas del sitio (Inicio, Cotizador, Soluciones, Financiamiento y Nosotros) una barra de navegación superior fija, flotante con forma de píldora redondeada y fondo transparente difuminado, aplicando el acento Verde Petróleo (`#0f766e` y `#14b8a6`) a sus elementos destacados y estados activos.
- RF-2: MIENTRAS el usuario visualiza o desplaza cualquier página hacia abajo o hacia arriba, EL SISTEMA mantendrá la barra de navegación fija en la parte superior visible de la pantalla adaptando su fondo translúcido y el color de sus textos e íconos para garantizar contraste legible en tres contextos: sobre la fotografía de portada al principio de Inicio, sobre fondos blancos luminosos durante el desplazamiento en Inicio o Soluciones, y sobre páginas o bloques de fondo oscuro (Cotizador, Financiamiento, Nosotros y cierre/pie de página oscuro).
- RF-3: SI el navegador del usuario no soporta el efecto de difuminado de fondo, ENTONCES EL SISTEMA aplicará a la barra de navegación fija un fondo semitransparente o sólido de respaldo que conserve la legibilidad exigida en los requisitos no funcionales.
- RF-4: EL SISTEMA reservará en la parte superior de las páginas Cotizador, Soluciones, Financiamiento y Nosotros un espaciado inicial suficiente para que la barra de navegación fija nunca cubra títulos, controles ni formularios al cargar la página o volver al principio.
- RF-5: EL SISTEMA mostrará en la barra de navegación de escritorio la marca Solar Wave (enlazada a Inicio), los enlaces `Inicio`, `Soluciones` (con indicador de submenú), `Financiamiento`, `Nosotros` y el botón destacado `Cotizador` en acento Verde Petróleo ubicado en el extremo derecho y enlazado a la página de Cotizador.
- RF-6: EL SISTEMA indicará visualmente con el acento Verde Petróleo la sección activa correspondiente a la página actual: en Inicio, Soluciones, Financiamiento y Nosotros resaltará el enlace respectivo (resaltando `Soluciones` al estar en la página de Soluciones), y en la página de Cotizador distinguirá visualmente el estado activo en el botón destacado `Cotizador` sin marcar otro enlace como activo.
- RF-7: CUANDO el usuario pasa el cursor sobre `Soluciones` o activa su control desplegable mediante teclado en escritorio, EL SISTEMA desplegará un submenú con exactamente tres opciones residenciales: `On-Grid`, `Off-Grid` e `Híbrido`.
- RF-8: CUANDO el usuario hace clic directo sobre `Soluciones` en escritorio o selecciona `On-Grid`, `Off-Grid` o `Híbrido` dentro del submenú, EL SISTEMA navegará a la página de Soluciones (que presenta `On-Grid` por defecto) y cerrará el submenú.
- RF-9: CUANDO el usuario retira el cursor del área de `Soluciones` en escritorio, hace clic fuera de un menú desplegado, presiona la tecla Escape, navega a otra página, selecciona la página actual o redimensiona la ventana cruzando el umbral entre vista móvil y escritorio, EL SISTEMA cerrará el submenú de `Soluciones` y el menú móvil evitando que queden bloqueando la pantalla o descuadrados.
- RF-10: MIENTRAS el sitio se visualiza en pantallas móviles, EL SISTEMA mantendrá visibles en una sola fila de la barra superior fija la marca Solar Wave, el botón destacado `Cotizador` y un botón de menú desplegable que, al abrirse, ofrece acceso a `Inicio`, `Soluciones` junto a sus tres subopciones accesibles (`On-Grid`, `Off-Grid` e `Híbrido`), `Financiamiento` y `Nosotros`, además de un botón visible para cerrar el menú.

### Página de Inicio — Estructura y contenido

- RF-11: EL SISTEMA presentará la página de Inicio sobre una base visual de fondo blanco y luminoso con acentos en Verde Petróleo (`#0f766e` y `#14b8a6`), eliminando las tres tarjetas superpuestas anteriores, sus textos de continuación y la grilla de seis tipos de techo.
- RF-12: EL SISTEMA mostrará en la primera vista de Inicio una portada a pantalla completa con una fotografía arquitectónica urbana cercana en perspectiva elevada que resalta los paneles solares en el techo de una casa residencial al atardecer —luminosa, sin parches difuminados, libre de tarjetas superpuestas y sin reseñas ni estrellas—, aplicando un velo de contraste ligero localizado únicamente detrás del bloque de texto izquierdo (sin oscurecer globalmente el atardecer ni la vivienda) para asegurar contraste WCAG 2.1 AA en un título principal original y una bajada breve 100 % residenciales (sin reutilizar los textos de la portada anterior ni copiar textos de terceros), un botón principal en acento Verde Petróleo hacia la página de Cotizador (por ejemplo, `Cotizar mi casa`) y un botón secundario etiquetado `Explorar`.
- RF-13: CUANDO el usuario selecciona el botón `Explorar` en la portada principal, EL SISTEMA desplazará la vista hasta el encabezado de la sección de Soluciones en la misma página, compensando la altura de la barra de navegación fija para que el encabezado quede completamente visible.
- RF-14: EL SISTEMA mostrará, a continuación de la portada principal, una sección de propósito y trayectoria dispuesta en dos columnas en escritorio (apiladas en móvil) con la propuesta 100 % residencial de Solar Wave y exactamente tres cifras reales de respaldo: `+5` años de experiencia, `+100` instalaciones y `52` comunas · Región Metropolitana.
- RF-15: EL SISTEMA mostrará la sección de Soluciones como una lista vertical de filas anchas clicables —cada una con título, descripción breve enfocada en viviendas residenciales e indicador de flecha— compuesta por cuatro elementos: `On-Grid`, `Off-Grid`, `Híbrido` (enlazados a la página de Soluciones) y `Financiamiento` (enlazado a la página de Financiamiento).
- RF-16: EL SISTEMA mostrará una sección de Tecnología y beneficios con un encabezado y tres tarjetas que destaquen los pilares de Solar Wave: alto rendimiento solar residencial, integración estética invisible respetando la arquitectura del techo del hogar, y energía limpia con ahorro real en pesos chilenos (CLP).
- RF-17: EL SISTEMA mostrará una sección de Propuesta de ahorro dispuesta en dos columnas en escritorio (apiladas en móvil) que presente en una columna la propuesta clara de ahorro residencial y cotización transparente en CLP con un botón en acento Verde Petróleo hacia la página de Cotizador, y en la otra columna una pieza visual moderna, interactiva y animada de flujo solar residencial (radiación solar → paneles integrados en el techo → medidor y ahorro en CLP) en paleta Verde Petróleo (`#0f766e` / `#14b8a6`), con flujo animado continuo y sin porcentajes ni métricas de ahorro inventadas.
- RF-18: EL SISTEMA mostrará antes del pie de página un bloque de cierre destacado y centrado sobre fondo oscuro de contraste, invitando al propietario a calcular su estimación en línea mediante un botón directo en acento Verde Petróleo hacia la página de Cotizador.

### Pie de página (Inicio, Soluciones, Financiamiento y Nosotros)

- RF-19: EL SISTEMA mostrará al final de las páginas Inicio, Soluciones, Financiamiento y Nosotros un pie de página sobre fondo oscuro de contraste que incluya la marca Solar Wave con mención a su cobertura residencial en las 52 comunas de la Región Metropolitana, enlaces de navegación a las secciones del sitio (`Inicio`, `Soluciones`, `Financiamiento`, `Nosotros` y `Cotizador`), los datos de contacto oficiales (`gmromanivan@gmail.com`, `+569 65919089` y `Lunes a Viernes de 9:00 a 18:00 hrs`), íconos de redes sociales visibles como marcadores inactivos y un aviso de derechos de autor.
- RF-20: CUANDO el usuario activa el correo electrónico (`gmromanivan@gmail.com`) o el número telefónico (`+569 65919089`) en el pie de página, EL SISTEMA abrirá la acción nativa correspondiente del dispositivo (cliente de correo dirigido a `gmromanivan@gmail.com` o marcador telefónico con el número `+56965919089`).
- RF-21: EL SISTEMA presentará los íconos de redes sociales del pie de página con etiquetas descriptivas claras y en estado inactivo, de modo que sean visibles pero no naveguen a ningún destino externo ni provoquen recargas o errores al intentar activarlos.

### Restricciones de contenido, resiliencia y accesibilidad

- RF-22: EL SISTEMA excluirá de toda la página de Inicio cualquier categoría o texto orientado a empresas o industria, testimonios o reseñas de clientes (incluidas estrellas en la portada), galería o portafolio de proyectos anteriores, formularios o calculadoras incrustadas y botones o enlaces de WhatsApp.
- RF-23: SI la fotografía principal de la portada no logra cargarse, ENTONCES EL SISTEMA conservará el contraste legible del título, la bajada y ambos botones sobre un fondo oscuro de respaldo acorde, sin colapsar la altura de la portada ni superponer controles.
- RF-24: MIENTRAS el usuario navega mediante teclado por la barra de navegación fija, el submenú de `Soluciones`, el menú móvil, la portada, las cuatro filas de Soluciones, el botón de Propuesta de ahorro, el botón de cierre y los enlaces de navegación y contacto del pie de página, EL SISTEMA mostrará un indicador de foco visible en cada elemento interactivo y permitirá operar toda la experiencia sin puntero.
- RF-25: CUANDO el usuario desplaza el puntero sobre la pieza visual interactiva de flujo solar residencial en la sección de Propuesta de ahorro, EL SISTEMA mostrará una iluminación interactiva sutil en la paleta Verde Petróleo acorde a la posición del puntero sin obstruir ni dificultar la lectura de las etapas del flujo.

## Requisitos no funcionales

- **RNF-1 (Contraste y legibilidad):** Todos los textos, íconos y controles interactivos de la página de Inicio, de la barra fija (en sus estados sobre portada, fondo blanco y fondo oscuro, incluido el respaldo sin difuminado) y del pie de página deben alcanzar una relación de contraste mínima de 4,5:1 para texto normal y 3:1 para títulos grandes y controles (WCAG 2.1 nivel AA).
- **RNF-2 (Adaptabilidad a pantallas y orientaciones):** La página de Inicio, la barra de navegación fija y el pie de página deben mostrarse sin desplazamiento horizontal no deseado ni superposición o recorte de elementos en teléfonos estrechos (360 píxeles de ancho), tabletas (768 a 1023 píxeles), escritorio (1024 a 1440 píxeles o más) y pantallas de poca altura u orientación horizontal.
- **RNF-3 (Consistencia editorial y de mercado):** Todo el contenido visible debe redactarse en español de Chile con textos originales orientados exclusivamente a viviendas residenciales, expresando cualquier referencia monetaria en pesos chilenos (CLP).
- **RNF-4 (Veracidad comercial):** Ninguna sección debe incorporar testimonios ficticios, reseñas, clientes inventados, fotografías ajenas sin autorización ni métricas o porcentajes de ahorro que no hayan sido provistos por Solar Wave.
- **RNF-5 (Preferencia de movimiento reducido):** Cuando el usuario tiene activada la preferencia del sistema de movimiento reducido, el desplazamiento del botón `Explorar` será directo sin animación, las transiciones visuales de la barra fija, el submenú de `Soluciones` y el menú móvil se reducirán o eliminarán, y el flujo animado continuo junto con los efectos de movimiento de la pieza visual de flujo solar residencial en "Propuesta de ahorro" se detendrán mostrando el recorrido completo en estado estático y legible.

## Casos límite

- **Transición de contraste al hacer scroll:** Al desplazarse desde la fotografía inicial de Inicio hacia el fondo blanco luminoso, al llegar al bloque de cierre y pie de página oscuros, o al recorrer subpáginas con fondo oscuro, la barra fija flotante debe conservar siempre el contraste AA exigido sin perder legibilidad en enlaces ni en el botón `Cotizador`.
- **Lectura del bloque de texto izquierdo sobre portada luminosa al atardecer:** En pantallas estrechas (360 px) o muy anchas (1440 px o más), el velo ligero localizado detrás del bloque de texto izquierdo debe abarcar íntegramente el área del título, la bajada y ambos botones para mantener contraste WCAG 2.1 AA sin oscurecer el atardecer ni los paneles en el techo.
- **Navegador sin soporte de difuminado de fondo:** En dispositivos o navegadores que no admitan transparencia difuminada, la barra fija debe mostrar un fondo de respaldo limpio que mantenga nítidos todos sus elementos.
- **Cobertura del encabezado en subpáginas:** Al cargar o volver al principio en Cotizador, Soluciones, Financiamiento y Nosotros, el margen superior debe garantizar que ningún título, pestaña o campo inicial quede tapado por la barra fija.
- **Desplazamiento del botón `Explorar`:** Al pulsar `Explorar`, la posición de destino debe compensar la altura de la barra fija flotante para que el encabezado de la sección de Soluciones quede completamente visible.
- **Teléfonos estrechos (360 px) y anchos de tableta (768–1023 px):** En 360 px la barra fija debe acomodar en una sola fila la marca, el botón `Cotizador` y el botón de menú sin recortar texto ni generar desplazamiento horizontal; en tableta las columnas, tarjetas y filas deben redistribuirse limpiamente sin solaparse ni dejar saltos de línea forzados en la barra.
- **Pantallas de poca altura u orientación horizontal:** En dispositivos con altura reducida, la portada a pantalla completa debe expandir su altura mínima si es necesario para que el título, la bajada y ambos botones nunca se recorten ni choquen con la barra fija superior.
- **Dispositivos táctiles o sin puntero en la visual de flujo solar residencial:** En teléfonos o tabletas sin puntero de precisión, la pieza visual de "Propuesta de ahorro" debe presentar el flujo solar completo con contraste legible sin depender de la iluminación por puntero ni interferir con el desplazamiento táctil.
- **Menús abiertos ante cambios de contexto:** Si el usuario abre el submenú de `Soluciones` o el menú móvil y luego cambia de página, vuelve a pulsar la ruta actual, presiona `Escape`, hace clic fuera o gira/redimensiona la pantalla entre móvil y escritorio, el menú debe cerrarse sin quedar superpuesto.
- **Fallo de carga de la fotografía principal:** Si la imagen de la casa con paneles solares falla o demora en cargar, la portada mantiene su estructura y contraste legible sobre un fondo oscuro de respaldo.
- **Interacción con íconos de redes sociales inactivos:** Al hacer clic o enfocar los íconos de redes sociales del pie de página, no se produce navegación rota, recarga de página ni error.

## Fuera de alcance

- Modificar el contenido interno, la lógica de cálculo, los datos de contacto actuales o agregar un módulo de contacto rápido dentro de la página de Cotizador (en Cotizador solo se integra la barra de navegación fija global y se ajusta su espaciado superior para no tapar el encabezado; cualquier cambio adicional queda para una spec posterior).
- Mostrar el nuevo pie de página en la página de Cotizador durante esta etapa (para no duplicar los datos de contacto ya presentes allí).
- Crear páginas individuales separadas para `On-Grid`, `Off-Grid` e `Híbrido` (por ahora las tres opciones dirigen a la página general de Soluciones).
- Rediseñar el contenido interno o la paleta general de las subpáginas Cotizador, Soluciones, Financiamiento y Nosotros más allá de integrar la barra fija, ajustar su espaciado superior y añadir el nuevo pie de página en Soluciones, Financiamiento y Nosotros.
- Activar enlaces reales a perfiles externos de redes sociales (en esta spec los íconos permanecen como marcadores inactivos hasta contar con las URLs oficiales).
- Incorporar oferta comercial, empresarial o industrial, testimonios o reseñas, portafolio de proyectos, formularios, calculadoras o accesos de WhatsApp en la página de Inicio.

## Criterios de finalización

- La página de Inicio presenta las siete secciones definidas en el orden acordado (portada a pantalla completa luminosa con la fotografía arquitectónica urbana cercana en perspectiva elevada de la casa residencial al atardecer y velo ligero localizado solo tras el texto izquierdo, propósito y 3 cifras reales, lista vertical de 4 filas de soluciones residenciales, 3 tarjetas de tecnología y beneficios, propuesta de ahorro con pieza visual interactiva y animada de flujo solar residencial, bloque de cierre sobre fondo oscuro y pie de página sobre fondo oscuro) sobre una base blanca luminosa con acentos Verde Petróleo (`#0f766e` / `#14b8a6`), eliminando las tarjetas superpuestas y la grilla de techos anteriores.
- La barra de navegación superior fija flotante en píldora transparente difuminada funciona y conserva contraste AA en las cinco páginas del sitio (Inicio, Cotizador, Soluciones, Financiamiento y Nosotros), sin tapar el encabezado superior de ninguna página, con el botón destacado `Cotizador` a la derecha, el estado activo diferenciado por página y el submenú de `Soluciones` (`On-Grid`, `Off-Grid`, `Híbrido`) más el clic directo a Soluciones completamente operativos.
- El pie de página sobre fondo oscuro aparece en Inicio, Soluciones, Financiamiento y Nosotros (y no en Cotizador) con enlaces del sitio, cobertura de las 52 comunas de la Región Metropolitana, datos oficiales accionables (`gmromanivan@gmail.com`, `+569 65919089`, `Lunes a Viernes de 9:00 a 18:00 hrs`), íconos de redes sociales inactivos rotulados y aviso de derechos de autor.
- En pantallas móviles desde 360 px, tabletas, escritorio y orientación horizontal, no existe desbordamiento horizontal ni recorte de elementos en la portada, barra fija o pie de página.
- Se verifican todos los requisitos RF-1 a RF-25 y RNF-1 a RNF-5, confirmando la ausencia total de contenido empresarial/industrial, testimonios, estrellas, portafolio, formularios, métricas inventadas o WhatsApp en Inicio.

## Dudas abiertas

Ninguna duda pendiente. Todas las decisiones funcionales, editoriales, visuales y de alcance quedaron resueltas.
