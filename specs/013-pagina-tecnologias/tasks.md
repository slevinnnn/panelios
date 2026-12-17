# Tareas — Spec 013: Página de Tecnologías

Ordenadas por dependencia técnica. Cada tarea sigue TDD (tests en rojo primero → implementación mínima limpia → tests en verde).

- [x] **T1. Activar navegación a `/tecnologias`, mantener rutas Hero oscuras (4) con `light-surface` en `/tecnologias` (por portada blanca limpia de estudio aprobada) y ampliar rutas públicas de transición (7→8) preservando Footer intacto.** `RF-1`, `RF-2`, `RF-3`
  - Actualizar primero los tests en `src/lib/__tests__/navbar-logic.test.ts`, `src/components/__tests__/Navbar.test.tsx` y `src/lib/__tests__/page-transition-logic.test.ts` para el contrato evolucionado (`/tecnologias` activo, `light-surface` en `/tecnologias` por portada blanca aprobada, `8` rutas públicas, `aria-current="page"`, cierre del menú móvil y ausencia de «Ingresar»).
  - Implementar los cambios en `src/lib/navbar-logic.ts`, `src/components/Navbar.tsx`, `src/components/navbar.css` y `src/lib/page-transition-logic.ts` sin modificar `Footer.tsx` ni `footer-data.ts`.
  - Hecho cuando: `npx vitest run src/lib/__tests__/navbar-logic.test.ts src/components/__tests__/Navbar.test.tsx src/lib/__tests__/page-transition-logic.test.ts src/components/__tests__/Footer.test.tsx` pasa en verde y `npm run typecheck` no reporta errores.

- [x] **T2. Crear catálogo de los 4 equipos y lógica pura determinista de los 4 simuladores y ciclo de vida de lluvia.** `RF-5`, `RF-7`, `RF-9`–`RF-24`, `CL-1`–`CL-7`
  - Escribir primero `src/lib/__tests__/tecnologias-logic.test.ts` cubriendo: catálogo exacto de los 4 modelos (0 Pylontech, 5 rutas locales `/assets/tecnologias/*.jpg`, 0 URLs externas), modelo matemático de Paneles (`N = 2` inicial, `Verano 585 W / 3.8 kWh`, `Invierno 269 W / 1.75 kWh`, curva `07:00–19:00`, `250 W` activos iniciales, sobrecarga `+ Agregar K`, techo `12` y `0 W`), matriz completa de 6 estados del Inversor (`Mediodía`/`Noche`/`Madrugada` × `normal`/`corte < 10 ms` + `SoC` con reserva `10 %–80 %`), Batería Huawei LUNA2000 (`1–4` módulos `× 5.0 × 0.90`, 8 artefactos propios, 4 Modos `150/225/400/690 W`, personalizado, `H h MM m`, `0 W → En espera / Sin consumo`, barra `96 h`), Anclaje (`0 %–100 %`, 4 estados textuales, 3 hotspots, integridad constante `0,0 mm` / `100 % Hermético` / `> 2,8x`) y compuertas de montaje/pausa de lluvia.
  - Implementar `src/lib/tecnologias-data.ts` y `src/lib/tecnologias-logic.ts`.
  - Hecho cuando: `npx vitest run src/lib/__tests__/tecnologias-logic.test.ts` pasa al 100 % en verde con todos los casos límite cubiertos.

- [x] **T3. Implementar las escenas isométricas 2.5D en Canvas 2D (`TecnologiasCanvas25D`) y la capa de lluvia invernal a viewport completo (`WinterRainOverlay`).** `RF-11`, `RF-12`, `RF-15`–`RF-17`, `RF-20`, `RF-22`, `RF-23`, `RNF-1`–`RNF-3`, `CL-3`
  - Escribir primero `src/components/__tests__/WinterRainOverlay.test.tsx` (montaje solo en `paneles + invierno`, `pointer-events: none`, `z-index` por debajo de Navbar y Drawer, pausa fuera de viewport con `IntersectionObserver`, pausa en `document.hidden`, desactivación con `prefers-reduced-motion: reduce` y desmontaje limpio sin fugas de `requestAnimationFrame`) y tests básicos de render/fallback/reduced-motion de `TecnologiasCanvas25D`.
  - Implementar `src/components/TecnologiasCanvas25D.tsx` (4 escenas 2.5D dedicadas en paleta Platino & Aqua Splash) y `src/components/WinterRainOverlay.tsx`.
  - Hecho cuando: `npx vitest run src/components/__tests__/WinterRainOverlay.test.tsx` pasa en verde y las escenas 2.5D compilan sin dependencias 3D externas.

- [x] **T4. Implementar `TecnologiasHero`, `TecnologiasLab` (`65 % / 35 %`), Drawer modal accesible y hoja `tecnologias.css`.** `RF-4`–`RF-25`, `RNF-1`, `RNF-4`–`RNF-6`, `CL-1`–`CL-7`
  - Escribir primero `src/components/__tests__/TecnologiasLab.test.tsx` verificando: portada fija sin carrusel y CTA `Cotizar` → `/cotizador`, 4 pestañas accesibles (`ArrowLeft`/`ArrowRight`/`Home`/`End`), **una única imagen representativa** sobre el selector numérico en Pestaña 01 (incluso con `6` o `12` paneles) y en Pestaña 03 (incluso con `4` módulos), activación/desmontaje de lluvia al alternar `Invierno`/`Verano` o cambiar pestaña, sobrecarga `+ Agregar K`, simulación de corte `< 10 ms`, modos y personalización de Batería, 3 hotspots y 4 presets del Anclaje, conservación de estado entre pestañas, Drawer (`role="dialog"`, `aria-modal="true"`, trampa de foco, `Escape`, clic en backdrop y retorno de foco) y respaldo `onError` de imágenes.
  - Implementar `src/components/TecnologiasHero.tsx`, `src/components/TecnologiasLab.tsx` y `src/components/tecnologias.css` respetando superficie clara `#ffffff`/`#edf1f4`, *The Two Borders Rule*, *The Aqua Ink Rule*, objetivos táctiles `>= 44 px`, `tabular-nums` y `0` `text-transform: uppercase`.
  - Hecho cuando: `npx vitest run src/components/__tests__/TecnologiasLab.test.tsx` pasa en verde.

- [x] **T5. Integrar la ruta pública `src/app/tecnologias/page.tsx` y verificar la presencia de las 5 imágenes locales aprobadas.** `RF-1`–`RF-6`, `RF-9`, `RNF-6`
  - Escribir primero `src/app/tecnologias/__tests__/page.test.tsx` verificando `metadata` de Panelios, render integrado de `Navbar`, `TecnologiasHero`, `TecnologiasLab` y `Footer` (sin cambios en enlaces del Footer), `0` menciones a Pylontech y `0` URLs externas de imágenes en los módulos de tecnologías.
  - Implementar `src/app/tecnologias/page.tsx` e integrar las 5 imágenes locales aprobadas por el usuario en `public/assets/tecnologias/{hero,panel-585w,inversor-huawei,bateria-huawei,anclaje-panelios}.jpg`.
  - Hecho cuando: `npx vitest run src/app/tecnologias/__tests__/page.test.tsx` pasa en verde y los 5 archivos de imagen existen localmente en `public/assets/tecnologias/`.

- [x] **T6. Auditoría integral de paleta, accesibilidad, ausencia de Pylontech/URLs externas, suite completa y build de producción.** `RF-9`, `RNF-1`–`RNF-6`
  - Verificar que `src/lib/__tests__/palette-audit.test.ts` pasa con `0` hallazgos de colores retirados, confirmar `0` apariciones de `#00C2CB`, `#0891B2`, `pylontech` y `text-transform: uppercase` en los archivos de tecnologías, y ejecutar la suite completa del proyecto.
  - Hecho cuando: `npm test`, `npm run typecheck` y `npm run build` terminan en verde con `0` errores y la ruta `/tecnologias` se genera correctamente en el build de Next.js.
