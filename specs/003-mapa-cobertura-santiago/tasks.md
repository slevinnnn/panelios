# Tareas — Spec 003: Mapa interactivo de cobertura en las 37 comunas de Santiago

Orden de ejecución secuencial por dependencias (máx. 20–30 min por tarea). Cada tarea sigue el ciclo TDD estricto: tests primero en rojo, implementación mínima y suite afectada en verde.

## Etapa inicial completada (v1 — infraestructura base del mapa en Inicio)

- [x] **T1. Crear el módulo puro inicial de datos cartográficos y matriz de puntos (`src/lib/santiago-map-data.ts`).** RF-9, RF-10, RF-17, RF-18
  - Hecho cuando: `src/lib/__tests__/santiago-map-data.test.ts` pasa en verde.

- [x] **T2. Crear el módulo puro de simulación de haces/ondas, máquina de estados de interacción/teclado y reposicionamiento (clamping) de etiqueta (`src/lib/santiago-map-logic.ts`).** RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RNF-4
  - Hecho cuando: `src/lib/__tests__/santiago-map-logic.test.ts` pasa en verde.

- [x] **T3. Añadir el catálogo editorial verificado de cobertura en `src/lib/home-data.ts` (`HOME_COVERAGE`).** RF-7, RF-8, RNF-3
  - Hecho cuando: `src/lib/__tests__/home-data.test.ts` pasa en verde.

- [x] **T4. Implementar el componente interactivo inicial `SantiagoCoverageMap` y sus estilos Platino & Aqua Volt (`src/components/SantiagoCoverageMap.tsx` y `src/components/santiago-coverage-map.css`).** RF-5, RF-9 a RF-19, RNF-1, RNF-2, RNF-4, RNF-5
  - Hecho cuando: `src/components/__tests__/SantiagoCoverageMap.test.tsx` pasa en verde.

- [x] **T5. Integrar la sección a pantalla completa en Inicio (`src/app/page.tsx` y `src/app/home.css`) y actualizar pruebas de Inicio (`src/app/__tests__/HomePage.test.tsx`).** RF-1 a RF-8, RF-19, RNF-1 a RNF-6
  - Hecho cuando: `src/app/__tests__/HomePage.test.tsx` pasa en verde.

- [x] **T6. Sincronizar `DESIGN.md` (`7` módulos oscuros / `8` secciones en Inicio) y validar auditoría inicial.** RF-1 a RF-19, RNF-1 a RNF-6
  - Hecho cuando: `palette-audit.test.ts`, `npm test`, `npm run typecheck` y `npm run build` pasan en verde.

## Cambio de requisitos aprobado (`37 comunas`, polígonos fieles a referencia, ola expansiva comunal y `RF-20`)

- [x] **T7. Rediseñar `src/lib/santiago-map-data.ts` y `src/lib/santiago-map-logic.ts` con los 37 polígonos fieles de la imagen de referencia, polo de inaccesibilidad interior, radio máximo por comuna, matriz recortada, contorno exterior y ola expansiva comunal.** RF-9, RF-10, RF-11, RF-12, RF-17, RF-18, RNF-4
  - Hecho cuando: `src/lib/__tests__/santiago-map-data.test.ts` y `src/lib/__tests__/santiago-map-logic.test.ts` (actualizados primero en rojo) pasan en verde verificando exactamente las 37 comunas oficiales (`Cerrillos` → `Vitacura`, `Ñuñoa` entre `Maipú` y `Padre Hurtado`) con polígonos topológicos de fronteras compartidas fieles a la imagen de referencia en `viewBox 1000 × 820`, `computeVisualCenter` estrictamente interior (`isPointInPolygon === true` y `clearance > 0`) en las 37 comunas incluidas las cóncavas (`Pudahuel`, `Puente Alto`, `San José de Maipo`, `Padre Hurtado`, `Huechuraba`, `Pirque`), `computePolygonMaxRadius` cubriendo el 100 % de los vértices de cada polígono, `extractOuterContourSegments` produciendo el contorno exterior continuo, `generateSilhouetteDotMatrix` con 100 % de los puntos dentro de la unión de los 37 polígonos, los 8 arcos estáticos nuevos dentro de las 37 comunas, `computeCommunalWaveState` expandiendo de `4` a `maxRadius` con desvanecimiento limpio y `findCommuneAtPoint` + `mapInteractionReducer` operando sobre las 37 comunas.

- [x] **T8. Actualizar `src/components/SantiagoCoverageMap.tsx` y `src/components/santiago-coverage-map.css` a 37 polígonos interactivos con trama de puntos, contornos exterior/internos en `#b6c2cc`, ola expansiva recortada con `<clipPath>` y sin etiquetas fijas en reposo.** RF-5, RF-9, RF-10, RF-11, RF-12, RF-13, RF-14, RF-15, RF-16, RF-17, RF-18, RF-19, RNF-1, RNF-2, RNF-4, RNF-5
  - Hecho cuando: `src/components/__tests__/SantiagoCoverageMap.test.tsx` (actualizado primero en rojo) pasa en verde verificando 37 polígonos `<path>` interactivos (área completa seleccionable), 37 `<clipPath id="sw-commune-clip-...">` memoizados, diferenciación visual entre contorno exterior y divisiones internas en `#b6c2cc`, 0 elementos `<text>` visibles en reposo, sin selección inicial, tooltip `#142026` mostrando únicamente el nombre oficial al hover/clic/toque/foco, *roving tabindex* de 1 sola parada (`Cerrillos` ↔ `Vitacura`, `Home`/`End`/`Enter`/`Espacio`/`Escape` manteniendo foco y foco visible `2 px` `#2dd4bf`), ola expansiva radial Aqua Volt recortada al `<clipPath>` de la comuna destino durante `0,7 s` sin alterar la comuna activa del usuario, 8 arcos estáticos deterministas en movimiento reducido con conmutación en vivo, pausa/reanudación (`IntersectionObserver` + `visibilitychange`), capas estáticas memoizadas y 0 colores retirados en TSX y CSS.

- [x] **T9. Unificar la cobertura territorial de `52` a `37 comunas` en Inicio, Pie de página y Nosotros (`src/lib/home-data.ts`, `src/app/page.tsx`, `src/lib/footer-data.ts`, `src/app/nosotros/page.tsx` y sus tests), preservando intacto `Cotizador`.** RF-1, RF-2, RF-3, RF-7, RF-8, RF-20, RNF-3, RNF-6
  - Hecho cuando: `src/lib/__tests__/home-data.test.ts`, `src/lib/__tests__/footer-data.test.ts`, `src/components/__tests__/Footer.test.tsx`, `src/app/__tests__/HomePage.test.tsx` y `src/app/__tests__/SubpagesPalette.test.tsx` (actualizados primero en rojo) pasan en verde verificando `37` en `HOME_METRICS[2]` (tabular), titular `"Llegamos con energía solar a las 37 comunas de Santiago"` (con `37` tabular), `HOME_SAVINGS.highlights`, `FOOTER_BRAND` (`37 comunas · Santiago`) y `Footer`, ejemplos alineados en `Nosotros`, 0 restos de `"52 comunas"` en Inicio/Footer/Nosotros, 0 términos prohibidos/`%`/emojis, 8 secciones y 12 enlaces en `main`, `Explorar` intacto hacia `#soluciones`, transición oscura de `Navbar` en `#cobertura` y 0 regresiones en `Cotizador`, `Soluciones` y `Financiamiento`.

- [x] **T10. Sincronizar `DESIGN.md` a `37 comunas` y ejecutar auditoría integral cero-restos de paleta (`palette-audit.test.ts`), suite completa (`npm test`), tipado (`npm run typecheck`) y compilación de producción (`npm run build`).** RF-1 a RF-20, RNF-1 a RNF-6
  - Hecho cuando: `DESIGN.md` refleja consistentemente `37 comunas`, `7` módulos oscuros de contraste y `8` secciones en Inicio sin restos de `52 comunas`; `src/lib/__tests__/palette-audit.test.ts` pasa en verde con 0 coincidencias de los 21 colores retirados en todo `src/`; y `npm test`, `npm run typecheck` y `npm run build` finalizan en verde con 0 errores y 0 regresiones.
