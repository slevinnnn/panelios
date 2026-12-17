# Spec 005 — Pilares de valor, tipografía global Inter y maqueta isométrica de resiliencia sísmica en Inicio

Estado: implementada

## Contexto y objetivo

La página de Inicio (`/`) de Solar Wave presenta la propuesta residencial de la marca para viviendas urbanas y rurales de las 37 comunas de Santiago. Se requieren tres mejoras estructurales manteniendo la base clara unificada (`#ffffff` / `#edf1f4`), la regla de 7 módulos oscuros de contraste, la ausencia de formularios o calculadoras en Inicio y la veracidad comercial:

1. **Incorporar una nueva sección editorial de 4 pilares (`#pilares`) inmediatamente después de la portada Hero** para comunicar de forma visual, rápida y memorable los cuatro beneficios cotidianos de pasar a energía solar residencial (ahorro y plusvalía, resiliencia ante sismos, almacenamiento y monitoreo 24/7, y alimentación de climatización y electromovilidad).
2. **Retirar por completo la escena tridimensional anterior de resiliencia sísmica y reemplazar `#resiliencia` por la maqueta isométrica 2.5D y la banda final originales entregadas por el usuario**, reproduciendo literalmente la animación de `20,5 s` en un marco limpio **sin descripciones ni controles superpuestos**, las tres especificaciones arquitectónicas y la banda tipográfica `.statement-band` con el gradiente original en `oasis de luz` y el botón pill `Solicitar cotización` enlazando directamente a `/cotizador` (sin selector de fondo ni modal duplicado).
3. **Adoptar `Inter` como tipografía global unificada en toda la aplicación**, reemplazando `Platypi` en titulares y cuerpo para alinear todo el sitio con la tipografía de la frase final de la maqueta entregada.

## Usuarios

- **Propietario de casa en Santiago (urbana o rural):** busca entender rápidamente qué gana su hogar con paneles solares y comprobar visualmente cómo el sistema con batería mantiene su casa iluminada ante un terremoto y apagón vecinal, antes de pasar al cotizador en CLP.
- **Visitante en dispositivo móvil o con accesibilidad asistida:** recorre Inicio desde pantallas pequeñas (desde `360×640`), teclado o lectores de pantalla, o con preferencia de movimiento reducido activada, y necesita legibilidad, navegación predecible y ausencia de sacudidas o desbordes.

## Historias de usuario

- **HU-1.** Como propietario que llega a Inicio, quiero ver justo debajo de la portada los cuatro pilares de valor con imagen, ícono y descripción clara, para entender en pocos segundos cómo la energía solar transforma mi hogar.
- **HU-2.** Como propietario preocupado por los cortes de luz tras un sismo en Chile, quiero observar la simulación visual limpia y fiel de cómo una casa con paneles y batería almacena energía de día y permanece iluminada durante un terremoto y apagón nocturno, sin textos ni botones que obstruyan la escena.
- **HU-3.** Como visitante interesado tras ver la simulación de resiliencia y su banda de cierre, quiero pasar directamente al cotizador en línea mediante el botón `Solicitar cotización` sin formularios invasivos ni ventanas emergentes duplicadas.
- **HU-4.** Como usuario con preferencia de movimiento reducido o navegación por teclado, quiero recorrer las tarjetas de pilares, ver un fotograma calmo del estado oasis sin sacudidas y llegar con foco visible al enlace `Solicitar cotización`.

## Definiciones

- **Maqueta isométrica 2.5D original:** representación gráfica bidimensional en perspectiva isométrica entregada por el usuario de un vecindario residencial `3×3` con `9` viviendas (casa protagonista solar central con paneles en techo, batería mural, piscina y terraza), `6` luminarias públicas con arcos/chispas, `10` árboles, `68` estrellas, `26` fotones con curvas Bézier e impactos, calles, grilla isométrica, sacudida (`shakeX`/`shakeY`) y viñeta de apagón.
- **Excepción tipográfica de gradiente (`oasis de luz`):** uso explícitamente solicitado por el usuario del gradiente original (`linear-gradient(120deg, #b45309 0%, #d97706 48%, #059669 100%)` con `background-clip: text`) exclusivamente sobre las palabras `oasis de luz` en la banda tipográfica de cierre de `#resiliencia`. Ninguno de sus tres colores pertenece a los 21 colores retirados del sistema de diseño.
- **Superficie clara de barra fija:** apariencia luminosa de la barra de navegación fija correspondiente a secciones de fondo claro (`#ffffff` / `#edf1f4`), diferenciada de la apariencia oscura usada sobre la portada Hero y los bloques carbono.

## Requisitos funcionales

### Orden estructural de Inicio, tipografía global y alternancia visual

- **RF-1:** EL SISTEMA muestra la página de Inicio (`/`) con exactamente **10 secciones ordenadas**:
  1. Portada Hero Asimétrico Pro.
  2. Pilares de valor (`#pilares`).
  3. Propósito y trayectoria (`#proposito`).
  4. Cobertura territorial en las 37 comunas (`#cobertura`, módulo oscuro).
  5. Soluciones (`#soluciones`).
  6. Resiliencia sísmica (`#resiliencia`).
  7. Tecnología y beneficios (`#beneficios`, banda `#edf1f4`).
  8. Propuesta de ahorro (`#ahorro`).
  9. Bloque de cierre oscuro (`#cierre`, módulo oscuro).
  10. Pie de página oscuro (`Footer`, módulo oscuro).
- **RF-2:** EL SISTEMA conserva un único encabezado de nivel 1 (`h1`) en la portada Hero y asigna encabezados de nivel 2 (`h2`) a `#pilares` y `#resiliencia`, sin etiquetas kicker en mayúsculas encima de los títulos.
- **RF-3:** CUANDO el usuario activa el enlace `Explorar` de la portada Hero, EL SISTEMA desplaza la vista hasta `#soluciones` compensando la altura de la barra fija, manteniendo intacto su destino original pese a la inserción de `#pilares`.
- **RF-4:** MIENTRAS la barra de navegación fija se solapa sobre `#pilares` o sobre `#resiliencia`, EL SISTEMA mantiene la barra en apariencia de superficie clara, conserva exactamente 7 módulos oscuros de contraste en el sitio, evita dos secciones oscuras consecutivas dentro del contenido principal y aplica despeje superior coherente con `DESIGN.md` (`>= 112 px` en escritorio y `>= 96 px` en tableta y móvil) en ambas secciones.
- **RF-21 (Tipografía global `Inter`):** EL SISTEMA aplica **`Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`** (pesos `400`, `500`, `600`, `700`) como familia tipográfica unificada para titulares y cuerpo en toda la aplicación (todas las páginas y componentes), retirando por completo `Platypi`.

### Nueva sección `#pilares` (Sección 2 de 10 — conservada intacta)

- **RF-5:** EL SISTEMA presenta la sección `#pilares` sobre fondo blanco `#ffffff` con el titular centrado `h2` en tipografía global `Inter`: **`Transforma la energía de tu hogar`**, sin kicker en mayúsculas encima.
- **RF-6:** EL SISTEMA muestra exactamente 4 tarjetas verticales en `#pilares` dispuestas en **4 columnas** en escritorio, **2×2** en tableta y **1 columna** en móvil (desde `360×640`), sin desborde horizontal.
- **RF-7:** EL SISTEMA construye cada una de las 4 tarjetas de `#pilares` con:
  1. Un contenedor fotográfico vertical (proporción `3:4` o `4:5`) con bordes redondeados (`16 px`) y recorte contenido que exhibe un activo estático local bajo `public/assets/plates/` con estética arquitectónica residencial en desenfoque de movimiento suave, atributo `alt=""` decorativo (ya que cada tarjeta incluye su descripción textual completa debajo) y un velo sutil de contraste.
  2. Un ícono vectorial blanco minimalista de trazo fino centrado sobre la imagen, acorde a la temática del pilar (ahorro/cuenta eléctrica, resistencia sísmica/escudo, almacenamiento/monitoreo 24/7 y climatización/auto eléctrico) y marcado como decorativo para lectores de pantalla.
  3. La descripción textual exacta ubicada debajo de la imagen en tinta de alto contraste (`#0f172a` / `#475569`, relación `>= 4,5:1` sobre `#ffffff`):
     - Tarjeta 1: `Reduce tu cuenta eléctrica mes a mes y aumenta el valor de tu propiedad con energía limpia.`
     - Tarjeta 2: `Resiste sismos y convierte tu hogar en un oasis de luz incluso cuando todo el vecindario se apaga.`
     - Tarjeta 3: `Almacena energía de día, monitorea tu consumo en tiempo real y controla tu respaldo 24/7.`
     - Tarjeta 4: `Alimenta climatización, electrodomésticos y hasta tu auto eléctrico con tu propia energía solar.`
- **RF-8:** CUANDO el usuario sitúa el cursor sobre una tarjeta de `#pilares` en un dispositivo con puntero fino y sin preferencia de movimiento reducido, EL SISTEMA aplica un zoom suave a la fotografía dentro del marco recortado (escala aproximada `1.06`) manteniendo el ícono blanco centrado fijo y nítido.
- **RF-9:** MIENTRAS la preferencia de movimiento reducido del sistema esté activa, EL SISTEMA desactiva la animación de zoom al pasar el cursor en las tarjetas de `#pilares`.

### Retiro de la sección 3D previa y reemplazo fiel de `#resiliencia` (Sección 6 de 10)

- **RF-10:** EL SISTEMA retira por completo la implementación tridimensional anterior de `#resiliencia` (dependencias `three` y `@types/three`, y los artefactos exclusivos sin uso de Spec 004: `BlurText`, `StarBorder`, `SeismicNeighborhoodScene`, `seismic-resilience-data`, `seismic-resilience-logic` junto con sus hojas de estilo y pruebas, así como el botón `Simular sismo`, las tarjetas cronológicas previas, el micro-claim previo y el CTA `Cotizar` con borde animado), preservando intacto `SpotlightCard` para `SavingsVisual` y sin alterar el resto de las secciones.
- **RF-11:** EL SISTEMA presenta la sección `#resiliencia` sobre fondo blanco fijo `#ffffff`, sin selector de cambio de fondo (`bg-switcher`), con el encabezado fiel al HTML entregado: titular `h2` en `Inter` (sin kicker en mayúsculas encima): **`Cuando la ciudad se detiene, tu hogar sigue encendido.`** y subtítulo: **`Paneles diseñados para resistir movimientos sísmicos y una batería inteligente que guarda energía de día para convertir tu casa en un oasis de luz cuando la red falla.`**
- **RF-12:** EL SISTEMA reproduce literalmente dentro de `#resiliencia` la animación isométrica 2.5D en `<canvas>` del HTML entregado: `68` estrellas, `9` casas con sus dimensiones, coordenadas y colores exactos (incluyendo piscina, terraza, paneles solares en techo y batería mural inteligente en la casa protagonista central), `6` luminarias públicas con arcos y chispas exactas, `10` árboles, `26` fotones con curvas Bézier e impactos exactos, calles, grilla isométrica, `shakeX`/`shakeY` y viñeta de apagón, dentro de un marco con `aspect-ratio: 16 / 9.4`, `border-radius: 24px` y `box-shadow: 0 24px 64px rgba(15, 23, 42, 0.12)`, manteniendo `0` apariciones de los 21 colores retirados de `palette-audit.ts` en todo `src/`.
- **RF-13:** EL SISTEMA reproduce de forma continua la línea de tiempo de **`20,5 s`** del HTML original: día con 26 fotones atraídos (`0–5,4 s`), anochecer (`5,4–8,0 s`), terremoto nocturno (`8,8–14,0 s`) con ondas sísmicas, sacudida (`shakeX`/`shakeY`), chispas/arcos eléctricos en postes y apagón progresivo de vecinos, oasis de luz solar nocturno (`10,8–18,6 s`) y amanecer (`18,6–20,5 s`).
- **RF-14:** EL SISTEMA omite **todas** las descripciones y controles superpuestos dentro del marco de la animación: no renderiza la insignia de estado superior derecha (`frame-status`), ni los botones de control inferiores (`frame-controls`: `Día · Fotones`, `Noche · Terremoto`, `Pausar`/`Reanudar`), ni `bg-switcher`. El marco muestra únicamente el lienzo `<canvas>` limpio (`0` textos y `0` botones dentro del marco).
- **RF-15:** EL SISTEMA mantiene el `<canvas>` sin parada de `Tab` redundante y sin texto oculto de anuncios automáticos, ofreciendo una descripción accesible concisa en el contenedor de la figura sin elementos interactivos dentro del lienzo.
- **RF-16:** CUANDO el escenario sale del área visible de la pantalla (`IntersectionObserver`) o la pestaña del navegador pasa a segundo plano (`visibilitychange`), EL SISTEMA pausa automáticamente el avance de la animación y lo reanuda limpiamente al volver a estar visible (acotando el salto de tiempo `dt`).
- **RF-17:** MIENTRAS la preferencia de movimiento reducido del sistema (`prefers-reduced-motion: reduce`) esté activa, EL SISTEMA detiene el bucle continuo (`rAF`) y la sacudida sísmica, muestra un fotograma estático calmo del estado oasis nocturno (`t ≈ 15,0 s`), y reacciona en vivo a cambios de `matchMedia`.
- **RF-18:** EL SISTEMA muestra debajo del marco del escenario la fila `.specs-row` de 3 especificaciones arquitectónicas fiel al HTML entregado (3 columnas en escritorio, apiladas limpiamente en móvil):
  1. **`Anclaje antisísmico`** — `Estructura reforzada preparada para zonas de alta actividad sísmica.`
  2. **`Cambio en milisegundos`** — `Transición automática a batería ante cualquier corte de la red pública.`
  3. **`Autonomía continua`** — `La energía solar almacenada de día mantiene tu casa iluminada de noche.`
- **RF-19:** EL SISTEMA integra al final de `#resiliencia` la banda tipográfica `.statement-band` fiel al HTML entregado:
  1. Superficie de fondo `#f8fafc` con generoso espacio vertical (`clamp(110px, 17vw, 200px)`).
  2. Frase destacada `.statement-quote` en `Inter`: **`Un oasis de luz cuando todo lo demás se apaga.`**, destacando **`oasis de luz`** con el gradiente original del HTML (`background: linear-gradient(120deg, #b45309 0%, #d97706 48%, #059669 100%); -webkit-background-clip: text; background-clip: text; color: transparent;`) como excepción aprobada por el usuario.
  3. Botón pill `.cta-btn` oscuro (`#0f172a` con texto `#ffffff`, hover `#1e293b`, `border-radius: 999px`, altura `>= 44 px`, foco visible `2 px` en `#0e7490`) con el texto **`Solicitar cotización`** e ícono de flecha decorativo (`aria-hidden="true"`), enlazando directamente a **`/cotizador`** (sin abrir modal ni incrustar formulario en Inicio).
  4. Nota inferior: **`Evaluación técnica de techo y respaldo solar sin costo.`**

### Integridad editorial y veracidad comercial

- **RF-20:** EL SISTEMA mantiene Inicio completamente libre de términos prohibidos (`industrial`, `empresas`, `whatsapp`, `testimonio`, `reseña`, `portafolio`), emojis, formularios de cotización y símbolos `%`. `VERIFIED_HOME_NUMBERS` admite `24` y `7` (provenientes literalmente de `24/7` en `#pilares`) junto a `5`, `100` y `37`, y en `HomePage.test.tsx` el `<main>` mantiene `13` enlaces enfocables y `#resiliencia` expone **`0` botones** (solo el enlace `Solicitar cotización` → `/cotizador`).

## Requisitos no funcionales

- **RNF-1 (Accesibilidad WCAG 2.1 AA):** Todo texto visible en `#pilares` y `#resiliencia` cumple relación de contraste `>= 4,5:1` sobre su fondo; el enlace `Solicitar cotización` tiene foco visible (`2 px` en `#0e7490`), área táctil `>= 44 px` y flecha decorativa oculta a lectores de pantalla; el contenedor de la escena expone una etiqueta accesible clara.
- **RNF-2 (Responsividad):** Ambas secciones (`#pilares` y `#resiliencia`) se adaptan sin desborde horizontal desde `360×640` (móvil) hasta `1440 px+` (escritorio), conservando proporción legible del marco `16 / 9.4` y espaciado limpio de `.specs-row` y `.statement-band`.
- **RNF-3 (Paleta oficial, excepciones aprobadas y cero restos heredados):** Todo el código bajo `src/` (incluido el código del `<canvas>` y la banda `.statement-band`) mantiene `0` apariciones de los 21 colores retirados de `palette-audit.ts`. Se admiten los tokens oficiales Platino & Aqua Volt (incluidos `#0c1317`, `#142026`, `#f8fafc` para el velo/respaldo en `#pilares`) y, como excepciones explícitas aprobadas por el usuario en `#resiliencia`, los colores originales del `<canvas>` y de `.statement-band` (`#f8fafc`, `#0f172a`, `#1e293b`, `#b45309`, `#d97706`, `#059669`).
- **RNF-4 (Limpieza de recursos y rendimiento):** Al abandonar o desmontar la página, EL SISTEMA cancela el ciclo de animación (`cancelAnimationFrame`) y libera todos los observadores y escuchadores de eventos (`IntersectionObserver`, `ResizeObserver`, `visibilitychange`, `matchMedia`) sin fugas de memoria ni errores en consola.
- **RNF-5 (Sin código muerto ni dependencias sin uso):** No permanecen en el proyecto `three`, `@types/three` ni archivos huérfanos, estilos o pruebas exclusivas de Spec 004 (`BlurText`, `StarBorder`, `SeismicNeighborhoodScene`, `seismic-resilience-data`, `seismic-resilience-logic`), ni referencias residuales a `Platypi`, manteniendo operativo `SpotlightCard` para `SavingsVisual`.

## Casos límite

- **CL-1 (Fallo al cargar imagen en `#pilares`):** SI alguna de las cuatro fotografías de las tarjetas de `#pilares` no logra cargarse, ENTONCES EL SISTEMA oculta el elemento roto, conserva la altura/proporción del contenedor con un fondo oscuro neutro oficial (`#0c1317` / `#142026`) de contraste suficiente para el ícono blanco centrado y mantiene intacta la descripción textual.
- **CL-2 (Contexto gráfico 2D no disponible):** SI el entorno de ejecución no provee `getContext("2d")` para el lienzo (por ejemplo JSDOM o navegadores restringidos), ENTONCES EL SISTEMA no lanza excepciones, muestra un respaldo visual limpio y accesible describiendo la escena de resiliencia solar sin botones ni etiquetas de control superpuestas, y mantiene operativos el encabezado, las 3 especificaciones y el enlace `Solicitar cotización` hacia `/cotizador`.
- **CL-3 (Pausa y reanudación por visibilidad/viewport):** SI el usuario cambia de pestaña o se desplaza fuera de `#resiliencia` y luego regresa, ENTONCES EL SISTEMA reanuda la animación desde el punto pausado sin saltos bruscos de tiempo (`dt` acotado).
- **CL-4 (Alternancia dinámica de movimiento reducido):** SI `prefers-reduced-motion: reduce` está activo al cargar Inicio, la maqueta renderiza un fotograma estático calmo de oasis (`t ≈ 15,0 s`) sin sacudida ni bucle `rAF`; SI cambia dinámicamente `matchMedia`, el escenario reacciona en vivo deteniendo o reanudando el ciclo según corresponda.
- **CL-5 (Pantallas muy angostas `360×640` en `#resiliencia`):** En anchos de `360 px`, el marco limpio del `<canvas>` mantiene su proporción sin recorte ni desborde, `.specs-row` se apila en una columna y `.statement-band` con el botón pill `Solicitar cotización` conserva legibilidad y cero desborde horizontal.
- **CL-6 (Redimensionado de ventana):** CUANDO cambia el tamaño de la ventana del navegador, EL SISTEMA recalcula las dimensiones del `<canvas>` manteniendo nitidez proporcional a la densidad de píxeles (`devicePixelRatio`) sin deformar el vecindario `3×3`.

## Fuera de alcance

- Modificar la estructura, copy o lógica funcional de otras páginas (`/soluciones`, `/cotizador`, `/financiamiento`, `/nosotros`), salvo la adopción global de la tipografía `Inter` (`RF-21`) y la actualización de `DESIGN.md`.
- Incluir un selector de tema/fondo (`bg-switcher`) en `#resiliencia`.
- Incluir descripciones, insignias de estado (`frame-status`) o botones de control (`frame-controls`) dentro del marco de la animación de `#resiliencia`.
- Incorporar un modal o formulario de cotización dentro de Inicio (`Solicitar cotización` navega directamente a `/cotizador`).
- Agregar enlaces, botones interactivos o estados expandibles en las 4 tarjetas de `#pilares`.
- Alterar la estructura o copy de la portada Hero, `Propósito y trayectoria`, el mapa interactivo de las 37 comunas (`#cobertura`), `Soluciones`, `Tecnología y beneficios`, `Propuesta de ahorro`, el cierre oscuro o el `Footer`.

## Criterios de finalización

1. Toda la aplicación usa la tipografía global `Inter` (`400/500/600/700`) y no quedan referencias a `Platypi` en código ni en `DESIGN.md`.
2. Inicio renderiza exactamente las 10 secciones en el orden especificado en RF-1, con `#pilares` intacto como Sección 2 y `#resiliencia` como Sección 6.
3. `#resiliencia` reproduce literalmente la animación isométrica 2.5D de `20,5 s` del HTML entregado en un marco limpio (`16 / 9.4`, `border-radius: 24px`, sombra `0 24px 64px rgba(15, 23, 42, 0.12)`) con `0` textos y `0` botones superpuestos (`0` botones en `#resiliencia`), pausa fuera de pantalla/pestaña oculta, soporte de movimiento reducido y respaldo sin `getContext("2d")`.
4. Debajo del marco se muestran `.specs-row` (3 especificaciones exactas) y `.statement-band` fiel al HTML original (`#f8fafc`, `Un oasis de luz cuando todo lo demás se apaga.` con gradiente `linear-gradient(120deg, #b45309 0%, #d97706 48%, #059669 100%)` en `oasis de luz`, botón pill oscuro `Solicitar cotización` → `/cotizador` sin modal y nota inferior).
5. Todas las pruebas automatizadas del proyecto (`npm test`, `palette-audit.test.ts`), `npm run typecheck`, `npm run build` y la verificación visual en escritorio y móvil (`360×640`) pasan en verde sin errores ni desborde horizontal.

## Dudas abiertas

Ninguna. El usuario definió explícitamente todos los cambios solicitados sobre tipografía global (`Inter`), fidelidad literal de la animación sin descripciones/controles superpuestos y banda final original con enlace a `/cotizador`.
