import type { HeroCopyContent, HeroSlideItem } from "@/lib/hero-data";
import type { SolutionKey } from "@/lib/solutions-canvas-logic";

export type SolutionRouteHref =
  | "/soluciones/on-grid"
  | "/soluciones/off-grid"
  | "/soluciones/hibrido";

export interface SolutionMetadata {
  readonly title: string;
  readonly description: string;
}

export interface SolutionHeroSpec extends HeroCopyContent {
  readonly slides: readonly [HeroSlideItem, HeroSlideItem, HeroSlideItem];
}

export type EnergyFlowTint = "solar" | "electric" | "grid" | "battery";

export type EnergyFlowIconId =
  | "sun"
  | "cpu"
  | "dollar"
  | "zap"
  | "battery"
  | "shield";

export interface SolutionEnergyFlowCard {
  readonly id: string;
  readonly stepNumber: "01" | "02" | "03";
  readonly title: string;
  readonly badge: string;
  readonly tint: EnergyFlowTint;
  readonly iconId: EnergyFlowIconId;
}

export type SolutionStepId =
  | "cotizacion"
  | "visita"
  | "instalacion"
  | "puesta-en-marcha";

export type SolutionStepIconId = "laptop" | "clipboard" | "wrench" | "sparkles";

export interface SolutionInstallStep {
  readonly id: SolutionStepId;
  readonly stepNumber: "01" | "02" | "03" | "04";
  readonly iconId: SolutionStepIconId;
  readonly title: string;
  readonly description: string;
  readonly tag: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
}

export type SolutionIncludeIconId =
  | "panels"
  | "inverter"
  | "net-billing"
  | "battery"
  | "seismic"
  | "app";

export interface SolutionIncludeItem {
  readonly id: string;
  readonly iconId: SolutionIncludeIconId;
  readonly countTo: number;
  readonly countDecimals?: number;
  readonly countPrefix?: string;
  readonly countSuffix?: string;
  readonly formatThousands?: boolean;
  readonly figureDisplay: string;
  readonly figureUnit: string;
  readonly title: string;
  readonly detail: string;
  readonly specNote: string;
}

export interface SolutionSeismicCard {
  readonly id: string;
  readonly code: "01" | "02" | "03";
  readonly title: string;
  readonly description: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
}

export interface SolutionSeismicShowcase {
  readonly figure: string;
  readonly badge: string;
  readonly heading: string;
  readonly summary: string;
  readonly specs: readonly [string, string, string];
  readonly heroImageSrc: string;
  readonly heroImageAlt: string;
  readonly cards: readonly [
    SolutionSeismicCard,
    SolutionSeismicCard,
    SolutionSeismicCard,
  ];
}

export interface SolutionIncludesSpec {
  readonly heading: string;
  readonly intro: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly items: readonly [
    SolutionIncludeItem,
    SolutionIncludeItem,
    SolutionIncludeItem,
    SolutionIncludeItem,
    SolutionIncludeItem,
  ];
}

export interface SolutionFaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export type BrandStoryShapeVariant =
  | "pebble-a"
  | "pebble-b"
  | "pebble-c"
  | "pebble-d";

export interface SolutionBrandStoryCard {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly shapeVariant: BrandStoryShapeVariant;
}

export interface SolutionBrandStorySpec {
  readonly anchorId?: string;
  readonly headingAccent: string;
  readonly headingPrimary: string;
  /** Prefijo invisible opcional de la primera línea para alinear la segunda línea bajo una letra exacta. */
  readonly headingPrimaryAlignPrefix?: string;
  readonly sideNote: string;
  readonly eyebrow: string;
  readonly leadParagraph: string;
  readonly cards: readonly [
    SolutionBrandStoryCard,
    SolutionBrandStoryCard,
    SolutionBrandStoryCard,
    SolutionBrandStoryCard,
  ];
}

export interface SolutionDetailSpec {
  readonly id: SolutionKey;
  readonly href: SolutionRouteHref;
  readonly title: string;
  readonly shortTitle: string;
  readonly metadata: SolutionMetadata;
  readonly hero: SolutionHeroSpec;
  readonly summary: string;
  readonly shortSummary: string;
  readonly highlights: readonly [string, string, string];
  readonly energyFlow: readonly [
    SolutionEnergyFlowCard,
    SolutionEnergyFlowCard,
    SolutionEnergyFlowCard,
  ];
  readonly stageTitle: string;
  readonly stageAriaLabel: string;
  readonly brandStory?: SolutionBrandStorySpec;
  readonly installSteps: readonly [
    SolutionInstallStep,
    SolutionInstallStep,
    SolutionInstallStep,
    SolutionInstallStep,
  ];
  readonly includes: SolutionIncludesSpec;
  readonly seismicShowcase: SolutionSeismicShowcase;
  readonly carouselExtraSlides: readonly [HeroSlideItem, HeroSlideItem];
  readonly faqs: readonly [
    SolutionFaqItem,
    SolutionFaqItem,
    SolutionFaqItem,
    SolutionFaqItem,
    SolutionFaqItem,
  ];
}

export const SOLUTION_KEYS = [
  "on-grid",
  "off-grid",
  "hibrido",
] as const satisfies readonly [SolutionKey, SolutionKey, SolutionKey];

export const SHARED_SEISMIC_SHOWCASE: SolutionSeismicShowcase = {
  figure: "9+",
  badge: "",
  heading: "Sistema de anclaje antisísmico para sismos de grado 9+",
  summary:
    "Cada instalación Panelios se fija directo a la estructura portante de tu techo —no sobre la plancha superficial— con aluminio anodizado, acero inoxidable y sellado hermético multipunto.",
  specs: [
    "Resistencia sísmica grado 9+",
    "Aluminio anodizado y acero inoxidable",
    "Sellado hermético sin filtraciones",
  ],
  heroImageSrc: "/assets/seismic/seismic-roof-overview.jpg",
  heroImageAlt:
    "Paneles solares coplanares montados con rieles antisísmicos de aluminio sobre techo de teja chilena con la Cordillera de los Andes detrás",
  cards: [
    {
      id: "seismic-teja",
      code: "01",
      title: "Anclaje en teja chilena",
      description:
        "Gancho de acero inoxidable fijado a la cercha bajo la teja con membrana EPDM impermeable.",
      imageSrc: "/assets/seismic/seismic-teja-detail.jpg",
      imageAlt:
        "Detalle cercano de gancho antisísmico de acero inoxidable con sello EPDM y riel de aluminio anodizado bajo teja chilena",
    },
    {
      id: "seismic-zinc",
      code: "02",
      title: "Fijación en techo de zinc",
      description:
        "Prensas estructurales de acero inoxidable de alta carga que sujetan sin perforar la cubierta.",
      imageSrc: "/assets/seismic/seismic-zinc-structure.jpg",
      imageAlt:
        "Prensas estructurales de acero inoxidable y riel de aluminio anodizado fijados a techo metálico oscuro frente a la Cordillera nevada",
    },
    {
      id: "seismic-coplanar",
      code: "03",
      title: "Perfil coplanar antisísmico",
      description:
        "Rieles reforzados y prensas certificadas que distribuyen cargas de sismo grado 9+ y viento fuerte.",
      imageSrc: "/assets/seismic/seismic-roof-overview.jpg",
      imageAlt:
        "Vista aérea de montaje solar coplanar con rieles antisísmicos sobre teja chilena en vivienda residencial de Santiago",
    },
  ],
};

function createInstallSteps(
  step3Description: string,
  step4Description: string,
): readonly [
  SolutionInstallStep,
  SolutionInstallStep,
  SolutionInstallStep,
  SolutionInstallStep,
] {
  return [
    {
      id: "cotizacion",
      stepNumber: "01",
      iconId: "laptop",
      title: "Cotización online",
      description:
        "Configuras tu casa en 2 minutos, marcas tu techo en vista satelital y obtienes paneles, ahorro y retorno estimado.",
      tag: "2 minutos en línea",
      imageSrc: "/assets/solution-steps/step-1-cotizacion.jpg",
      imageAlt:
        "Computador portátil sobre escritorio de madera mostrando la configuración isométrica de paneles solares en una vivienda",
    },
    {
      id: "visita",
      stepNumber: "02",
      iconId: "clipboard",
      title: "Visita técnica",
      description:
        "Un ingeniero revisa cerchas, sombras y define la fijación antisísmica exacta para tu tipo de techo.",
      tag: "Evaluación en terreno",
      imageSrc: "/assets/solution-steps/step-2-visita.jpg",
      imageAlt:
        "Ingeniero solar con casco, arnés y tablet evaluando un techo de teja chilena frente a la Cordillera de los Andes",
    },
    {
      id: "instalacion",
      stepNumber: "03",
      iconId: "wrench",
      title: "Instalación en 2–4 días",
      description: step3Description,
      tag: "Montaje llave en mano",
      imageSrc: "/assets/solution-steps/step-3-instalacion.jpg",
      imageAlt:
        "Detalle limpio de rieles de aluminio anodizado, escuadras de acero inoxidable y paneles solares instalados sobre techo metálico",
    },
    {
      id: "puesta-en-marcha",
      stepNumber: "04",
      iconId: "sparkles",
      title: "Puesta en marcha y ahorro",
      description: step4Description,
      tag: "Monitoreo desde el día uno",
      imageSrc: "/assets/solution-steps/step-4-puesta-en-marcha.jpg",
      imageAlt:
        "Inversor solar mural negro y batería blanca encendida con indicador verde instalados de forma limpia sobre muro exterior",
    },
  ];
}

export const SOLUTIONS_CATALOG: Readonly<
  Record<SolutionKey, SolutionDetailSpec>
> = {
  "on-grid": {
    id: "on-grid",
    href: "/soluciones/on-grid",
    title: "Sistema On-Grid (Conectado a la Red)",
    shortTitle: "Sistema On-Grid",
    metadata: {
      title: "Sistema On-Grid | Panelios — Energía Solar Residencial",
      description:
        "Reduce tu cuenta de luz mes a mes con un sistema solar On-Grid conectado a la red y medición neta Net Billing en Chile. Cotiza en línea en CLP con Panelios.",
    },
    hero: {
      titlePrefix: "Reduce tu cuenta con energía ",
      titleAccent: "solar",
      titleSuffix: " conectada a la red.",
      headline: "Reduce tu cuenta con energía solar conectada a la red.",
      subtitle:
        "Tus paneles abastecen tu hogar de día, inyectan excedentes a la red eléctrica como crédito y compensan tu consumo nocturno.",
      cta: {
        label: "Cotizar",
        href: "/cotizador",
      },
      slides: [
        {
          id: "on-grid-1",
          src: "/assets/solutions/on-grid-1.jpg",
          alt: "Casa suburbana de un piso con paneles solares en el techo e inversor solar mural bajo la terraza al atardecer frente a la Cordillera de los Andes",
          label: "Foto 1",
        },
        {
          id: "on-grid-2",
          src: "/assets/solutions/on-grid-2.jpg",
          alt: "Casa residencial de dos pisos con techo de tejas de arcilla, paneles solares en la cubierta e inversor solar mural en el muro lateral en un día soleado",
          label: "Foto 2",
        },
        {
          id: "on-grid-3",
          src: "/assets/solutions/on-grid-3.jpg",
          alt: "Casa suburbana chilena de un piso con techo de tejas, paneles solares en la cubierta e inversor solar mural bajo el alero frente a la Cordillera nevada",
          label: "Foto 3",
        },
      ],
    },
    summary:
      "Tus paneles solares convierten la luz del sol en electricidad para abastecer tu casa durante el día. El excedente no utilizado se inyecta a la red eléctrica bajo Net Billing como crédito y de noche consumes desde la red descontando ese saldo acumulado.",
    shortSummary:
      "Conectado a la red bajo Net Billing para reducir tu cuenta mensual sin banco de baterías.",
    highlights: [
      "Consumo directo de la energía generada por tus paneles durante el día.",
      "El excedente de energía que no consumes se vende a la red eléctrica, acumulándose como saldo a favor en tu cuenta.",
      "De noche o en días nublados tu hogar se abastece de la red, consumiendo los excedentes acumulados.",
    ],
    energyFlow: [
      {
        id: "on-grid-flow-1",
        stepNumber: "01",
        title: "Generación diurna",
        badge: "Energía solar directa",
        tint: "solar",
        iconId: "sun",
      },
      {
        id: "on-grid-flow-2",
        stepNumber: "02",
        title: "Venta de excedentes",
        badge: "Saldo a favor en CLP",
        tint: "electric",
        iconId: "dollar",
      },
      {
        id: "on-grid-flow-3",
        stepNumber: "03",
        title: "Consumo de excedentes",
        badge: "Consumo desde la red",
        tint: "grid",
        iconId: "zap",
      },
    ],
    stageTitle: "Sistema On-Grid (Conectado a la Red)",
    stageAriaLabel:
      "Maqueta isométrica 2.5D animada de Sistema On-Grid (Conectado a la Red)",
    installSteps: createInstallSteps(
      "Montaje limpio de rieles antisísmicos, paneles solares e inversor conectado a red con pruebas eléctricas en vivo.",
      "Activamos tu monitoreo móvil y la conexión Net Billing con tu distribuidora para empezar a ahorrar desde el día uno.",
    ),
    includes: {
      heading: "Qué incluye tu instalación On-Grid",
      intro:
        "Equipamiento fotovoltaico Tier-1, ingeniería antisísmica Panelios y control móvil en tiempo real.",
      imageSrc: "/assets/bento/bento-on-grid.jpg",
      imageAlt:
        "Esquina arquitectónica moderna de vivienda chilena con alero de madera y paneles solares All Black coplanares bajo cielo celeste",
      items: [
        {
          id: "og-panels",
          iconId: "panels",
          countTo: 585,
          countSuffix: "W+",
          figureDisplay: "585W+",
          figureUnit: "Tier-1 monocristalino",
          title: "Paneles monocristalinos",
          detail:
            "Montaje coplanar de perfil bajo para teja chilena, zinc o teja asfáltica.",
          specNote: "Garantía 25 años",
        },
        {
          id: "og-inverter",
          iconId: "inverter",
          countTo: 25,
          countSuffix: " años",
          figureDisplay: "25 años",
          figureUnit: "Vida útil proyectada",
          title: "Vida útil paneles",
          detail:
            "Respaldo de producción solar certificada para tu vivienda durante más de dos décadas.",
          specNote: "Desempeño certificado",
        },
        {
          id: "og-app",
          iconId: "app",
          countTo: 24,
          countSuffix: "/7",
          figureDisplay: "24/7",
          figureUnit: "App móvil Wi-Fi",
          title: "App móvil en vivo",
          detail:
            "Revisa tu generación solar, inyección de excedentes y ahorro diario en vivo.",
          specNote: "iOS y Android",
        },
        {
          id: "og-net-billing",
          iconId: "net-billing",
          countTo: 98.4,
          countDecimals: 1,
          countSuffix: " %",
          figureDisplay: "98,4 %",
          figureUnit: "Conversión solar",
          title: "Eficiencia del inversor",
          detail:
            "Conversión solar de alta eficiencia sincronizada con la red eléctrica de tu hogar.",
          specNote: "Operación silenciosa",
        },
        {
          id: "og-seismic",
          iconId: "seismic",
          countTo: 9,
          countSuffix: "+",
          figureDisplay: "9+",
          figureUnit: "Grado sísmico",
          title: "Anclaje antisísmico",
          detail:
            "Rieles de aluminio anodizado y acero inoxidable fijados a la estructura del techo.",
          specNote: "Sellado hermético",
        },
      ],
    },
    seismicShowcase: SHARED_SEISMIC_SHOWCASE,
    carouselExtraSlides: [
      {
        id: "on-grid-4",
        src: "/assets/carousel/on-grid-4.jpg",
        alt: "Casa suburbana en Santiago con paneles solares en techo de teja chilena e inversor On-Grid mural frente a la Cordillera",
        label: "Foto 4",
      },
      {
        id: "on-grid-5",
        src: "/assets/carousel/on-grid-5.jpg",
        alt: "Casa moderna chilena de un piso con techo metálico, paneles solares All Black e inversor On-Grid bajo pérgola de madera",
        label: "Foto 5",
      },
    ],
    faqs: [
      {
        id: "og-faq-1",
        question: "¿Cómo se descuentan mis excedentes bajo Net Billing?",
        answer:
          "El medidor bidireccional registra lo que inyectas de día y lo descuenta en CLP directamente en tu boleta mensual, acumulando saldo para meses siguientes.",
      },
      {
        id: "og-faq-2",
        question: "¿Resisten los paneles un terremoto fuerte sin filtrar agua?",
        answer:
          "Sí. Instalamos anclaje antisísmico para sismos de grado 9+ fijado a la estructura del techo con acero inoxidable y sellado hermético para lluvia.",
      },
      {
        id: "og-faq-3",
        question: "¿Cuánto demora el montaje y la conexión con la distribuidora?",
        answer:
          "La instalación en techo toma 2 a 4 días; luego gestionamos los trámites normativos y el cambio de medidor con tu distribuidora.",
      },
      {
        id: "og-faq-4",
        question: "¿Qué mantención anual requiere un sistema On-Grid?",
        answer:
          "Mínima: basta una limpieza suave con agua limpia en temporada seca y revisar la curva de producción desde tu app móvil.",
      },
      {
        id: "og-faq-5",
        question: "¿Puedo sumar más paneles en el futuro?",
        answer:
          "Sí. Proyectamos el tablero y la distribución en techo para escalar fácilmente si incorporas climatización o cargador vehicular.",
      },
    ],
  },
  "off-grid": {
    id: "off-grid",
    href: "/soluciones/off-grid",
    title: "Sistema Off-Grid (Autonomía Total)",
    shortTitle: "Sistema Off-Grid",
    metadata: {
      title: "Sistema Off-Grid | Panelios — Autonomía Eléctrica Total",
      description:
        "Independencia energética total para tu casa con paneles solares, inversor y banco de baterías sin depender de la red eléctrica. Cotiza en línea con Panelios.",
    },
    hero: {
      titlePrefix: "Independencia eléctrica ",
      titleAccent: "total",
      titleSuffix: " en cualquier lugar.",
      headline: "Independencia eléctrica total en cualquier lugar.",
      subtitle:
        "Genera tu propia electricidad de día, almacena el excedente en tu banco de baterías y disfruta energía continua día y noche sin conexión a la red.",
      cta: {
        label: "Cotizar",
        href: "/cotizador",
      },
      slides: [
        {
          id: "off-grid-1",
          src: "/assets/solutions/off-grid-1.jpg",
          alt: "Casa residencial de un piso con techo de tejas, paneles solares en la cubierta, inversor solar mural y banco de baterías bajo el porche con montañas nevadas de fondo",
          label: "Foto 1",
        },
        {
          id: "off-grid-2",
          src: "/assets/solutions/off-grid-2.jpg",
          alt: "Casa de madera de un piso en parcela del sur de Chile con paneles solares en el techo metálico, inversor solar mural y banco de baterías al atardecer",
          label: "Foto 2",
        },
        {
          id: "off-grid-3",
          src: "/assets/solutions/off-grid-3.jpg",
          alt: "Casa rural de un piso en parcela abierta del sur de Chile con paneles solares en techo metálico, inversor solar mural y banco de baterías bajo el corredor",
          label: "Foto 3",
        },
      ],
    },
    summary:
      "Tus paneles generan electricidad durante el día para alimentar directamente tu vivienda y cargar el banco de baterías. Al caer la noche, tu hogar funciona de forma autónoma con la energía almacenada sin depender de la red pública.",
    shortSummary:
      "Autonomía eléctrica total con banco de baterías para parcelas y casas sin red confiable.",
    highlights: [
      "Los paneles solares producen energía para el consumo directo del hogar durante el día.",
      "El excedente de energía se carga al banco de baterías.",
      "De noche y en días nublados, el hogar se alimenta de la energía almacenada en las baterías.",
    ],
    energyFlow: [
      {
        id: "off-grid-flow-1",
        stepNumber: "01",
        title: "Genera",
        badge: "Energía solar directa",
        tint: "solar",
        iconId: "sun",
      },
      {
        id: "off-grid-flow-2",
        stepNumber: "02",
        title: "Carga inteligente",
        badge: "Banco LiFePO4",
        tint: "electric",
        iconId: "battery",
      },
      {
        id: "off-grid-flow-3",
        stepNumber: "03",
        title: "Consumo",
        badge: "Autonomía 24/7",
        tint: "battery",
        iconId: "zap",
      },
    ],
    stageTitle: "Sistema Off-Grid (Autonomía Total)",
    stageAriaLabel:
      "Maqueta isométrica 2.5D animada de Sistema Off-Grid (Autonomía Total)",
    installSteps: createInstallSteps(
      "Montaje limpio de rieles, paneles, inversor-cargador Off-Grid y baterías de muro con prueba de autonomía en vivo.",
      "Activamos tu monitoreo móvil y dejamos operativa tu independencia eléctrica día y noche desde el primer día.",
    ),
    includes: {
      heading: "Qué incluye tu instalación Off-Grid",
      intro:
        "Equipamiento fotovoltaico Tier-1, ingeniería antisísmica Panelios y control móvil en tiempo real.",
      imageSrc: "/assets/bento/bento-battery.jpg",
      imageAlt:
        "Muro arquitectónico claro soleado con inversor solar negro, batería mural blanca con indicador Aqua Volt y paneles solares en el techo",
      items: [
        {
          id: "off-panels",
          iconId: "panels",
          countTo: 585,
          countSuffix: "W+",
          figureDisplay: "585W+",
          figureUnit: "Tier-1 monocristalino",
          title: "Paneles monocristalinos",
          detail:
            "Alto rendimiento en mañanas frías y zonas rurales con nubosidad.",
          specNote: "Garantía 25 años",
        },
        {
          id: "off-inverter",
          iconId: "inverter",
          countTo: 220,
          countSuffix: "V",
          figureDisplay: "220V",
          figureUnit: "Onda pura estable",
          title: "Inversor Off-Grid",
          detail:
            "Apto para bombas de pozo, refrigeración, portones y electrónica sensible.",
          specNote: "Red propia en casa",
        },
        {
          id: "off-app",
          iconId: "app",
          countTo: 24,
          countSuffix: "/7",
          figureDisplay: "24/7",
          figureUnit: "App móvil",
          title: "App móvil en vivo",
          detail:
            "Consulta tu generación solar, consumo instantáneo y reserva disponible en vivo.",
          specNote: "iOS y Android",
        },
        {
          id: "off-battery",
          iconId: "battery",
          countTo: 6000,
          countSuffix: " ciclos",
          formatThousands: true,
          figureDisplay: "6.000 ciclos",
          figureUnit: "Ciclos LiFePO4",
          title: "Baterías LiFePO4",
          detail:
            "Almacenamiento mural seguro, silencioso y libre de mantención.",
          specNote: "Autonomía día y noche",
        },
        {
          id: "off-seismic",
          iconId: "seismic",
          countTo: 9,
          countSuffix: "+",
          figureDisplay: "9+",
          figureUnit: "Grado sísmico",
          title: "Anclaje antisísmico",
          detail:
            "Rieles de aluminio anodizado y acero inoxidable preparados para sismos y vientos.",
          specNote: "Fijación estructural",
        },
      ],
    },
    seismicShowcase: SHARED_SEISMIC_SHOWCASE,
    carouselExtraSlides: [
      {
        id: "off-grid-4",
        src: "/assets/carousel/off-grid-4.jpg",
        alt: "Casa de madera en parcela verde del sur de Chile con paneles solares, inversor y batería de litio bajo corredor cubierto",
        label: "Foto 4",
      },
      {
        id: "off-grid-5",
        src: "/assets/carousel/off-grid-5.jpg",
        alt: "Vivienda rural precordillerana con paneles solares en techo metálico, inversor y banco de baterías frente a la Cordillera",
        label: "Foto 5",
      },
    ],
    faqs: [
      {
        id: "off-faq-1",
        question: "¿Qué pasa si hay varios días nublados en invierno?",
        answer:
          "Dimensionamos la reserva LiFePO4 para tu zona y los paneles siguen cargando con radiación difusa monitoreable desde la app.",
      },
      {
        id: "off-faq-2",
        question: "¿Cómo resiste la estructura sismos fuertes o viento en parcela?",
        answer:
          "Integramos anclaje antisísmico diseñado para sismos de grado 9+ y rachas intensas, fijando rieles y equipos con herrajes estructurales.",
      },
      {
        id: "off-faq-3",
        question: "¿Soporta bomba de agua, refrigerador y portón eléctrico?",
        answer:
          "Sí. Seleccionamos el inversor considerando los picos de arranque de bombas de pozo y electrodomésticos esenciales.",
      },
      {
        id: "off-faq-4",
        question: "¿Cuánto dura un banco de baterías LiFePO4 (LFP)?",
        answer:
          "Más de una década de uso diario con miles de ciclos profundos, sin líquidos ni mantención compleja.",
      },
      {
        id: "off-faq-5",
        question: "¿Puedo ampliar baterías si crece el consumo de la casa?",
        answer:
          "Sí. Los módulos LFP permiten sumar bloques adicionales en paralelo sin cambiar el inversor principal.",
      },
    ],
  },
  hibrido: {
    id: "hibrido",
    href: "/soluciones/hibrido",
    title: "Sistema Híbrido (Red + Batería)",
    shortTitle: "Sistema Híbrido",
    metadata: {
      title: "Sistema Híbrido | Panelios — Ahorro Diario y Respaldo Inteligente",
      description:
        "Combina ahorro solar conectado a la red con batería inteligente de respaldo automático ante cortes y sismos. Cotiza tu sistema híbrido en Panelios.",
    },
    hero: {
      titlePrefix: "Ahorro diario y respaldo ",
      titleAccent: "inmediato",
      titleSuffix: " ante cortes.",
      headline: "Ahorro diario y respaldo inmediato ante cortes.",
      subtitle:
        "Alimenta tu casa y carga tu batería inteligente de día, vende excedentes a la red y mantén tu hogar encendido automáticamente si se corta la luz con el respaldo de tu batería.",
      cta: {
        label: "Cotizar",
        href: "/cotizador",
      },
      slides: [
        {
          id: "hibrido-1",
          src: "/assets/solutions/hibrido-1.jpg",
          alt: "Casa urbana chilena de dos pisos con techo de tejas, paneles solares en la cubierta, inversor híbrido y doble batería inteligente en el estacionamiento con la Cordillera de los Andes al atardecer",
          label: "Foto 1",
        },
        {
          id: "hibrido-2",
          src: "/assets/solutions/hibrido-2.jpg",
          alt: "Casa residencial moderna de madera y hormigón iluminada al anochecer con paneles solares en la cubierta, inversor híbrido y doble batería inteligente en pared lateral frente a la Cordillera",
          label: "Foto 2",
        },
        {
          id: "hibrido-3",
          src: "/assets/solutions/hibrido-3.jpg",
          alt: "Casa suburbana de un piso con paneles solares en la cubierta, inversor híbrido y doble batería inteligente en pared lateral oblicua con la Cordillera de los Andes nevada de fondo",
          label: "Foto 3",
        },
      ],
    },
    summary:
      "Tus paneles abastecen tu vivienda y priorizan la carga completa de tu batería inteligente antes de vender excedentes a la red eléctrica. De noche operas conectado a la red y, si ocurre un corte de luz, tu casa pasa automáticamente a la batería.",
    shortSummary:
      "Ahorro solar conectado a la red más batería inteligente con respaldo automático ante cortes.",
    highlights: [
      "Durante el día los paneles solares producen energía para el consumo directo del hogar.",
      "El excedente de energía producida prioriza la carga de las baterías. Con las baterías llenas, los excedentes se venden a la red acumulando crédito.",
      "De noche y en invierno, tu hogar se abastece de la red consumiendo los créditos acumulados. Ante cortes de luz se cambia automáticamente a la batería.",
    ],
    energyFlow: [
      {
        id: "hibrido-flow-1",
        stepNumber: "01",
        title: "Generación diurna",
        badge: "Consumo directo",
        tint: "solar",
        iconId: "sun",
      },
      {
        id: "hibrido-flow-2",
        stepNumber: "02",
        title: "Carga y venta",
        badge: "Batería + Net Billing",
        tint: "electric",
        iconId: "cpu",
      },
      {
        id: "hibrido-flow-3",
        stepNumber: "03",
        title: "Consumo y respaldo",
        badge: "Cambio en milisegundos",
        tint: "battery",
        iconId: "shield",
      },
    ],
    stageTitle: "Sistema Híbrido (Red + Batería)",
    stageAriaLabel:
      "Maqueta isométrica 2.5D animada de Sistema Híbrido (Red + Batería)",
    brandStory: {
      anchorId: "oasis-de-luz",
      headingAccent: "Un oasis",
      headingPrimary: "de luz",
      headingPrimaryAlignPrefix: "Un oa",
      sideNote:
        "Energía propia, respaldo silencioso y tranquilidad real para tu hogar todo el año.",
      eyebrow: "Sistema Híbrido",
      leadParagraph:
        "El sistema híbrido Panelios convierte tu hogar en un refugio energético: genera energía limpia cada día, la guarda para la noche y el invierno, y se mantiene firme incluso cuando la red y el clima fallan.",
      cards: [
        {
          id: "hibrido-oasis-energia",
          title: "Energía que nace cada día",
          description:
            "Aprovecha cada hora de sol para alimentar tu hogar desde la mañana y reducir tu cuenta mes a mes.",
          imageSrc: "/assets/brand-story/hibrido/energia.webp",
          imageAlt:
            "Flores silvestres a contraluz bañadas por los primeros rayos cálidos del sol de la mañana",
          shapeVariant: "pebble-a",
        },
        {
          id: "hibrido-oasis-invierno",
          title: "Calma en invierno y de noche",
          description:
            "Cuando cae el sol o llegan los días nublados, tu hogar sigue abastecido con la energía que guardaste.",
          imageSrc: "/assets/brand-story/hibrido/invierno-noche.webp",
          imageAlt:
            "Gotas de lluvia de invierno sobre follaje nocturno con un resplandor cálido y sereno entre la bruma del bosque",
          shapeVariant: "pebble-b",
        },
        {
          id: "hibrido-oasis-resistencia",
          title: "Firme ante sismos y viento",
          description:
            "Anclaje estructural diseñado para Chile, preparado para resistir sismos grado 9+ y temporales fuertes.",
          imageSrc: "/assets/brand-story/hibrido/resistencia.webp",
          imageAlt:
            "Formación rocosa cordillerana y pastos de altura firmes entre neblina y viento austral",
          shapeVariant: "pebble-c",
        },
        {
          id: "hibrido-oasis-independencia",
          title: "Independencia total con batería",
          description:
            "Ante cualquier corte de luz, tu batería entra en milisegundos para que tu casa siga encendida.",
          imageSrc: "/assets/brand-story/hibrido/independencia.webp",
          imageAlt:
            "Laguna cordillerana en calma reflejando una luz dorada serena rodeada de naturaleza al atardecer",
          shapeVariant: "pebble-d",
        },
      ],
    },
    installSteps: createInstallSteps(
      "Montaje limpio de rieles, paneles, inversor híbrido y baterías de muro con prueba de corte en vivo.",
      "Activamos tu monitoreo móvil y la conexión Net Billing con tu distribuidora para empezar a ahorrar desde el día uno.",
    ),
    includes: {
      heading: "Qué incluye tu instalación Híbrida",
      intro:
        "Equipamiento fotovoltaico Tier-1, ingeniería antisísmica Panelios y control móvil en tiempo real.",
      imageSrc: "/assets/bento/bento-battery.jpg",
      imageAlt:
        "Muro arquitectónico claro soleado con inversor solar negro, batería mural blanca con indicador Aqua Volt y paneles solares en el techo",
      items: [
        {
          id: "hib-panels",
          iconId: "panels",
          countTo: 585,
          countSuffix: "W+",
          figureDisplay: "585W+",
          figureUnit: "Tier-1 monocristalino",
          title: "Paneles monocristalinos",
          detail:
            "Montaje coplanar de perfil bajo que cuida la estética original de tu techo.",
          specNote: "Garantía 25 años",
        },
        {
          id: "hib-inverter",
          iconId: "inverter",
          countTo: 0.01,
          countDecimals: 2,
          countSuffix: " s",
          figureDisplay: "0,01 s",
          figureUnit: "Cambio automático",
          title: "Respaldo ante cortes",
          detail:
            "El inversor híbrido transfiere tu hogar a batería en 0,01 segundos sin apagar equipos sensibles.",
          specNote: "Continuidad eléctrica",
        },
        {
          id: "hib-app",
          iconId: "app",
          countTo: 24,
          countSuffix: "/7",
          figureDisplay: "24/7",
          figureUnit: "App móvil Wi-Fi",
          title: "App móvil en vivo",
          detail:
            "Controla generación, reserva de emergencia y consumo de tu casa en tiempo real.",
          specNote: "iOS y Android",
        },
        {
          id: "hib-battery",
          iconId: "battery",
          countTo: 6000,
          countSuffix: " ciclos",
          formatThousands: true,
          figureDisplay: "6.000 ciclos",
          figureUnit: "Ciclos LFP + Net Billing",
          title: "Batería inteligente",
          detail:
            "Reserva nocturna silenciosa combinada con crédito de excedentes en CLP.",
          specNote: "Ahorro y respaldo",
        },
        {
          id: "hib-seismic",
          iconId: "seismic",
          countTo: 9,
          countSuffix: "+",
          figureDisplay: "9+",
          figureUnit: "Grado sísmico",
          title: "Anclaje antisísmico",
          detail:
            "Rieles de aluminio anodizado y acero inoxidable diseñados para sismos grado 9+.",
          specNote: "Sellado hermético",
        },
      ],
    },
    seismicShowcase: SHARED_SEISMIC_SHOWCASE,
    carouselExtraSlides: [
      {
        id: "hibrido-4",
        src: "/assets/carousel/hibrido-4.jpg",
        alt: "Casa residencial contemporánea en Santiago al atardecer con paneles solares, inversor híbrido y doble batería inteligente en estacionamiento cubierto",
        label: "Foto 4",
      },
      {
        id: "hibrido-5",
        src: "/assets/carousel/hibrido-5.jpg",
        alt: "Casa moderna de un piso en hora azul con luz interior cálida, paneles solares en techo, inversor híbrido y batería mural iluminada",
        label: "Foto 5",
      },
    ],
    faqs: [
      {
        id: "hib-faq-1",
        question: "¿Se nota el corte cuando la casa pasa a batería?",
        answer:
          "La transferencia ocurre en milisegundos: luces, refrigerador, internet y computadores siguen encendidos sin interrupción visible.",
      },
      {
        id: "hib-faq-2",
        question: "¿Cómo protegen los paneles y baterías durante un terremoto?",
        answer:
          "Montamos rieles con anclaje antisísmico diseñado para sismos de grado 9+ directo a la estructura del techo y fijación mural reforzada para baterías.",
      },
      {
        id: "hib-faq-3",
        question: "¿También inyecta excedentes bajo Net Billing?",
        answer:
          "Sí. Una vez llena la batería inteligente, el excedente solar se inyecta a la red para descontar tu cuenta en CLP.",
      },
      {
        id: "hib-faq-4",
        question: "¿Qué equipos siguen funcionando durante un apagón?",
        answer:
          "Definimos contigo el tablero de cargas críticas: refrigerador, iluminación, router, teletrabajo, portón eléctrico y climatización prioritaria.",
      },
      {
        id: "hib-faq-5",
        question: "¿Puedo partir con una batería y agregar otra después?",
        answer:
          "Sí. Los módulos LiFePO4 son apilables en la misma pared para expandir tu autonomía cuando lo necesites.",
      },
    ],
  },
};

export function getSolutionByKey(key: SolutionKey): SolutionDetailSpec {
  return SOLUTIONS_CATALOG[key];
}

export function getOtherSolutions(
  key: SolutionKey,
): readonly [SolutionDetailSpec, SolutionDetailSpec] {
  const others = SOLUTION_KEYS.filter((candidate) => candidate !== key).map(
    (candidate) => SOLUTIONS_CATALOG[candidate],
  );
  return [others[0], others[1]] as const;
}

export function collectSolutionCopyStrings(key?: SolutionKey): string[] {
  const keysToInspect: readonly SolutionKey[] = key ? [key] : SOLUTION_KEYS;
  const texts: string[] = [];

  for (const currentKey of keysToInspect) {
    const spec = SOLUTIONS_CATALOG[currentKey];
    texts.push(
      spec.title,
      spec.shortTitle,
      spec.metadata.title,
      spec.metadata.description,
      spec.hero.titlePrefix,
      spec.hero.titleAccent,
      spec.hero.titleSuffix,
      spec.hero.headline,
      spec.hero.subtitle,
      spec.hero.cta.label,
      ...spec.hero.slides.flatMap((slide) => [slide.alt, slide.label]),
      spec.summary,
      spec.shortSummary,
      ...spec.highlights,
      ...spec.energyFlow.flatMap((flowCard) => [
        flowCard.stepNumber,
        flowCard.title,
        flowCard.badge,
      ]),
      spec.stageTitle,
      spec.stageAriaLabel,
      ...(spec.brandStory
        ? [
            spec.brandStory.headingAccent,
            spec.brandStory.headingPrimary,
            spec.brandStory.sideNote,
            spec.brandStory.eyebrow,
            spec.brandStory.leadParagraph,
            ...spec.brandStory.cards.flatMap((card) => [
              card.title,
              card.description,
              card.imageAlt,
            ]),
          ]
        : []),
      ...spec.installSteps.flatMap((step) => [
        step.stepNumber,
        step.title,
        step.description,
        step.tag,
        step.imageAlt,
      ]),
      spec.includes.heading,
      spec.includes.intro,
      spec.includes.imageAlt,
      ...spec.includes.items.flatMap((item) => [
        item.figureDisplay,
        item.figureUnit,
        item.title,
        item.detail,
        item.specNote,
      ]),
      spec.seismicShowcase.figure,
      spec.seismicShowcase.badge,
      spec.seismicShowcase.heading,
      spec.seismicShowcase.summary,
      spec.seismicShowcase.heroImageAlt,
      ...spec.seismicShowcase.specs,
      ...spec.seismicShowcase.cards.flatMap((card) => [
        card.code,
        card.title,
        card.description,
        card.imageAlt,
      ]),
      ...spec.carouselExtraSlides.flatMap((slide) => [slide.alt, slide.label]),
      ...spec.faqs.flatMap((faq) => [faq.question, faq.answer]),
    );
  }

  return texts;
}
