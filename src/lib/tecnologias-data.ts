/**
 * Catálogo inmutable y copy técnico de la página /tecnologias (Spec 013).
 *
 * Restricciones de contrato:
 * - Exclusivamente los 4 equipos oficiales de Panelios (batería exclusiva Huawei LUNA2000-5-E0).
 * - 5 rutas locales bajo /assets/tecnologias/*.jpg (0 URLs externas).
 * - Sin porcentajes de ahorro comercial ni precios en CLP.
 * - Capitalización normal en etiquetas (sin transformaciones forzadas a mayúsculas).
 */

export const TECH_TAB_KEYS = [
  "paneles",
  "inversor",
  "bateria",
  "anclaje",
] as const;

export type TechTabKey = (typeof TECH_TAB_KEYS)[number];
export type SeasonKey = "verano" | "invierno";
export type InverterMoment = "mediodia" | "noche" | "madrugada";
export type BatteryHouseModeId =
  | "solo-refrigerador"
  | "esencial"
  | "home-office"
  | "casa-activa";
export type AnchorHotspotId = 1 | 2 | 3;
export type AnchorStressLevel = "reposo" | "viento" | "sismo-75" | "sismo-90";

export interface TechBentoMetric {
  readonly id: string;
  readonly value: string;
  readonly label: string;
  readonly note: string;
}

export interface TechSpecRow {
  readonly label: string;
  readonly value: string;
}

export interface TechProductSpec {
  readonly id: TechTabKey;
  readonly code: "01" | "02" | "03" | "04";
  readonly tabLabel: string;
  readonly shortLabel: string;
  readonly hoverDescription: string;
  readonly categoryLabel: string;
  readonly modelName: string;
  readonly summary: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
  readonly bentoMetrics: readonly [
    TechBentoMetric,
    TechBentoMetric,
    TechBentoMetric,
    TechBentoMetric,
  ];
  readonly specSheet: readonly TechSpecRow[];
}

export interface TechApplianceItem {
  readonly id: string;
  readonly label: string;
  readonly watts: number;
  readonly iconId: string;
}

export interface BatteryHouseModeSpec {
  readonly id: BatteryHouseModeId;
  readonly label: string;
  readonly watts: number;
  readonly description: string;
  readonly applianceIds: readonly string[];
}

export interface InverterMomentSpec {
  readonly id: InverterMoment;
  readonly label: string;
  readonly shortLabel: string;
}

export interface InverterNodeSpec {
  readonly id: "paneles" | "bateria" | "inversor" | "hogar" | "red";
  readonly label: string;
}

export interface AnchorHotspotSpec {
  readonly id: AnchorHotspotId;
  readonly title: string;
  readonly shortLabel: string;
  readonly material: string;
  readonly description: string;
}

export interface AnchorStressPresetSpec {
  readonly id: AnchorStressLevel;
  readonly label: string;
  readonly badge: string;
  readonly stressPct: number;
}

export interface AnchorGuaranteedIntegrity {
  readonly displacement: string;
  readonly waterproofing: string;
  readonly safetyFactor: string;
}

export const TECH_IMAGE_PATHS = {
  hero: "/assets/tecnologias/hero.jpg",
  paneles: "/assets/tecnologias/panel-585w.jpg",
  inversor: "/assets/tecnologias/inversor-huawei.jpg",
  bateria: "/assets/tecnologias/bateria-huawei.jpg",
  anclaje: "/assets/tecnologias/anclaje-panelios.jpg",
} as const;

export const TECNOLOGIAS_METADATA = {
  title: "Tecnologías | Panelios — Energía Solar Residencial",
  description:
    "Simula y revisa las especificaciones técnicas de los paneles monocristalinos 585W+, inversor Huawei SUN2000 Híbrido L1, batería modular Huawei LUNA2000-5-E0 y anclaje antisísmico Panelios 9.0+.",
} as const;

export const TECNOLOGIAS_HERO = {
  headline: "Tecnología solar de ingeniería probada para tu hogar.",
  subtitle:
    "Conoce en detalle cómo trabajan en conjunto nuestros paneles 585W+, el inversor híbrido, la batería modular y nuestro anclaje antisísmico grado 9.0+.",
  cta: {
    label: "Cotizar",
    href: "/cotizador",
  },
  imageSrc: TECH_IMAGE_PATHS.hero,
  imageAlt:
    "Equipamiento fotovoltaico residencial Panelios compuesto por paneles solares monocristalinos 585W+, inversor blanco Huawei SUN2000 Híbrido L1 y batería modular blanca Huawei LUNA2000-5-E0",
} as const;

export const TECH_CATALOG: Readonly<Record<TechTabKey, TechProductSpec>> = {
  paneles: {
    id: "paneles",
    code: "01",
    tabLabel: "01 Paneles 585W+",
    shortLabel: "Paneles 585W+",
    hoverDescription:
      "Captan la radiación solar y generan electricidad limpia para tu hogar incluso en días nublados de invierno.",
    categoryLabel: "Generación fotovoltaica",
    modelName: "Paneles Monocristalinos 585W+ N-Type Half-Cell",
    summary:
      "Módulos monocristalinos de celda partida N-Type con mayor estabilidad térmica y alto rendimiento bajo radiación difusa de invierno en Santiago.",
    imageSrc: TECH_IMAGE_PATHS.paneles,
    imageAlt:
      "Panel solar monocristalino 585W+ N-Type Half-Cell con marco anodizado sobre fondo claro de estudio",
    bentoMetrics: [
      {
        id: "panel-potencia",
        value: "585W+",
        label: "Potencia nominal STC",
        note: "Por módulo instalado",
      },
      {
        id: "panel-eficiencia",
        value: "22,6 %",
        label: "Eficiencia de módulo",
        note: "Celda N-Type TOPCon",
      },
      {
        id: "panel-verano",
        value: "3,8 kWh",
        label: "Generación verano",
        note: "Promedio diario por panel",
      },
      {
        id: "panel-garantia",
        value: "25 años",
        label: "Garantía lineal",
        note: "Desempeño certificado",
      },
    ],
    specSheet: [
      { label: "Modelo", value: "Paneles Monocristalinos 585W+ N-Type Half-Cell" },
      { label: "Potencia máxima nominal (Pmax)", value: "585W+ (condiciones STC)" },
      { label: "Tecnología de celda", value: "Monocristalino N-Type TOPCon Half-Cell" },
      { label: "Eficiencia del módulo", value: "22,6 %" },
      { label: "Generación diaria verano (6,5 h sol pico)", value: "3,8 kWh/día por panel" },
      { label: "Generación diaria invierno (3,0 h sol pico)", value: "1,75 kWh/día por panel" },
      { label: "Coeficiente de temperatura Pmax", value: "-0,29 % / °C" },
      { label: "Vidrio frontal", value: "Templado antirreflejo de 3,2 mm" },
      { label: "Marco estructural", value: "Aleación de aluminio anodizado resistente a corrosión" },
      { label: "Grado de caja de conexiones", value: "IP68 con 3 diodos bypass" },
      { label: "Garantía de producto / potencia lineal", value: "12 años producto / 25 años potencia" },
    ],
  },
  inversor: {
    id: "inversor",
    code: "02",
    tabLabel: "02 Inversor Huawei",
    shortLabel: "Inversor Huawei",
    hoverDescription:
      "Convierte la energía solar para tu casa y activa respaldo automático en menos de 10 ms ante cortes de luz.",
    categoryLabel: "Conversión y respaldo híbrido",
    modelName: "Inversor Huawei SUN2000 Híbrido L1",
    summary:
      "Cerebro energético monofásico con gestión inteligente de reserva intocable y transferencia automática de respaldo en menos de 10 milisegundos ante cortes de red.",
    imageSrc: TECH_IMAGE_PATHS.inversor,
    imageAlt:
      "Inversor solar mural blanco Huawei SUN2000 Híbrido L1 sobre fondo claro de estudio",
    bentoMetrics: [
      {
        id: "inv-eficiencia",
        value: "98,4 %",
        label: "Eficiencia máxima",
        note: "Conversión CC a CA",
      },
      {
        id: "inv-ups",
        value: "< 10 ms",
        label: "Conmutación UPS",
        note: "Respaldo automático",
      },
      {
        id: "inv-proteccion",
        value: "IP65",
        label: "Protección exterior",
        note: "Polvo y lluvia directa",
      },
      {
        id: "inv-garantia",
        value: "10 años",
        label: "Garantía de fábrica",
        note: "Respaldo Huawei",
      },
    ],
    specSheet: [
      { label: "Modelo", value: "Inversor Huawei SUN2000 Híbrido L1" },
      { label: "Topología", value: "Híbrido monofásico con bus CC directo a batería" },
      { label: "Eficiencia máxima de conversión", value: "98,4 %" },
      { label: "Tiempo de conmutación respaldo", value: "< 10 ms (modo UPS con Backup Box)" },
      { label: "Rastreadores MPPT independientes", value: "2 MPPT de amplio rango de voltaje" },
      { label: "Batería compatible", value: "Huawei LUNA2000-5-E0 (plug & play)" },
      { label: "Rango de reserva intocable", value: "Configurable de 10 % a 80 %" },
      { label: "Protección contra arco eléctrico", value: "AFCI integrado con corte activo por IA" },
      { label: "Refrigeración", value: "Convección natural sin ventiladores (operación silenciosa)" },
      { label: "Grado de protección", value: "IP65 para interior o exterior techado" },
      { label: "Monitoreo", value: "WLAN integrado + app FusionSolar 24/7" },
      { label: "Garantía oficial", value: "10 años" },
    ],
  },
  bateria: {
    id: "bateria",
    code: "03",
    tabLabel: "03 Batería Huawei LUNA2000",
    shortLabel: "Batería Huawei LUNA2000",
    hoverDescription:
      "Almacena tus excedentes solares en módulos silenciosos para seguir con energía de noche o ante cortes.",
    categoryLabel: "Almacenamiento modular LFP",
    modelName: "Batería Huawei LUNA2000-5-E0",
    summary:
      "Sistema modular escalable de fosfato de hierro y litio (LiFePO4) con 5,0 kWh nominales y 4,5 kWh útiles por módulo al 90 % DoD, optimizado para respaldo silencioso del hogar.",
    imageSrc: TECH_IMAGE_PATHS.bateria,
    imageAlt:
      "Batería modular blanca Huawei LUNA2000-5-E0 sobre fondo claro de estudio",
    bentoMetrics: [
      {
        id: "bat-nominal",
        value: "5,0 kWh",
        label: "Capacidad nominal",
        note: "Escalable de 1 a 4 módulos",
      },
      {
        id: "bat-dod",
        value: "90 % DoD",
        label: "Profundidad descarga",
        note: "4,5 kWh útiles por módulo",
      },
      {
        id: "bat-quimica",
        value: "LiFePO4",
        label: "Química de celdas",
        note: "Alta estabilidad térmica",
      },
      {
        id: "bat-ciclos",
        value: "> 6.000",
        label: "Ciclos de vida",
        note: "Garantía 10 años",
      },
    ],
    specSheet: [
      { label: "Modelo", value: "Batería Huawei LUNA2000-5-E0" },
      { label: "Química de celdas", value: "Fosfato de hierro y litio (LiFePO4 / LFP)" },
      { label: "Energía nominal por módulo", value: "5,0 kWh" },
      { label: "Profundidad de descarga (DoD)", value: "90 %" },
      { label: "Energía útil por módulo", value: "4,5 kWh" },
      { label: "Escalabilidad residencial", value: "1 a 4 módulos (5,0 a 20,0 kWh nominales)" },
      { label: "Optimización de energía", value: "Optimizador independiente a nivel de cada módulo" },
      { label: "Ciclos de vida proyectados", value: "> 6.000 ciclos profundos" },
      { label: "Protección y montaje", value: "IP66, montaje mural o en piso libre de mantención" },
      { label: "Compatibilidad directa", value: "Inversor Huawei SUN2000 Híbrido L1" },
      { label: "Garantía oficial", value: "10 años" },
    ],
  },
  anclaje: {
    id: "anclaje",
    code: "04",
    tabLabel: "04 Anclaje Panelios",
    shortLabel: "Anclaje Panelios",
    hoverDescription:
      "Fija cada panel directo a la estructura del techo con soporte antisísmico grado 9.0+ y sellado impermeable.",
    categoryLabel: "Ingeniería estructural",
    modelName: "Anclaje Antisísmico Panelios 9.0+",
    summary:
      "Sistema de fijación coplanar diseñado para la realidad sísmica de Chile: anclado directo a la cercha estructural con pernería inoxidable A2/304 y doble sellado EPDM impermeable.",
    imageSrc: TECH_IMAGE_PATHS.anclaje,
    imageAlt:
      "Detalle de ingeniería del Anclaje Antisísmico Panelios 9.0+ con riel de aluminio anodizado, pernería inoxidable A2/304 y sello EPDM sobre fondo claro",
    bentoMetrics: [
      {
        id: "anc-sismo",
        value: "Grado 9.0+",
        label: "Resistencia sísmica",
        note: "Criterio estructural chileno",
      },
      {
        id: "anc-desplazamiento",
        value: "0,0 mm",
        label: "Desplazamiento",
        note: "Fijación rígida a cercha",
      },
      {
        id: "anc-hermetico",
        value: "100 %",
        label: "Sellado hermético",
        note: "Membrana EPDM bicapa",
      },
      {
        id: "anc-seguridad",
        value: "> 2,8x",
        label: "Factor de seguridad",
        note: "Viento 120 km/h y sismo",
      },
    ],
    specSheet: [
      { label: "Sistema", value: "Anclaje Antisísmico Panelios 9.0+" },
      { label: "Resistencia sísmica de diseño", value: "Sismos grado 9.0+ (referencia NCh433 / NCh2369)" },
      { label: "Resistencia a rachas de viento", value: "Hasta 120 km/h" },
      { label: "Desplazamiento estructural admisible", value: "0,0 mm en anclaje portante" },
      { label: "Factor de seguridad estructural", value: "> 2,8x" },
      { label: "Fijación principal", value: "Directo a cercha estructural (nunca solo sobre cubierta)" },
      { label: "Rieles y perfiles", value: "Aluminio extruido anodizado 6005-T5" },
      { label: "Pernería y herrajes", value: "Acero inoxidable A2 / AISI 304" },
      { label: "Impermeabilización", value: "Sello EPDM bicapa UV 100 % Hermético" },
      { label: "Compatibilidad de techumbres", value: "Teja chilena, zinc-alum y teja asfáltica" },
      { label: "Garantía estructural", value: "25 años" },
    ],
  },
};

/** 12 electrodomésticos de Pestaña 01 (cantidades 0–5 por ítem). */
export const PANEL_APPLIANCES: readonly TechApplianceItem[] = [
  { id: "celular", label: "Celular", watts: 20, iconId: "smartphone" },
  { id: "router", label: "Router Wi-Fi", watts: 15, iconId: "wifi" },
  { id: "notebook", label: "Notebook", watts: 65, iconId: "laptop" },
  { id: "refrigerador", label: "Refrigerador", watts: 150, iconId: "fridge" },
  { id: "iluminacion-led", label: "Iluminación LED", watts: 60, iconId: "lamp" },
  { id: "tv-led", label: "TV LED", watts: 90, iconId: "tv" },
  { id: "microondas", label: "Microondas", watts: 800, iconId: "microwave" },
  { id: "lavadora", label: "Lavadora", watts: 500, iconId: "washer" },
  { id: "aire-acondicionado", label: "Aire Acondicionado", watts: 1000, iconId: "ac" },
  { id: "secador-pelo", label: "Secador de pelo", watts: 1500, iconId: "hairdryer" },
  { id: "secadora-ropa", label: "Secadora de ropa", watts: 2200, iconId: "dryer" },
  { id: "cargador-ev", label: "Cargador rápido auto eléctrico", watts: 7000, iconId: "ev-charger" },
];

/** Primeros 4 encendidos por defecto = 250 W (RF-13). */
export const PANEL_DEFAULT_APPLIANCE_IDS: readonly string[] = [
  "celular",
  "router",
  "notebook",
  "refrigerador",
];

/** 3 momentos seleccionables del Inversor Huawei (RF-16). */
export const INVERTER_MOMENTS: readonly InverterMomentSpec[] = [
  { id: "mediodia", label: "Mediodía Solar", shortLabel: "Mediodía" },
  { id: "noche", label: "Noche (Ahorro)", shortLabel: "Noche" },
  { id: "madrugada", label: "Madrugada (En Reserva)", shortLabel: "Madrugada" },
];

/** 5 nodos del flujo energético del Inversor Huawei (RF-15). */
export const INVERTER_NODES: readonly InverterNodeSpec[] = [
  { id: "paneles", label: "Paneles 585W+" },
  { id: "bateria", label: "Huawei LUNA2000" },
  { id: "inversor", label: "Huawei SUN2000" },
  { id: "hogar", label: "Tu Hogar" },
  { id: "red", label: "Red Eléctrica" },
];

/** 12 artefactos propios de Pestaña 03 Batería (cantidades 0–5 por ítem). */
export const BATTERY_APPLIANCES: readonly TechApplianceItem[] = [
  { id: "refrigerador", label: "Refrigerador", watts: 150, iconId: "fridge" },
  { id: "router", label: "Router Wi-Fi", watts: 15, iconId: "wifi" },
  { id: "iluminacion-led", label: "Iluminación LED", watts: 60, iconId: "lamp" },
  { id: "notebook-pc", label: "Notebook / PC", watts: 65, iconId: "laptop" },
  { id: "monitor-oficina", label: "Monitor + Oficina", watts: 110, iconId: "monitor" },
  { id: "smart-tv", label: "Smart TV", watts: 90, iconId: "tv" },
  { id: "microondas-prom", label: "Microondas prom.", watts: 200, iconId: "microwave" },
  { id: "carga-celulares", label: "Carga Celulares", watts: 20, iconId: "smartphone" },
  { id: "herramienta-electrica", label: "Herramienta eléctrica", watts: 450, iconId: "drill" },
  { id: "secador-pelo", label: "Secador de pelo", watts: 1500, iconId: "hairdryer" },
  { id: "secadora-ropa", label: "Secadora de ropa", watts: 2200, iconId: "dryer" },
  { id: "cargador-ev", label: "Cargador rápido auto eléctrico", watts: 7000, iconId: "ev-charger" },
];

/** 4 Modos de Casa exactos (150 / 225 / 400 / 690 W) para Pestaña 03 (RF-21). */
export const BATTERY_HOUSE_MODES: readonly BatteryHouseModeSpec[] = [
  {
    id: "solo-refrigerador",
    label: "Solo Refrigerador",
    watts: 150,
    description: "Conserva cadena de frío esencial durante cortes prolongados.",
    applianceIds: ["refrigerador"],
  },
  {
    id: "esencial",
    label: "Modo Esencial",
    watts: 225,
    description: "Refrigeración, conectividad Wi-Fi e iluminación LED nocturna.",
    applianceIds: ["refrigerador", "router", "iluminacion-led"],
  },
  {
    id: "home-office",
    label: "Home Office",
    watts: 400,
    description: "Servicios esenciales más estación completa de teletrabajo.",
    applianceIds: [
      "refrigerador",
      "router",
      "iluminacion-led",
      "notebook-pc",
      "monitor-oficina",
    ],
  },
  {
    id: "casa-activa",
    label: "Casa Activa",
    watts: 690,
    description: "Operación doméstica amplia con TV y uso promedio de microondas.",
    applianceIds: [
      "refrigerador",
      "router",
      "iluminacion-led",
      "notebook-pc",
      "monitor-oficina",
      "smart-tv",
      "microondas-prom",
    ],
  },
];

export const BATTERY_DEFAULT_APPLIANCE_IDS: readonly string[] = ["refrigerador"];

/** 3 hotspots interactivos de Pestaña 04 Anclaje (RF-22). */
export const ANCHOR_HOTSPOTS: readonly AnchorHotspotSpec[] = [
  {
    id: 1,
    title: "Fijación a cercha estructural",
    shortLabel: "Cercha estructural",
    material: "Soporte estructural de carga directa",
    description:
      "Cada punto de anclaje atraviesa de forma controlada hasta la cercha portante de la techumbre —nunca solo sobre la plancha superficial— transfiriendo esfuerzos de corte y levante al esqueleto de la vivienda.",
  },
  {
    id: 2,
    title: "Pernería de acero inoxidable A2/304",
    shortLabel: "Acero inoxidable A2/304",
    material: "Aleación inoxidable AISI 304",
    description:
      "Tirafondos, ganchos y prensas certificadas en acero inoxidable A2/304 con alta resistencia a tracción, fatiga sísmica y corrosión atmosférica durante toda la vida útil del techo.",
  },
  {
    id: 3,
    title: "Sello EPDM bicapa impermeable",
    shortLabel: "Sello EPDM bicapa",
    material: "Elastómero EPDM con protección UV",
    description:
      "Doble junta compresiva de caucho EPDM que encapsula herméticamente el punto de sujeción bajo lluvia intensa de invierno, garantizando 100 % estanqueidad sin filtraciones.",
  },
];

/** 4 presets sincronizados con el slider 0–100 % (RF-23). */
export const ANCHOR_STRESS_PRESETS: readonly AnchorStressPresetSpec[] = [
  { id: "reposo", label: "Reposo", badge: "0 %", stressPct: 0 },
  { id: "viento", label: "Viento 120 km/h", badge: "35 %", stressPct: 35 },
  { id: "sismo-75", label: "Sismo 7.5", badge: "70 %", stressPct: 70 },
  { id: "sismo-90", label: "Sismo 9.0+", badge: "100 %", stressPct: 100 },
];

/** Indicadores constantes de integridad estructural garantizada (RF-23). */
export const ANCHOR_GUARANTEED_INTEGRITY: AnchorGuaranteedIntegrity = {
  displacement: "0,0 mm",
  waterproofing: "100 % Hermético",
  safetyFactor: "> 2,8x",
};
