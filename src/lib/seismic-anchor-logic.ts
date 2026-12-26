/**
 * Lógica pura para la coreografía sticky de #resiliencia en Inicio:
 * - Pantalla blanca sola con "Ingeniería antisísmica sobre tu techo."
 * - Trazo sismógrafo irregular sincronizado 1:1 con el temblor vertical elástico
 *   de las 11 letras de "antisísmica".
 * - 4 pernos estructurales hexagonales cayendo en orden alternado sobre el riel
 *   INFERIOR de "antisísmica" con finos hilos punteados (estilo cotizador), giro
 *   de rosca al incrustarse, LED cian (#00B4D8) y pulso ripple al hacer tope.
 * - Desaparición limpia del sismógrafo al elevar el titular para aprovechar todo
 *   ese alto en agrandar la maqueta isométrica 2.5D.
 */

export interface SeismicScrewSpec {
  readonly id: string;
  /** Posición horizontal relativa [0..1] a lo largo del riel inferior de "antisísmica". */
  readonly xFraction: number;
  /** Progreso de scroll [0..1] donde inicia el descenso del perno. */
  readonly dropStartP: number;
  /** Progreso de scroll [0..1] donde la arandela hace tope sobre el riel inferior. */
  readonly dropEndP: number;
}

export interface SeismicScrewFrame {
  readonly id: string;
  readonly xFraction: number;
  /** 0..1 avance del descenso del perno */
  readonly progress: number;
  /** Desplazamiento vertical en px (negativo arriba -> 0 arandela asentada sobre el riel) */
  readonly offsetY: number;
  /** 0..1 opacidad del perno */
  readonly screwOpacity: number;
  /** 0..1 opacidad del hilo punteado fino superior (desaparece al hacer tope) */
  readonly threadOpacity: number;
  /** 0..1 progreso de hundimiento del vástago roscado (scaleY 1 -> 0 dentro del casquillo) */
  readonly seatedT: number;
  /** Desplazamiento vertical en unidades SVG de las líneas diagonales de la rosca (simula giro) */
  readonly threadSpinY: number;
  /** 0..1 encendido del micro-LED cian (#00B4D8) al quedar fijado */
  readonly ledOpacity: number;
  /** Escala y opacidad del pulso ripple cian (#00B4D8) al hacer tope sobre el casquillo */
  readonly rippleScale: number;
  readonly rippleOpacity: number;
  /** 0..1 aparición del casquillo sobre el riel de 1px */
  readonly casquilloOpacity: number;
}

export interface SeismicAnchorFrame {
  /** 0..1 progreso del trazo sismógrafo irregular 1px */
  readonly dividerPathLength: number;
  /** 0..1 opacidad/escala del punto de calma donde la línea queda recta */
  readonly dividerAnchorT: number;
  /** 0..1 opacidad del bloque sismógrafo (desaparece al elevar el titular) */
  readonly dividerOpacity: number;
  /** Desplazamiento vertical del bloque sismógrafo al retirarse */
  readonly dividerY: number;
  /** 0..1 envolvente global de temblor vertical en "antisísmica" (0 antes del sismo y 0 tras el 4º perno) */
  readonly tremorEnvelope: number;
  /** Estado cuadro a cuadro de los 4 pernos estructurales hexagonales */
  readonly screws: readonly SeismicScrewFrame[];
  /** 0..1 progreso del riel estructural de 1px bajo "antisísmica" */
  readonly railLockT: number;
  /** 0..1 progreso de elevación del titular hacia el tope superior */
  readonly headerLiftT: number;
  /** 0..1 aparición por fade del subtítulo */
  readonly subtitleOpacity: number;
  readonly subtitleY: number;
  /** 0..1 aparición por fade de la maqueta isométrica 2.5D agrandada */
  readonly stageOpacity: number;
  readonly stageY: number;
  readonly stageScale: number;
}

/**
 * 4 pernos distribuidos en el riel inferior de "antisísmica" cayendo en orden
 * alternado (centro-izq -> derecha -> izquierda -> centro-der) estilo cotizador.
 */
export const SEISMIC_SCREWS: readonly SeismicScrewSpec[] = [
  { id: "screw-left", xFraction: 0.11, dropStartP: 0.36, dropEndP: 0.52 },
  { id: "screw-mid-left", xFraction: 0.37, dropStartP: 0.25, dropEndP: 0.41 },
  { id: "screw-mid-right", xFraction: 0.63, dropStartP: 0.44, dropEndP: 0.6 },
  { id: "screw-right", xFraction: 0.89, dropStartP: 0.31, dropEndP: 0.47 },
];

export const SCREW_DROP_HEIGHT_PX = 205;
export const SCREWS_LOCKED_P = 0.6;
export const CONTENT_REVEAL_START_P = 0.68;

export function clamp01(value: number): number {
  if (value <= 0) return 0;
  if (value >= 1) return 1;
  return value;
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function computeSeismicAnchorFrame(rawProgress: number): SeismicAnchorFrame {
  const p = clamp01(rawProgress);

  // 1. Trazo sismógrafo irregular: sincronizado 1:1 con el temblor (0.06..0.60) y recto al final (0.60..0.68)
  const dividerPathLength = clamp01(p / 0.68);
  const dividerAnchorT = easeOutCubic(clamp01((p - 0.58) / (0.66 - 0.58)));

  // Desaparece suavemente justo al iniciar la elevación del titular para liberar todo su alto
  const dividerFadeT = easeOutCubic(clamp01((p - 0.65) / (0.76 - 0.65)));
  const dividerOpacity = 1 - dividerFadeT;
  const dividerY = -18 * dividerFadeT;

  // 2. Riel estructural de 1px bajo "antisísmica" aparece cuando empieza la caída de pernos
  const railLockT = easeOutCubic(clamp01((p - 0.24) / (0.36 - 0.24)));

  // 3. Caída escalonada de los 4 pernos hexagonales sobre el riel inferior
  const screws: SeismicScrewFrame[] = SEISMIC_SCREWS.map((spec) => {
    const rawT = clamp01(
      (p - spec.dropStartP) / Math.max(spec.dropEndP - spec.dropStartP, 0.01),
    );
    const eased = easeOutCubic(rawT);

    // Micro-asentamiento mecánico al hacer tope sobre la arandela (estilo cotizador)
    const settleBounce =
      rawT > 0.84 && rawT < 1
        ? -Math.sin(((rawT - 0.84) / 0.16) * Math.PI) * 2.8
        : 0;

    const offsetY =
      rawT <= 0
        ? -SCREW_DROP_HEIGHT_PX
        : -(1 - eased) * SCREW_DROP_HEIGHT_PX + settleBounce;
    const screwOpacity = clamp01(rawT / 0.14);

    // Hilo vertical fino punteado visible mientras desciende y se desvanece al hacer tope
    const threadOpacity =
      rawT > 0.01 && rawT < 0.99 ? (1 - rawT) * 0.58 : 0;

    // Hundimiento del vástago roscado (scaleY 1 -> 0) + desplazamiento de rosca (giro) al calzar
    const seatedT = easeOutCubic(
      clamp01((p - (spec.dropEndP - 0.055)) / 0.075),
    );
    const threadSpinY = (rawT * 7.2 + seatedT * 10.8) % 3.6;

    // Micro-LED cian (#00B4D8) se enciende al quedar fijado
    const ledOpacity = easeOutCubic(
      clamp01((p - (spec.dropEndP - 0.015)) / 0.045),
    );

    // Pulso ripple cian (#00B4D8) que se expande y desvanece al hacer tope
    const rippleRaw = clamp01((p - (spec.dropEndP - 0.01)) / 0.12);
    const rippleEased = easeOutCubic(rippleRaw);
    const rippleScale = 0.35 + rippleEased * 2.45;
    const rippleOpacity =
      rippleRaw > 0.001 && rippleRaw < 0.999
        ? Math.sin(Math.min(rippleRaw * 4, 1) * (Math.PI / 2)) *
          (1 - rippleEased) *
          0.92
        : 0;

    const casquilloOpacity = easeOutCubic(
      clamp01((p - (spec.dropStartP + 0.02)) / 0.08),
    );

    return {
      id: spec.id,
      xFraction: spec.xFraction,
      progress: rawT,
      offsetY,
      screwOpacity,
      threadOpacity,
      seatedT,
      threadSpinY,
      ledOpacity,
      rippleScale,
      rippleOpacity,
      casquilloOpacity,
    };
  });

  // 4. Envolvente del temblor vertical: arranca junto con la irregularidad del sismógrafo (p=0.06)
  //    y llega a 0 exacto cuando el 4º perno hace tope (SCREWS_LOCKED_P = 0.60)
  const quakeRampIn = easeOutCubic(clamp01((p - 0.055) / (0.14 - 0.055)));
  const landedFraction =
    screws.reduce(
      (acc, s) => acc + (s.progress >= 0.96 ? 1 : s.progress * 0.55),
      0,
    ) / screws.length;
  const globalDamp =
    p >= SCREWS_LOCKED_P
      ? 0
      : Math.max(0, 1 - Math.pow(landedFraction, 1.35));
  const tremorEnvelope = quakeRampIn * globalDamp;

  // 5. Elevación limpia del titular hacia el tope superior + fade del subtítulo y maqueta 2.5D agrandada
  const headerLiftT = easeInOutCubic(
    clamp01((p - CONTENT_REVEAL_START_P) / (0.87 - CONTENT_REVEAL_START_P)),
  );
  const subtitleRevealT = easeOutCubic(clamp01((p - 0.74) / (0.88 - 0.74)));
  const stageRevealT = easeOutCubic(clamp01((p - 0.79) / (0.94 - 0.79)));

  return {
    dividerPathLength,
    dividerAnchorT,
    dividerOpacity,
    dividerY,
    tremorEnvelope,
    screws,
    railLockT,
    headerLiftT,
    subtitleOpacity: subtitleRevealT,
    subtitleY: (1 - subtitleRevealT) * 20,
    stageOpacity: stageRevealT,
    stageY: (1 - stageRevealT) * 28,
    stageScale: 0.972 + stageRevealT * 0.028,
  };
}

/**
 * Calcula el desplazamiento vertical elástico (arriba/abajo en px) de una letra
 * individual de "antisísmica", amortiguando localmente a medida que los pernos
 * cercanos aterrizan sobre el riel inferior.
 */
export function computeCharSpringOffsetY(
  charIndex: number,
  totalChars: number,
  timeSec: number,
  frame: SeismicAnchorFrame,
): number {
  if (frame.tremorEnvelope <= 0.001) {
    return 0;
  }

  const charPos = totalChars > 1 ? charIndex / (totalChars - 1) : 0.5;

  let localLock = 0;
  for (let i = 0; i < frame.screws.length; i += 1) {
    const screw = frame.screws[i];
    if (screw.progress <= 0.65) continue;
    const dist = Math.abs(charPos - screw.xFraction);
    const influence = Math.max(0, 1 - dist / 0.34);
    const lockStrength = clamp01((screw.progress - 0.65) / 0.35);
    localLock = Math.max(localLock, influence * lockStrength * 0.85);
  }

  const amplitude = 9.5 * frame.tremorEnvelope * (1 - localLock);
  const primaryWave = Math.sin(timeSec * 28 + charIndex * 1.35);
  const springOvertone = Math.sin(timeSec * 46 - charIndex * 0.9) * 0.32;
  return (primaryWave + springOvertone) * amplitude;
}
