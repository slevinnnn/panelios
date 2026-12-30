import { HERO_COPY, HERO_SLIDES } from "@/lib/hero-data";
import { SOLUTIONS_CATALOG } from "@/lib/solutions-data";

export interface HomeCta {
  label: string;
  href: string;
}

export interface HomeMetric {
  id: "experience" | "installations" | "communes";
  value: string;
  countTo: number;
  countPrefix?: string;
  label: string;
  detail: string;
}

export type HomePillarId =
  | "ahorro"
  | "resiliencia"
  | "respaldo"
  | "movilidad";

export type HomePillarIconId =
  | "ahorro"
  | "resiliencia"
  | "respaldo"
  | "movilidad";

export interface HomePillarItem {
  readonly id: HomePillarId;
  readonly iconId: HomePillarIconId;
  readonly title: string;
  readonly href:
    | "/soluciones/on-grid"
    | "/soluciones/hibrido"
    | "/soluciones/off-grid"
    | "/tecnologias"
    | "#resiliencia";
  readonly imageSrc: string;
  readonly description: string;
}

export interface HomePillarsContent {
  readonly heading: string;
  readonly items: readonly [
    HomePillarItem,
    HomePillarItem,
    HomePillarItem,
    HomePillarItem,
  ];
}

export interface HomePurposeContent {
  readonly label: string;
  readonly primaryStatement: string;
  readonly secondaryStatement: string;
}

export interface HomeCoverageContent {
  readonly heading: string;
  readonly subcopy: string;
  readonly cta: HomeCta;
}

export interface HomeSolutionRow {
  readonly id: "on-grid" | "off-grid" | "hibrido";
  readonly title: string;
  readonly description: string;
  readonly href:
    | "/soluciones/on-grid"
    | "/soluciones/off-grid"
    | "/soluciones/hibrido";
  readonly previewImageSrc: string;
}

export interface HomeSolutionsContent {
  readonly heading: string;
  readonly intro: string;
  readonly items: readonly [HomeSolutionRow, HomeSolutionRow, HomeSolutionRow];
}

export type HomeSeismicSpecId =
  | "anclaje-antisismico"
  | "cambio-en-milisegundos"
  | "autonomia-continua";

export interface HomeSeismicSpec {
  readonly id: HomeSeismicSpecId;
  readonly title: string;
  readonly description: string;
}

export interface HomeSeismicResilienceClosing {
  readonly phrase: string;
  readonly highlight: string;
  readonly cta: HomeCta;
  readonly note: string;
}

export interface HomeSeismicResilienceContent {
  readonly heading: string;
  readonly subtitle: string;
  readonly specs: readonly [
    HomeSeismicSpec,
    HomeSeismicSpec,
    HomeSeismicSpec,
  ];
  readonly closing: HomeSeismicResilienceClosing;
}

export interface HomeBenefitCard {
  id: "rendimiento" | "estetica" | "ahorro-clp";
  eyebrow: string;
  title: string;
  description: string;
}

export interface HomeBenefitsContent {
  eyebrow: string;
  heading: string;
  intro: string;
  items: readonly HomeBenefitCard[];
}

export interface HomeAestheticImage {
  readonly src: string;
  readonly alt: string;
}

export interface HomeAestheticContent {
  readonly splitHeadline: string;
  readonly splitImage: HomeAestheticImage;
  readonly leadLabel: string;
  readonly heading: string;
  readonly headingLines: readonly [string, string];
  readonly description: string;
  readonly cta: HomeCta;
  readonly primaryImage: HomeAestheticImage;
  readonly secondaryImage: HomeAestheticImage;
}

export type HomePostventaPillarId =
  | "soporte-dudas"
  | "monitoreo-uso"
  | "respaldo-continuo";

export interface HomePostventaPillar {
  readonly id: HomePostventaPillarId;
  readonly title: string;
  readonly description: string;
  readonly imageSrc:
    | "/assets/postventa/soporte-dudas.jpg"
    | "/assets/postventa/monitoreo-uso.jpg"
    | "/assets/postventa/respaldo-continuo.jpg";
  readonly imageAlt: string;
}

export interface HomePostventaContent {
  readonly heading: string;
  readonly intro: string;
  readonly cta: {
    readonly label: string;
    readonly href: string;
  };
  readonly items: readonly [
    HomePostventaPillar,
    HomePostventaPillar,
    HomePostventaPillar,
  ];
}

export const FORBIDDEN_HOME_TERMS = [
  "industrial",
  "empresas",
  "whatsapp",
  "testimonio",
  "reseña",
  "portafolio",
] as const;

export const HOME_PILLARS: HomePillarsContent = {
  heading: "Transforma la energía de tu hogar",
  items: [
    {
      id: "ahorro",
      iconId: "ahorro",
      title: "Genera y ahorra",
      href: "/soluciones/on-grid",
      imageSrc: "/assets/plates/pillar-1-ahorro.jpg",
      description:
        "Reduce tu cuenta eléctrica cada mes generando energía solar limpia desde tu techo.",
    },
    {
      id: "resiliencia",
      iconId: "resiliencia",
      title: "Anclaje antisísmico",
      href: "#resiliencia",
      imageSrc: "/assets/plates/pillar-2-resiliencia.jpg",
      description:
        "Estructura reforzada contra sismos y respaldo híbrido para un hogar siempre con luz.",
    },
    {
      id: "respaldo",
      iconId: "respaldo",
      title: "Almacenamiento y respaldo",
      href: "/soluciones/off-grid",
      imageSrc: "/assets/plates/pillar-3-respaldo.jpg",
      description:
        "Guarda energía solar de día y disfruta autonomía total con monitoreo continuo.",
    },
    {
      id: "movilidad",
      iconId: "movilidad",
      title: "Energía limpia",
      href: "/tecnologias",
      imageSrc: "/assets/plates/pillar-4-movilidad.jpg",
      description:
        "Alimenta tu hogar, climatización y auto eléctrico con tecnología solar eficiente.",
    },
  ],
};

export const HOME_PURPOSE: HomePurposeContent = {
  label: "Quiénes somos",
  primaryStatement:
    "Especialistas en energía solar residencial. Diseñamos e instalamos sistemas eficientes que respetan la estética de tu techo.",
  secondaryStatement:
    "Trabajamos con claridad desde el inicio: conoces una estimación transparente antes de coordinar la visita técnica a tu domicilio.",
};

export const HOME_METRICS: readonly HomeMetric[] = [
  {
    id: "experience",
    value: "+5",
    countTo: 5,
    countPrefix: "+",
    label: "años de experiencia",
    detail: "Trayectoria enfocada en instalaciones fotovoltaicas domiciliarias en Santiago.",
  },
  {
    id: "installations",
    value: "+100",
    countTo: 100,
    countPrefix: "+",
    label: "instalaciones",
    detail: "Viviendas urbanas y rurales que hoy generan electricidad limpia desde su cubierta.",
  },
  {
    id: "communes",
    value: "37",
    countTo: 37,
    label: "comunas de Santiago",
    detail: "Cobertura en terreno para evaluación técnica e instalación residencial.",
  },
];

export const HOME_COVERAGE: HomeCoverageContent = {
  heading: "Llegamos con energía solar a las 37 comunas de Santiago",
  subcopy:
    "Evaluamos en terreno e instalamos sistemas fotovoltaicos en casas urbanas y rurales de las 37 comunas de Santiago, con cotización transparente en pesos chilenos (CLP).",
  cta: {
    label: "Cotizar mi casa",
    href: "/cotizador",
  },
};

export const HOME_SOLUTIONS: HomeSolutionsContent = {
  heading: "3 caminos pensados para la realidad eléctrica de tu casa",
  intro:
    "Revisa nuestras 3 alternativas residenciales y elige la que mejor acompaña a tu hogar.",
  items: [
    {
      id: "on-grid",
      title: "On-Grid",
      description:
        "Tus paneles producen energía y abastecen tu hogar de día, inyectan los excedentes a la red eléctrica como crédito y compensan tu consumo nocturno o en días nublados.",
      href: "/soluciones/on-grid",
      previewImageSrc: SOLUTIONS_CATALOG["on-grid"].hero.slides[0].src,
    },
    {
      id: "hibrido",
      title: "Híbrido",
      description:
        "Combina conexión a la red y almacenamiento en baterías para mantener los consumos esenciales de tu hogar ante cortes de suministro.",
      href: "/soluciones/hibrido",
      previewImageSrc: SOLUTIONS_CATALOG.hibrido.hero.slides[0].src,
    },
    {
      id: "off-grid",
      title: "Off-Grid",
      description:
        "Autonomía energética con banco de baterías para parcelas y casas rurales donde la red eléctrica no llega o resulta inestable.",
      href: "/soluciones/off-grid",
      previewImageSrc: SOLUTIONS_CATALOG["off-grid"].hero.slides[0].src,
    },
  ],
};

export const HOME_SEISMIC_RESILIENCE: HomeSeismicResilienceContent = {
  heading: "Ingeniería antisísmica sobre tu techo.",
  subtitle:
    "Mira en acción nuestro sistema de anclaje Panelios preparado para sismos de gran intensidad y respaldo continuo.",
  specs: [
    {
      id: "anclaje-antisismico",
      title: "Anclaje antisísmico",
      description:
        "Estructura reforzada preparada para zonas de alta actividad sísmica.",
    },
    {
      id: "cambio-en-milisegundos",
      title: "Cambio en milisegundos",
      description:
        "Transición automática a batería ante cualquier corte de la red pública.",
    },
    {
      id: "autonomia-continua",
      title: "Autonomía continua",
      description:
        "La energía solar almacenada de día mantiene tu casa iluminada de noche.",
    },
  ],
  closing: {
    phrase: "Un oasis de luz cuando todo lo demás se apaga.",
    highlight: "oasis de luz",
    cta: {
      label: "Solicitar cotización",
      href: "/cotizador",
    },
    note: "Evaluación técnica de techo y respaldo solar sin costo.",
  },
};

export const HOME_AESTHETIC: HomeAestheticContent = {
  splitHeadline:
    "Una fachada que inspira. Energía limpia que cuida tu entorno.",
  splitImage: {
    src: "/assets/aesthetic/split-cover.jpg",
    alt: "Residencia contemporánea con paneles solares full-black integrados al techo, jardines de hortensias y la cordillera de los Andes bajo cielo despejado",
  },
  leadLabel: "Estética e ingeniería solar",
  heading: "Ingeniería solar que respeta tu techo.",
  headingLines: ["Ingeniería solar", "que respeta tu techo."],
  description:
    "Dimensionamos cada sistema según la orientación y pendiente real de tu vivienda en Santiago. Mediante montaje coplanar de perfil discreto y canalizaciones ordenadas, cuidamos la arquitectura de tu fachada mientras generas energía limpia con ahorro real en pesos chilenos (CLP).",
  cta: {
    label: "Conoce nuestra visión",
    href: "/nosotros",
  },
  primaryImage: {
    src: "/assets/aesthetic/roof-tiles.jpg",
    alt: "Paneles solares coplanares integrados con armonía sobre un techo de tejas chilenas",
  },
  secondaryImage: {
    src: "/assets/aesthetic/sunlight-hand.jpg",
    alt: "Luz solar atravesando vidrio texturizado sobre una mano como reflejo de energía limpia en el hogar",
  },
};

export const HOME_BENEFITS: HomeBenefitsContent = {
  eyebrow: "Tecnología y beneficios",
  heading: "Ingeniería solar que se nota en tu cuenta y pasa inadvertida en tu techo",
  intro: "",
  items: [
    {
      id: "rendimiento",
      eyebrow: "Desempeño doméstico",
      title: "Alto rendimiento solar residencial",
      description:
        "Dimensionamos módulos e inversores de eficiencia comprobada según la orientación, pendiente y consumo real de tu vivienda en la Región Metropolitana.",
    },
    {
      id: "estetica",
      eyebrow: "Arquitectura cuidada",
      title: "Integración estética invisible",
      description:
        "Respetamos el diseño original de tu techo mediante montaje coplanar de perfil discreto y canalizaciones ordenadas que preservan la fachada del hogar.",
    },
    {
      id: "ahorro-clp",
      eyebrow: "Claridad financiera",
      title: "Energía limpia y ahorro real en CLP",
      description:
        "Generas electricidad renovable desde tu propia cubierta, disminuyes tu dependencia de la red y proyectas tu inversión con estimaciones transparentes en pesos chilenos (CLP).",
    },
  ],
};

export const HOME_POSTVENTA: HomePostventaContent = {
  heading: "Tu inversión solar respaldada por nuestra postventa",
  intro: "",
  cta: {
    label: "Conocer nuestra postventa",
    href: "/postventa",
  },
  items: [
    {
      id: "soporte-dudas",
      title: "Soporte cercano ante cualquier duda",
      description:
        "Orientación directa después de la puesta en marcha para que uses tu sistema con total tranquilidad.",
      imageSrc: "/assets/postventa/soporte-dudas.jpg",
      imageAlt:
        "Propietarios conversando junto a especialista técnico de Panelios en su vivienda con energía solar",
    },
    {
      id: "monitoreo-uso",
      title: "Guía de monitoreo y uso diario",
      description:
        "Te ayudamos a interpretar tu generación solar, tus excedentes y el estado de respaldo de tu hogar.",
      imageSrc: "/assets/postventa/monitoreo-uso.jpg",
      imageAlt:
        "Familia revisando el monitoreo de generación solar residencial desde su hogar",
    },
    {
      id: "respaldo-continuo",
      title: "Respaldo continuo de nuestro equipo",
      description:
        "Seguimiento técnico residencial en las 37 comunas de Santiago para cuidar el rendimiento de tu inversión en el tiempo.",
      imageSrc: "/assets/postventa/respaldo-continuo.jpg",
      imageAlt:
        "Equipo técnico residencial de Panelios realizando seguimiento de paneles solares en Santiago",
    },
  ],
};

/**
 * Reúne en un solo arreglo los textos visibles de Inicio para validar en tests
 * la ausencia de términos prohibidos (industrial, empresas, WhatsApp, testimonios,
 * reseñas, portafolio o porcentajes de ahorro inventados).
 */
export function collectHomeCopyStrings(): string[] {
  return [
    HERO_COPY.headline,
    HERO_COPY.subtitle,
    HERO_COPY.cta.label,
    ...HERO_SLIDES.map((slide) => slide.alt),
    HOME_PILLARS.heading,
    ...HOME_PILLARS.items.flatMap((item) => [item.title, item.description]),
    HOME_PURPOSE.label,
    HOME_PURPOSE.primaryStatement,
    HOME_PURPOSE.secondaryStatement,
    ...HOME_METRICS.flatMap((metric) => [
      metric.value,
      metric.label,
      metric.detail,
    ]),
    HOME_COVERAGE.heading,
    HOME_COVERAGE.subcopy,
    HOME_COVERAGE.cta.label,
    HOME_SOLUTIONS.heading,
    HOME_SOLUTIONS.intro,
    ...HOME_SOLUTIONS.items.flatMap((item) => [item.title, item.description]),
    HOME_SEISMIC_RESILIENCE.heading,
    HOME_SEISMIC_RESILIENCE.subtitle,
    ...HOME_SEISMIC_RESILIENCE.specs.flatMap((spec) => [
      spec.title,
      spec.description,
    ]),
    HOME_SEISMIC_RESILIENCE.closing.phrase,
    HOME_SEISMIC_RESILIENCE.closing.cta.label,
    HOME_SEISMIC_RESILIENCE.closing.note,
    HOME_AESTHETIC.splitHeadline,
    HOME_AESTHETIC.splitImage.alt,
    HOME_AESTHETIC.leadLabel,
    HOME_AESTHETIC.heading,
    HOME_AESTHETIC.description,
    HOME_AESTHETIC.cta.label,
    HOME_AESTHETIC.primaryImage.alt,
    HOME_AESTHETIC.secondaryImage.alt,
    HOME_BENEFITS.eyebrow,
    HOME_BENEFITS.heading,
    HOME_BENEFITS.intro,
    ...HOME_BENEFITS.items.flatMap((item) => [
      item.eyebrow,
      item.title,
      item.description,
    ]),
    HOME_POSTVENTA.heading,
    HOME_POSTVENTA.intro,
    HOME_POSTVENTA.cta.label,
    ...HOME_POSTVENTA.items.flatMap((item) => [
      item.title,
      item.description,
      item.imageAlt,
    ]),
  ];
}

function normalizeForTermCheck(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/**
 * Detecta la presencia de términos prohibidos o símbolos de porcentaje (%)
 * dentro de un conjunto de textos editoriales de Inicio.
 */
export function findForbiddenHomeTerms(texts: readonly string[]): string[] {
  const joinedRaw = texts.join(" ");
  const joinedNormalized = normalizeForTermCheck(joinedRaw);
  const matches: string[] = [];

  for (const term of FORBIDDEN_HOME_TERMS) {
    const normalizedTerm = normalizeForTermCheck(term);
    if (joinedNormalized.includes(normalizedTerm)) {
      matches.push(term);
    }
  }

  if (joinedRaw.includes("%")) {
    matches.push("%");
  }

  return matches;
}
