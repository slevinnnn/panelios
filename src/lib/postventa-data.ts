export interface PostventaSplitServiceItem {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly imageSrc: string;
  readonly imageAlt: string;
}

export interface PostventaIncludedService extends PostventaSplitServiceItem {
  readonly id: "conexionado" | "mediciones" | "limpieza";
}

export interface PostventaReasonCard {
  readonly id: "rendimiento" | "longevidad" | "seguridad";
  readonly title: string;
  readonly description: string;
}

export interface PostventaServiceComparisonItem {
  readonly id: "preventiva" | "visita-tecnica";
  readonly title: string;
  readonly duration: string;
  readonly summary: string;
  readonly points: readonly [string, string, string];
  readonly priceNote: string;
}

export interface PostventaFaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export const POSTVENTA_METADATA = {
  title: "Postventa y Mantenciones | Panelios — Energía Solar Residencial",
  description:
    "Accede a tu historial de instalación solar Panelios, conoce qué incluye nuestra mantención técnica y coordina visitas de revisión en Santiago.",
} as const;

export const POSTVENTA_HERO = {
  breadcrumbHome: "Inicio",
  breadcrumbCurrent: "Postventa",
  headline: "Acompañamos tu sistema solar año tras año.",
  subtitle:
    "Ingresa tu número de venta y un dato de verificación para revisar tu instalación, tu última mantención y agendar visitas técnicas.",
  imageSrc: "/assets/postventa/hero-postventa.jpg",
  imageAlt:
    "Especialista de Panelios revisando junto a un cliente el desempeño solar de su hogar en Santiago",
  imageBadge: "Portal de clientes Panelios",
  codePlaceholder: "Ej. PNL-84K29M",
  verificationPlaceholder: "Tu correo o últimos 4 dígitos del teléfono",
  submitLabel: "Entrar a mi sistema",
  forgotButtonLabel: "¿No encuentras tu número de venta?",
  recoveryNeutralMessage:
    "Si ese correo está asociado a una instalación cerrada en Panelios, te enviaremos tu número de venta en los próximos minutos.",
} as const;

/**
 * Sección 2 (arriba de Cuidado preventivo): Qué incluye la mantención técnica.
 * Usa las 3 fotografías subidas por el cliente y no muestra precios en esta sección.
 */
export const POSTVENTA_INCLUDED_SERVICES: readonly [
  PostventaIncludedService,
  PostventaIncludedService,
  PostventaIncludedService,
] = [
  {
    id: "conexionado",
    title: "Revisión de conexionado",
    description:
      "Inspeccionamos conectores MC4, protecciones eléctricas, canalizaciones y puntos de anclaje sobre el techo para asegurar una operación segura y sin falsos contactos.",
    imageSrc: "/assets/postventa/mantencion-conexionado.jpg",
    imageAlt:
      "Técnico de Panelios revisando conectores y cableado fotovoltaico sobre techo de tejas",
  },
  {
    id: "mediciones",
    title: "Mediciones de potencia",
    description:
      "Medimos voltaje, corriente y rendimiento real en el inversor y en cada cadena de paneles para confirmar que tu sistema genere según su diseño original.",
    imageSrc: "/assets/postventa/mantencion-mediciones.jpg",
    imageAlt:
      "Técnico de Panelios realizando mediciones eléctricas de potencia en el inversor residencial",
  },
  {
    id: "limpieza",
    title: "Limpieza técnica de paneles",
    description:
      "Lavamos cuidadosamente todos los módulos con cepillos suaves y agua tratada para remover polvo, polen y suciedad acumulada sin rayar el cristal.",
    imageSrc: "/assets/postventa/mantencion-limpieza.jpg",
    imageAlt:
      "Técnico realizando limpieza especializada de paneles solares con la cordillera de fondo",
  },
] as const;

export const POSTVENTA_TECHNICAL_VISIT_SERVICES: readonly [
  PostventaSplitServiceItem,
  PostventaSplitServiceItem,
  PostventaSplitServiceItem,
] = [
  {
    id: "diagnostico",
    title: "Diagnóstico eléctrico y parámetros",
    description:
      "Evaluamos en terreno las mediciones del inversor, cadenas de paneles y baterías (si aplica) para verificar el comportamiento eléctrico y detectar cualquier desviación de rendimiento.",
    imageSrc: "/assets/postventa/mantencion-mediciones.jpg",
    imageAlt:
      "Técnico de Panelios midiendo parámetros eléctricos en el inversor solar del domicilio",
  },
  {
    id: "alertas",
    title: "Revisión de alertas en monitoreo y tablero",
    description:
      "Revisamos junto a ti las alertas en la app de monitoreo, el historial reciente de producción y el estado del tablero de protecciones eléctricas del hogar.",
    imageSrc: "/assets/postventa/hero-postventa.jpg",
    imageAlt:
      "Especialista de Panelios revisando alertas y gráficas de monitoreo junto al propietario",
  },
  {
    id: "informe",
    title: "Informe técnico y recomendación de solución",
    description:
      "Te entregamos un diagnóstico claro con el estado actual de tu instalación y la recomendación técnica precisa en caso de requerir alguna intervención adicional.",
    imageSrc: "/assets/postventa/mantencion-conexionado.jpg",
    imageAlt:
      "Técnico de Panelios inspeccionando conexiones sobre techo para emitir informe técnico",
  },
] as const;

export const POSTVENTA_TECHNICAL_VISIT_CALLOUT = {
  sideLabel: "Soporte y revisión",
  headline: "¿Tienes alguna duda o problema con tu instalación?",
  body:
    "Recuerda que ante cualquier duda sobre el monitoreo, alertas del inversor o comportamiento de tu sistema puedes contactarte directamente con nuestro equipo. Si el caso lo requiere, coordinamos una visita de revisión técnica a tu domicilio.",
  priceBadge: "Atención directa con nuestro equipo",
  priceNote:
    "Contáctanos primero por WhatsApp o correo para orientarte y coordinar una visita técnica si corresponde.",
} as const;

export const POSTVENTA_REASONS: readonly [
  PostventaReasonCard,
  PostventaReasonCard,
  PostventaReasonCard,
] = [
  {
    id: "rendimiento",
    title: "Protege la producción diaria de energía",
    description:
      "En Santiago el polvo fino y la contaminación se depositan sobre los paneles y reducen gradualmente la captación solar. El cuidado periódico recupera la generación esperada.",
  },
  {
    id: "longevidad",
    title: "Cuida una inversión pensada para décadas",
    description:
      "Los equipos solares están fabricados para operar más de 25 años y alcanzan toda su vida útil cuando reciben inspección preventiva regular en fijaciones, conectores y protecciones.",
  },
  {
    id: "seguridad",
    title: "Detecta desvíos antes de que afecten tu ahorro",
    description:
      "Las mediciones de potencia y el chequeo eléctrico permiten anticipar desgastes o desajustes en inversor y baterías antes de notar bajas en tu cuenta de luz.",
  },
] as const;

export const POSTVENTA_SERVICE_COMPARISON: readonly [
  PostventaServiceComparisonItem,
  PostventaServiceComparisonItem,
] = [
  {
    id: "preventiva",
    title: "Mantención Preventiva Completa",
    duration: "Duración estimada: 3 a 4 horas",
    summary:
      "Cuidado anual integral para conservar el rendimiento máximo y la vida útil de tu planta solar.",
    points: [
      "Revisión completa de conexionado, protecciones y estructura.",
      "Mediciones de potencia en corriente continua y alterna.",
      "Limpieza técnica profesional de todos los paneles solares.",
    ],
    priceNote:
      "Tarifa según cantidad de paneles: $100.000 (1–8), $135.000 (9–14) o $170.000 (15–20 paneles).",
  },
  {
    id: "visita-tecnica",
    title: "Visita de Revisión Técnica",
    duration: "Diagnóstico en domicilio",
    summary:
      "Evaluación en terreno ante alertas del inversor, dudas de funcionamiento o problemas puntuales (previo contacto con Panelios).",
    points: [
      "Diagnóstico eléctrico y verificación de parámetros del inversor/baterías.",
      "Revisión de alertas en la app de monitoreo y tablero de protecciones.",
      "Informe técnico y recomendación clara de solución si requiere intervención.",
    ],
    priceNote:
      "$15.000 CLP — valor destinado únicamente a cubrir el traslado técnico.",
  },
] as const;

export const POSTVENTA_FAQS: readonly [
  PostventaFaqItem,
  PostventaFaqItem,
  PostventaFaqItem,
  PostventaFaqItem,
  PostventaFaqItem,
] = [
  {
    id: "pv-faq-1",
    question: "¿Cuánto tiempo dura una visita de mantención solar?",
    answer:
      "Una mantención preventiva completa dura entre 3 y 4 horas dependiendo de la cantidad de paneles, el tipo de techo y si cuentas con baterías de respaldo.",
  },
  {
    id: "pv-faq-2",
    question: "¿Qué diferencia hay entre mantención preventiva y visita de revisión técnica?",
    answer:
      "La mantención preventiva completa incluye revisión de conexionado, mediciones de potencia y limpieza integral de paneles. La visita de revisión técnica incluye un costo de traslado de $15.000 CLP y está pensada para diagnosticar en terreno cualquier problema o alerta puntual tras contactarte con nuestro equipo. Puedes ver el valor exacto para tu sistema al solicitar un servicio dentro de tu portal de Postventa.",
  },
  {
    id: "pv-faq-3",
    question: "¿Cómo obtengo o recupero mi número de venta?",
    answer:
      "Recibes tu número de venta único (PNL-XXXXXX) en la confirmación y en la copia por correo de tu cotización. Se activa cuando tu instalación queda en estado Cerrado. Si lo extraviaste, puedes solicitar su reenvío en el botón «¿No encuentras tu número de venta?».",
  },
  {
    id: "pv-faq-4",
    question: "¿Por qué me piden correo o los últimos 4 dígitos de mi teléfono?",
    answer:
      "Es una verificación rápida que reemplaza tener que crear una contraseña: así protegemos la información de tu sistema y evitamos que un tercero solicite servicios a tu nombre.",
  },
  {
    id: "pv-faq-5",
    question: "¿Cada cuánto tiempo conviene realizar una mantención?",
    answer:
      "En Santiago recomendamos realizar una mantención preventiva completa al menos una vez al año para mantener la máxima producción energética y asegurar la durabilidad de tu sistema.",
  },
] as const;
