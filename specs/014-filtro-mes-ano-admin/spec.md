# Spec 014 — Filtro de Mes y Año en el Panel de Administración

Estado: aprobada

## Contexto y objetivo

El panel de administración de Panelios (`/administrador`) actualmente presenta los indicadores de `Resumen y estadísticas`, el listado de `Base de cotizaciones` y la descarga `Exportar CSV` sobre el acumulado histórico completo, sin posibilidad de acotar el análisis comercial a un año o a un mes específico.

A medida que crece el volumen de cotizaciones residenciales reales, el equipo comercial (`Admin`) y la dirección (`Super Admin`) necesitan evaluar el desempeño mensual y anual (cantidad de cotizaciones, pipeline estimado, potencia promedio, tasa de visitas/cierres, demanda por comuna y distribución de soluciones/techos/distribuidoras) y exportar reportes periódicos sin perder acceso rápido al histórico completo.

Esta especificación persigue tres objetivos:

1. **Filtrado temporal claro y sincronizado para Operación comercial:** incorporar un selector de **Año** y **Mes** visible en `Resumen y estadísticas` y `Base de cotizaciones` que mantenga el período elegido al navegar entre ambas vistas, iniciando siempre en el histórico completo (`Todos los años` / `Todos los meses`).
2. **Consistencia de datos entre interfaz, métricas y exportación CSV:** clasificar cada cotización según su fecha de creación en la zona horaria oficial de Chile (`America/Santiago`), recalcular en vivo KPIs, gráficos y tabla, y validar el período en el servidor al exportar CSV con un nombre de archivo descriptivo.
3. **Coherencia visual y de accesibilidad Panelios:** integrar el selector dentro de la identidad vigente **Platino & Aqua Splash**, con tipografía `Host Grotesk`, sin `text-transform: uppercase`, con accesibilidad WCAG 2.1 AA y operación fluida desde `360 px` hasta `1440 px+`.

## Usuarios

- **Admin (Administrador comercial):** revisa métricas mensuales o anuales en `Resumen y estadísticas`, filtra cotizaciones por período en `Base de cotizaciones`, actualiza estados/notas y exporta reportes CSV acotados al período seleccionado.
- **Super Admin (Administrador titular / plataforma):** utiliza el mismo selector de período en las vistas de Operación comercial, manteniendo sin alteraciones las vistas de Control de plataforma (`Administradores y roles`, `Precios y tarifas` y `Auditoría y plataforma`).

## Historias de usuario

- **HU-1.** Como `Admin` o `Super Admin`, quiero seleccionar un año específico o un mes y año específico desde el panel comercial para analizar los KPIs y gráficos de ese período sin mezclar datos históricos de otros meses.
- **HU-2.** Como `Admin` o `Super Admin`, quiero que el mes y año seleccionados se mantengan sincronizados al pasar entre `Resumen y estadísticas` y `Base de cotizaciones` para revisar los clientes exactos que componen las métricas que acabo de ver.
- **HU-3.** Como `Admin` o `Super Admin`, quiero volver rápidamente al histórico completo (`Todos los años` / `Todos los meses`) para comparar el panorama global cuando lo necesite.
- **HU-4.** Como `Admin` o `Super Admin`, quiero que al presionar `"Exportar CSV"` se descarguen únicamente las cotizaciones del período seleccionado (combinado con los filtros de tabla si estoy en `Base de cotizaciones`) con un nombre de archivo que identifique el período exportado.

## Definiciones

- **Operación comercial:** conjunto formado por las dos vistas comerciales del panel `/administrador`: `Resumen y estadísticas` y `Base de cotizaciones`, junto con la acción `"Exportar CSV"`.
- **Control de plataforma:** conjunto de vistas exclusivas de `Super Admin` (`Administradores y roles`, `Precios y tarifas` y `Auditoría y plataforma`), que quedan excluidas del selector de mes y año.
- **Período seleccionado:** par `(año, mes)` donde:
  - `año` puede ser `"Todos"` (`"Todos los años"`) o un año calendario de 4 dígitos (por ejemplo `2026`).
  - `mes` puede ser `"Todos"` (`"Todos los meses"`) o un mes calendario entre `1` (`Enero`) y `12` (`Diciembre`).
- **Zona horaria de referencia:** `America/Santiago` (hora oficial de Chile), usada tanto para determinar el año y mes calendario actual como para determinar a qué año y mes pertenece la fecha de creación (`createdAt`) de cada cotización.
- **Años disponibles:** unión sin duplicados de los años presentes en las cotizaciones reales con fecha válida más el año calendario actual (en `America/Santiago`), ordenados de forma descendente (del más reciente al más antiguo).

## Requisitos funcionales

### Visibilidad, estado inicial y opciones del selector

- **RF-1.** MIENTRAS un usuario `Admin` o `Super Admin` visualice cualquiera de las vistas de **Operación comercial** (`Resumen y estadísticas` o `Base de cotizaciones`), EL SISTEMA mostrará un bloque selector de período compuesto por:
  - Un selector de **Año** etiquetado explícitamente (`Año`).
  - Un selector de **Mes** etiquetado explícitamente (`Mes`).
  - Una indicación visible del período activo (por ejemplo, `"Histórico completo"`, `"Año 2026"` o `"Abril 2026"`).
  - Un botón visible para restablecer el período al histórico completo cuando exista un año o mes seleccionado.
  EL SISTEMA no mostrará este selector en las vistas de **Control de plataforma** (`Administradores y roles`, `Precios y tarifas` y `Auditoría y plataforma`).
- **RF-2.** CUANDO un usuario autenticado cargue `/administrador`, EL SISTEMA inicializará el selector de período en `"Todos los años"` y `"Todos los meses"`, exhibiendo el histórico completo de cotizaciones reales.
- **RF-3.** EL SISTEMA poblará:
  - El selector de **Año** con la opción `"Todos los años"` seguida por todos los años disponibles (años con cotizaciones reales válidas más el año calendario actual en `America/Santiago`), sin duplicados y ordenados de mayor a menor.
  - El selector de **Mes** con la opción `"Todos los meses"` seguida por los 12 meses calendario en español (`Enero`, `Febrero`, `Marzo`, `Abril`, `Mayo`, `Junio`, `Julio`, `Agosto`, `Septiembre`, `Octubre`, `Noviembre`, `Diciembre`).

### Reglas de combinación entre Año y Mes

- **RF-4.** EL SISTEMA aplicará las siguientes reglas deterministas entre ambos selectores:
  - MIENTRAS el selector de **Año** tenga valor `"Todos los años"`, el selector de **Mes** permanecerá en `"Todos los meses"`.
  - CUANDO el usuario elija un mes específico (`Enero` a `Diciembre`) mientras el **Año** está en `"Todos los años"`, EL SISTEMA fijará automáticamente el **Año** al año calendario actual (en `America/Santiago`) y aplicará el filtro de ese mes y año.
  - CUANDO el usuario cambie el selector de **Año** a `"Todos los años"`, EL SISTEMA restablecerá automáticamente el selector de **Mes** a `"Todos los meses"`.
  - CUANDO el usuario elija un año específico y mantenga el **Mes** en `"Todos los meses"`, EL SISTEMA filtrará todas las cotizaciones correspondientes a los 12 meses de ese año.

### Clasificación temporal y sincronización en Operación comercial

- **RF-5.** EL SISTEMA clasificará cada cotización en un año y mes calendario evaluando su marca de tiempo `createdAt` en la zona horaria `America/Santiago`, aplicando la misma regla tanto en la interfaz como en el servidor. SI una cotización histórica carece de `createdAt` o contiene una fecha no interpretable, ENTONCES EL SISTEMA la incluirá cuando el período sea `"Todos los años"` / `"Todos los meses"` y la excluirá cuando exista un año o mes específico activo.
- **RF-6.** CUANDO el usuario seleccione un año o un mes y año en cualquiera de las vistas de **Operación comercial**, EL SISTEMA mantendrá esa misma selección sincronizada al cambiar entre `Resumen y estadísticas` y `Base de cotizaciones`:
  - En `Resumen y estadísticas`, EL SISTEMA recalculará inmediatamente los 4 KPIs (`Cotizaciones totales`, `Pipeline estimado`, `Potencia promedio`, `Visitas / Cerrados`) y los 4 bloques analíticos (`Distribución por solución`, `Porcentaje por tipo de techo`, `Top comunas con mayor demanda`, `Estética y distribuidoras eléctricas`) usando exclusivamente las cotizaciones del período seleccionado.
  - En `Base de cotizaciones`, EL SISTEMA combinará el filtro de período con los filtros existentes (búsqueda de texto, solución, tipo de techo y estado comercial) y actualizará el conteo mostrado en la barra de filtros.
  - En la barra lateral, el contador numérico junto a `Base de cotizaciones` reflejará en vivo la cantidad de cotizaciones pertenecientes al período seleccionado.
- **RF-7.** CUANDO el usuario cambie el estado comercial o guarde una nota interna de una cotización mientras un período esté activo, EL SISTEMA conservará el período seleccionado sin reiniciarlo y actualizará los KPIs, gráficos y tabla del período en tiempo real.

### Restablecimiento y estados vacíos

- **RF-8.** CUANDO el usuario active el botón de restablecer período en el selector temporal, EL SISTEMA volverá a `"Todos los años"` y `"Todos los meses"`; CUANDO el usuario active `"Limpiar filtros"` en `Base de cotizaciones`, EL SISTEMA restablecerá tanto los filtros de la tabla (búsqueda, solución, techo, estado) como el período seleccionado a `"Todos los años"` y `"Todos los meses"`.
- **RF-9.** SI el período seleccionado no contiene cotizaciones reales, ENTONCES:
  - En `Resumen y estadísticas`, EL SISTEMA mostrará todos los KPIs en cero (`0`, `$0`, `0 kWp`, `0%`, sin `NaN` ni errores de división por cero) y estados vacíos claros en los 4 bloques analíticos indicando que no hay cotizaciones registradas para el período seleccionado.
  - En `Base de cotizaciones`, EL SISTEMA mostrará un estado vacío informativo mencionando el período/filtros activos y permitiendo restablecer los filtros en un clic.

### Exportación CSV filtrada por período y exclusión de plataforma

- **RF-10.** CUANDO un usuario `Admin` o `Super Admin` active `"Exportar CSV"`, EL SISTEMA enviará al servidor el período seleccionado (`year` y, cuando aplique, `month`), además de los filtros de tabla activos si la acción se ejecuta desde `Base de cotizaciones`:
  - El servidor validará estrictamente `year` (entero de 4 dígitos entre `2000` y `2100`) y `month` (entero entre `1` y `12`, permitido únicamente cuando se envía junto a un `year` válido); SI los parámetros son inválidos o llega `month` sin `year`, ENTONCES EL SISTEMA rechazará la solicitud con estado `400` y un mensaje de error claro, sin generar descarga.
  - SI el conjunto filtrado contiene `1` o más cotizaciones, ENTONCES EL SISTEMA descargará el CSV UTF-8 con BOM manteniendo exactamente las 18 columnas vigentes, con nombre de archivo descriptivo según el período:
    - Mes y año específicos: `panelios-cotizaciones-YYYY-MM.csv` (ej. `panelios-cotizaciones-2026-04.csv`).
    - Año completo (`Todos los meses`): `panelios-cotizaciones-YYYY.csv` (ej. `panelios-cotizaciones-2026.csv`).
    - Histórico completo (`Todos los años`): `panelios-cotizaciones-YYYY-MM-DD.csv` (comportamiento vigente).
    Además, EL SISTEMA registrará en la auditoría la cantidad de cotizaciones exportadas junto al período aplicado.
  - SI el conjunto filtrado contiene `0` cotizaciones, ENTONCES EL SISTEMA mostrará el aviso `"No hay cotizaciones para exportar con los filtros actuales"` y no descargará ningún archivo.
- **RF-11.** EL SISTEMA mantendrá el `Registro de auditoría`, `Administradores y roles`, `Precios y tarifas` y la descarga de `Respaldo JSON completo` completamente independientes del selector de mes y año, de modo que el respaldo JSON incluya siempre el 100 % de las cotizaciones históricas y la auditoría muestre siempre los eventos cronológicos sin recorte por este selector.

## Requisitos no funcionales

- **RNF-1. Fidelidad de marca y sistema visual (Platino & Aqua Splash):** el bloque selector de período y sus estados activos/vacíos respetarán estrictamente la identidad vigente de Panelios: tipografía `Host Grotesk`, alineación numérica tabular (`tabular-nums`) para años y conteos, paleta **Platino & Aqua Splash** (`#85ced1`, `#2a7d81`, `#04262b`, `#0b1526` junto a las superficies claras `#ffffff` / `#edf1f4` / `#f8fafc`, tintas `#0f172a` / `#475569` y bordes `#b6c2cc` / `#64748b`), `0` colores retirados, `0` usos de `text-transform: uppercase` y `0` emojis decorativos.
- **RNF-2. Accesibilidad (WCAG 2.1 AA):** ambos selectores (`Año` y `Mes`) contarán con etiquetas `<label>` asociadas explícitamente o `aria-label` descriptivos; el bloque tendrá un contenedor semántico identificado (`role="region"` o `<section>` con `aria-label="Filtro por período"`); todos los controles interactivos (selectores y botón de restablecer) cumplirán un tamaño táctil mínimo de `44 × 44 px`, contraste `>= 4,5:1`, navegación íntegra por teclado y foco visible claro.
- **RNF-3. Responsividad:** el selector de período operará sin desborde horizontal en anchos de `360 px` a `1440 px+`, adaptando los controles en fila horizontal en escritorio y apilándose limpiamente en pantallas estrechas sin comprimir etiquetas ni recortar nombres de meses largos (`Septiembre`, `Noviembre`, `Diciembre`).
- **RNF-4. Seguridad y validación en servidor:** la exportación CSV por período continuará exigiendo sesión válida de `Admin` o `Super Admin` en el servidor antes de leer cotizaciones, y validará de forma estricta los parámetros `year` y `month` rechazando entradas malformadas o fuera de rango.
- **RNF-5. Retrocompatibilidad:** cuando el selector permanezca en su valor inicial (`Todos los años` / `Todos los meses`), todos los cálculos de KPIs, gráficos, tabla de cotizaciones y exportación CSV producirán resultados idénticos al comportamiento previo a esta spec.

## Casos límite

- **CL-1. Selección directa de un mes cuando el año está en `"Todos los años"`:** SI el usuario abre el panel (estado inicial `Todos los años` / `Todos los meses`) y selecciona directamente `"Marzo"`, ENTONCES el selector de año cambia automáticamente al año calendario actual en `America/Santiago` y todas las métricas, tabla y CSV pasan a mostrar `"Marzo <año actual>"`.
- **CL-2. Retorno del año a `"Todos los años"` tras haber filtrado un mes:** SI el usuario está viendo `"Abril 2026"` y cambia el selector de año a `"Todos los años"`, ENTONCES el selector de mes regresa automáticamente a `"Todos los meses"` y se restaura el histórico completo.
- **CL-3. Mes o año sin cotizaciones reales (`0` registros):** SI el usuario selecciona un mes o año sin registros (por ejemplo, un mes futuro del año actual o un mes sin actividad), ENTONCES `Resumen y estadísticas` muestra `0` / `$0` / `0 kWp` / `0%` y estados vacíos claros en los 4 gráficos, `Base de cotizaciones` muestra su estado vacío con acción de limpieza, y activar `"Exportar CSV"` muestra `"No hay cotizaciones para exportar con los filtros actuales"` sin descargar archivo.
- **CL-4. Cotizaciones en el borde de cambio de mes/año por zona horaria UTC vs `America/Santiago`:** SI una cotización tiene `createdAt = "2026-05-01T01:30:00.000Z"` (que en `America/Santiago`, UTC-4 en mayo, corresponde al `30 de abril de 2026 a las 21:30`), ENTONCES tanto la interfaz como el servidor de exportación CSV la clasifican en **Abril 2026** y no en Mayo 2026.
- **CL-5. Cotización histórica sin `createdAt` o con fecha inválida:** SI existe un registro histórico con `createdAt` vacío o corrupto, ENTONCES aparece al ver `"Todos los años"` / `"Todos los meses"` y queda excluido al filtrar por un año o mes específico, sin provocar errores de ejecución.
- **CL-6. Base de datos completamente vacía (`0` cotizaciones históricas):** SI aún no existen cotizaciones registradas, ENTONCES el selector de año ofrece igualmente `"Todos los años"` y el año calendario actual (sin duplicados ni listas vacías).
- **CL-7. Parámetros inválidos en la solicitud de exportación CSV:** SI se invoca la exportación CSV en el servidor con `year=abc`, `month=13`, `month=0` o `month=4` sin `year`, ENTONCES el servidor responde con error `400` y mensaje descriptivo sin generar archivo ni registrar exportación exitosa.
- **CL-8. Interacción con filtros combinados en `Base de cotizaciones`:** SI el usuario selecciona `"Abril 2026"` y además filtra por solución `"Híbrido"` y búsqueda `"Las Condes"`, ENTONCES la tabla y la exportación CSV desde `Base de cotizaciones` aplican la intersección de todos los criterios; al cambiar a `Resumen y estadísticas`, se mantiene `"Abril 2026"` sobre todas las cotizaciones de ese mes y la exportación CSV desde `Resumen y estadísticas` exporta todas las cotizaciones de `"Abril 2026"`.

## Fuera de alcance

- Selección de rangos de fechas arbitrarios (día desde / día hasta) o comparación simultánea de dos períodos lado a lado.
- Filtrado por mes y año del `Registro de auditoría`, del listado de `Administradores y roles` o del `Respaldo JSON completo`.
- Persistencia del período seleccionado en la URL, en cookies o entre sesiones distintas al recargar la página (siempre inicia en histórico completo al cargar `/administrador`).
- Gráficos de evolución histórica mes a mes nuevos (se mantienen exactamente los 4 KPIs y 4 bloques analíticos definidos en Spec 009).

## Criterios de finalización

1. En `/administrador`, las vistas `Resumen y estadísticas` y `Base de cotizaciones` muestran el selector de **Año** y **Mes** con la identidad Platino & Aqua Splash (`Host Grotesk`, sin `text-transform: uppercase`, controles `>= 44 px`, accesible por teclado y responsivo de `360 px` a `1440 px+`), mientras que las vistas exclusivas de `Super Admin` no lo muestran.
2. Al cargar `/administrador`, el selector inicia en `"Todos los años"` y `"Todos los meses"`, listando los años con cotizaciones válidas más el año actual en orden descendente sin duplicados.
3. Elegir un mes desde `"Todos los años"` fija automáticamente el año actual; volver el año a `"Todos los años"` restablece el mes a `"Todos los meses"`; el período elegido se conserva al cambiar entre `Resumen y estadísticas` y `Base de cotizaciones`.
4. KPIs, 4 gráficos, tabla de cotizaciones, contador lateral de `Base de cotizaciones` y exportación CSV clasifican las cotizaciones de manera consistente usando `America/Santiago`, manejando correctamente meses/años vacíos (`0` registros) y bordes de cambio de mes/año.
5. La exportación CSV acepta y valida en servidor `year` y `month`, rechaza con `400` combinaciones inválidas (incluido `month` sin `year`), genera el nombre de archivo descriptivo según período, registra el período en auditoría y no descarga archivo ante `0` resultados.
6. La suite completa de pruebas automatizadas, la verificación de tipos y la compilación de producción finalizan sin errores.

## Dudas abiertas

Ninguna — todas las decisiones funcionales fueron confirmadas por el usuario.
