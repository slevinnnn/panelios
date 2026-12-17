/**
 * Catálogo inmutable de copy, metadata y rutas de imágenes locales para /nosotros.
 *
 * Invariantes:
 * - 5 imágenes locales verificadas en public/assets/nosotros/*.jpg (0 URLs externas).
 * - Textos editoriales breves, claros y profesionales sin afirmaciones no verificadas.
 * - Capitalización natural sin transformaciones forzadas a mayúsculas.
 */

export const NOSOTROS_IMAGE_PATHS = {
  hero: "/assets/nosotros/hero.jpg",
  transicion: "/assets/nosotros/transicion.jpg",
  independencia: "/assets/nosotros/independencia.jpg",
  estetica: "/assets/nosotros/estetica.jpg",
  respaldo: "/assets/nosotros/respaldo.jpg",
} as const;

export const NOSOTROS_METADATA = {
  title: "Nosotros | Panelios — Energía Solar Residencial en Santiago",
  description:
    "Panelios nació en Santiago con un propósito claro: impulsar la transición hacia energías limpias en Chile desde cada hogar, con independencia energética, estética arquitectónica y respaldo continuo.",
} as const;

export const NOSOTROS_HERO = {
  headline: "Energía limpia desde tu hogar para impulsar el futuro de Chile.",
  subtitle:
    "Panelios nació en Santiago con un propósito claro: permitir que los dueños de casas generen su propia energía renovable con estética cuidada y respaldo permanente.",
  cta: {
    label: "Cotizar",
    href: "/cotizador",
  },
  imageSrc: NOSOTROS_IMAGE_PATHS.hero,
  imageAlt:
    "Casa residencial urbana en Santiago con paneles solares monocristalinos integrados en la techumbre y la Cordillera de los Andes al fondo",
} as const;

export const NOSOTROS_MANIFESTO = {
  eyebrow: "Nuestro propósito",
  heading: "Llevar a Chile hacia una transición energética limpia, empezando por cada casa.",
  body: "Panelios nació en Santiago para que cada vivienda pueda generar su propia energía limpia y renovable. Creemos que la transformación energética del país comienza en los techos de las familias, con soluciones simples, transparentes y duraderas.",
  imageSrc: NOSOTROS_IMAGE_PATHS.transicion,
  imageAlt:
    "Vivienda residencial urbana de dos pisos en Santiago con paneles solares negros bajo cielo despejado y vista a la Cordillera de los Andes",
} as const;

export interface NosotrosSplitItem {
  readonly id: "independencia" | "estetica";
  readonly eyebrow: string;
  readonly heading: string;
  readonly body: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly fallbackLabel: string;
  readonly imagePosition: "left" | "right";
}

export const NOSOTROS_SPLITS: readonly [NosotrosSplitItem, NosotrosSplitItem] = [
  {
    id: "independencia",
    eyebrow: "Independencia energética",
    heading: "Tu propia electricidad, bajo tu control cada día.",
    body: "Genera energía limpia durante las horas de sol y almacena tus excedentes en módulos silenciosos para utilizarlos cuando tu familia los necesita. Recupera autonomía frente a la red tradicional con total visibilidad desde tu teléfono.",
    imageSrc: NOSOTROS_IMAGE_PATHS.independencia,
    imageAlt:
      "Batería modular e inversor solar blanco integrados limpiamente en el muro exterior de una casa contemporánea",
    fallbackLabel: "Independencia energética residencial Panelios",
    imagePosition: "left",
  },
  {
    id: "estetica",
    eyebrow: "Estética arquitectónica",
    heading: "Instalaciones pensadas para respetar la arquitectura de tu casa.",
    body: "Cada techumbre y fachada define el carácter de tu hogar. Trabajamos con paneles monocristalinos oscuros en montaje coplanar al ras, pernería discreta y canalizaciones ocultas para mantener líneas limpias sin cables a la vista.",
    imageSrc: NOSOTROS_IMAGE_PATHS.estetica,
    imageAlt:
      "Casa urbana de dos pisos en Santiago con paneles monocristalinos negros alineados al ras del techo y fachada limpia",
    fallbackLabel: "Integración estética coplanar en techumbre",
    imagePosition: "right",
  },
] as const;

export interface NosotrosResilienceStat {
  readonly id: string;
  readonly value: string;
  readonly countTo: number;
  readonly decimals?: number;
  readonly countPrefix?: string;
  readonly countSuffix?: string;
  readonly label: string;
  readonly note: string;
}

export const NOSOTROS_RESILIENCE = {
  eyebrow: "Energía sin interrupciones",
  heading: "Bajo cualquier circunstancia, tu casa siempre estará provista de energía.",
  body: "Diseñamos cada sistema para responder con serenidad ante cortes de suministro, lluvias de invierno y la exigencia sísmica de Chile. Cuando el barrio se detiene, tu hogar mantiene la luz, la conectividad y la tranquilidad encendidas.",
  imageSrc: NOSOTROS_IMAGE_PATHS.respaldo,
  imageAlt:
    "Casa residencial urbana en Santiago completamente iluminada durante una noche lluviosa de corte eléctrico con la cordillera al fondo",
  fallbackLabel: "Respaldo energético continuo en Santiago",
  stats: [
    {
      id: "cobertura",
      value: "37 comunas",
      countTo: 37,
      decimals: 0,
      countPrefix: "",
      countSuffix: " comunas",
      label: "Cobertura en Santiago",
      note: "Proyectos urbanos y rurales",
    },
    {
      id: "sismico",
      value: "Grado 9.0+",
      countTo: 9.0,
      decimals: 1,
      countPrefix: "Grado ",
      countSuffix: "+",
      label: "Anclaje antisísmico",
      note: "Fijación estructural certificada",
    },
    {
      id: "experiencia",
      value: "5+ años",
      countTo: 5,
      decimals: 0,
      countPrefix: "",
      countSuffix: "+ años",
      label: "Experiencia en terreno",
      note: "Respaldo técnico de principio a fin",
    },
  ] as readonly NosotrosResilienceStat[],
} as const;
