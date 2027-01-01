import { FINANCIAMIENTO_FAQS } from "@/lib/financiamiento-data";
import { FOOTER_CONTACT } from "@/lib/footer-data";
import { POSTVENTA_FAQS } from "@/lib/postventa-data";

export type AssistantKnowledgeCategory =
  | "empresa"
  | "soluciones"
  | "tecnologias"
  | "antisismico"
  | "financiamiento"
  | "tramites"
  | "garantias"
  | "postventa"
  | "cobertura"
  | "contacto";

export interface AssistantKnowledgeChunk {
  readonly slug: string;
  readonly category: AssistantKnowledgeCategory;
  readonly title: string;
  readonly content: string;
  readonly sourceRoute: string;
  readonly keywords: readonly string[];
}

export interface RetrievedKnowledgeChunk extends AssistantKnowledgeChunk {
  readonly similarity: number;
}

const BASE_KNOWLEDGE_CHUNKS: readonly AssistantKnowledgeChunk[] = [
  {
    slug: "empresa-panelios-proposito",
    category: "empresa",
    title: "Quiénes somos en Panelios",
    content:
      "Panelios nació en Santiago de Chile para impulsar la transición hacia energías limpias desde cada techo. Diseñamos e instalamos sistemas solares eficientes con ingeniería certificada, estética arquitectónica coplanar (sin cables a la vista) y acompañamiento postventa continuo. Realizamos instalaciones residenciales (casas) y también proyectos para empresas, colegios y todo tipo de negocios o comercios que requieran energía solar a su medida.",
    sourceRoute: "/nosotros",
    keywords: [
      "quienes son",
      "panelios",
      "empresa",
      "colegios",
      "negocios",
      "comercial",
      "residencial",
      "santiago",
    ],
  },
  {
    slug: "soluciones-comparativa-general",
    category: "soluciones",
    title: "Qué soluciones solares ofrece Panelios (On-Grid, Híbrido y Off-Grid)",
    content:
      "En Panelios ofrecemos 3 soluciones solares: 1) On-Grid (conectado a la red sin baterías): la opción más económica y de mayor retorno, reduce tu boleta hasta en un 100 % inyectando excedentes bajo Net Billing, pero por normativa se apaga si se corta la luz en la calle. 2) Híbrido (conectado a la red + baterías inteligentes LiFePO4): ahorra en tu boleta con Net Billing y además mantiene tu casa encendida automáticamente en 0,01 segundos si hay un corte de luz. 3) Off-Grid (100 % aislado con baterías): diseñado para parcelas o lugares sin red eléctrica, generando y almacenando toda la energía de forma autónoma.",
    sourceRoute: "/soluciones",
    keywords: [
      "soluciones",
      "tipos de sistemas",
      "diferencia",
      "on-grid",
      "hibrido",
      "off-grid",
      "cual elegir",
      "cual me conviene",
    ],
  },
  {
    slug: "solucion-on-grid-detalle",
    category: "soluciones",
    title: "Sistema On-Grid (conectado a la red sin baterías)",
    content:
      "El sistema On-Grid funciona conectado a la red eléctrica pública (Enel, CGE, Chilquinta, etc.) mediante Net Billing (Ley 21.118). Durante el día tus paneles alimentan el hogar directamente y los excedentes se venden/inyectan a la red acumulando créditos en tu boleta eléctrica para consumir en la noche o en invierno. Es la alternativa más conveniente para maximizar ahorro y recuperar la inversión más rápido. No incluye baterías, por lo que ante cortes del suministro eléctrico público se desconecta por seguridad normativa.",
    sourceRoute: "/soluciones/on-grid",
    keywords: [
      "on-grid",
      "ongrid",
      "sin baterias",
      "net billing",
      "ahorro maximo",
      "inyectar",
      "vender excedentes",
    ],
  },
  {
    slug: "solucion-hibrido-detalle",
    category: "soluciones",
    title: "Sistema Híbrido (ahorro en boleta + respaldo automático ante cortes)",
    content:
      "El sistema Híbrido combina lo mejor de dos mundos: durante el día los paneles producen energía para el consumo directo del hogar; el excedente prioriza la carga de las baterías LiFePO4 y, con las baterías llenas, los excedentes se venden a la red acumulando crédito en tu boleta. De noche y en invierno el hogar consume sus créditos y baterías, y ante cualquier corte de luz el inversor híbrido conmuta automáticamente a la batería en 0,01 segundos (10 milisegundos), manteniendo refrigeradores, Wi-Fi, luces y equipos encendidos sin que notes el corte.",
    sourceRoute: "/soluciones/hibrido",
    keywords: [
      "hibrido",
      "corte de luz",
      "apagon",
      "respaldo",
      "bateria",
      "0.01",
      "10ms",
      "invierno",
      "oasis de luz",
    ],
  },
  {
    slug: "solucion-off-grid-detalle",
    category: "soluciones",
    title: "Sistema Off-Grid (autonomía total sin conexión a la red)",
    content:
      "El sistema Off-Grid está diseñado para casas rurales, parcelas o ubicaciones sin acceso a la red eléctrica pública o donde extender el empalme resulta demasiado costoso. Funciona 100 % independiente generando electricidad durante el día y almacenándola en un banco de baterías LiFePO4 dimensionado según tus horas de autonomía y consumo diario, sin pagar cuentas mensuales a distribuidoras.",
    sourceRoute: "/soluciones/off-grid",
    keywords: [
      "off-grid",
      "offgrid",
      "parcela",
      "campo",
      "sin luz",
      "sin conexion",
      "aislado",
      "autonomia",
    ],
  },
  {
    slug: "tecnologias-paneles-estetica",
    category: "tecnologias",
    title: "Paneles solares Tier-1 y cuidado estético arquitectónico",
    content:
      "En Panelios trabajamos con paneles monocristalinos Tier-1 de alta eficiencia (con vida útil superior a 25–30 años) y opciones Full Black de apariencia limpia y homogénea. Cuidamos la estética de la fachada: instalamos en montaje coplanar al ras de la techumbre, con pernería discreta y canalizaciones ocultas para que los paneles se integren con elegancia y valoricen la propiedad sin cables a la vista.",
    sourceRoute: "/tecnologias",
    keywords: [
      "paneles",
      "tier-1",
      "monocristalinos",
      "full black",
      "estetica",
      "feos",
      "fachada",
      "cables",
      "techo",
      "vida util",
    ],
  },
  {
    slug: "tecnologias-baterias-inversores",
    category: "tecnologias",
    title: "Baterías LiFePO4, inversores inteligentes y monitoreo por app",
    content:
      "Nuestros sistemas Híbridos y Off-Grid integran baterías modulares de litio ferrofosfato (LiFePO4), tecnología segura, silenciosa, no inflamable y con más de 6.000 ciclos de vida útil. Los inversores inteligentes gestionan en tiempo real generación, consumo, carga y respaldo, e incluyen una aplicación móvil para ver desde tu teléfono cuánta energía generas, consumes y ahorras cada día.",
    sourceRoute: "/tecnologias",
    keywords: [
      "baterias",
      "lifepo4",
      "litio",
      "inversor",
      "app",
      "monitoreo",
      "celular",
      "ciclos",
      "segura",
    ],
  },
  {
    slug: "ingenieria-antisismica-nch433",
    category: "antisismico",
    title: "Ingeniería antisísmica sobre tu techo (norma chilena NCh433)",
    content:
      "Chile es uno de los países más sísmicos del mundo, por eso en Panelios diseñamos cada estructura de montaje con anclaje antisísmico certificado bajo norma chilena NCh433 y resistencia probada sobre grado 9.0+. Utilizamos rieles de aluminio anodizado, pernería de acero inoxidable y fijaciones estructurales directas a las cerchas o estructura portante del techo, garantizando impermeabilidad contra lluvias y estabilidad ante terremotos y vientos fuertes.",
    sourceRoute: "/#resiliencia",
    keywords: [
      "sismo",
      "terremoto",
      "antisismico",
      "nch433",
      "temblor",
      "viento",
      "lluvia",
      "goteras",
      "anclaje",
      "estructura",
    ],
  },
  {
    slug: "techos-compatibles-pizarreno",
    category: "tecnologias",
    title: "Tipos de techo compatibles (teja chilena, cemento, zinc, losa y Pizarreño)",
    content:
      "Instalamos en prácticamente todos los techos residenciales de Chile: teja chilena de arcilla, teja de cemento, zinc metálico, teja asfáltica (shingle) y losa plana de hormigón. En techos de fibrocemento antiguo (tipo Pizarreño) realizamos una evaluación técnica previa en terreno para verificar estado estructural y seguridad de anclaje antes de confirmar la instalación.",
    sourceRoute: "/cotizador",
    keywords: [
      "techo",
      "teja chilena",
      "teja cemento",
      "zinc",
      "asfaltica",
      "shingle",
      "losa",
      "pizarreno",
      "fibrocemento",
      "gotera",
    ],
  },
  {
    slug: "financiamiento-opciones-pago",
    category: "financiamiento",
    title: "Opciones de financiamiento y formas de pago en Panelios",
    content:
      "Ofrecemos 3 formas de pago flexibles: 1) Tarjeta de crédito Banco Santander o Banco Itaú: 12, 24, 36 o hasta 48 cuotas sin interés (0 % interés en CLP). 2) Tarjetas de crédito de otros bancos en Chile: 6, 12, 18 o hasta 24 cuotas sin interés. En ambas opciones con tarjeta puedes agregar un pie inicial por transferencia (10 % a 50 %) para bajar tu cuota mensual o ajustarlo al cupo de tu tarjeta. 3) Transferencia bancaria 75/25 con 10 % de descuento directo: pagas 75 % al iniciar la instalación y 25 % al finalizarla.",
    sourceRoute: "/financiamiento",
    keywords: [
      "financiamiento",
      "cuotas",
      "sin interes",
      "santander",
      "itau",
      "48 cuotas",
      "24 cuotas",
      "transferencia",
      "descuento",
      "10%",
      "pie inicial",
      "pago mixto",
      "tarjeta",
    ],
  },
  {
    slug: "financiamiento-autopago-solar",
    category: "financiamiento",
    title: "Autopago solar: cómo el ahorro en luz paga tus cuotas",
    content:
      "Al financiar en cuotas sin interés, el ahorro mensual que generan tus paneles en tu cuenta de luz compensa gran parte —o incluso el 100 %— de la cuota mensual. Así, tu gasto neto mensual real (cuota mensual menos ahorro solar) baja drásticamente durante el período de cuotas, y una vez terminadas las cuotas sigues disfrutando de energía solar limpia por más de 25 años.",
    sourceRoute: "/financiamiento#simulador-financiamiento",
    keywords: [
      "autopago",
      "pago neto",
      "se pagan solos",
      "ahorro mensual",
      "retorno",
      "conviene",
      "rentable",
    ],
  },
  {
    slug: "financiamiento-pago-neto-presupuesto-extra",
    category: "financiamiento",
    title: "Qué significa el «Pago neto» en el cotizador y simulador de financiamiento",
    content:
      "El Pago neto mensual que aparece en el simulador de /financiamiento y en la tarjeta de financiamiento debajo del precio del proyecto en /cotizador representa el presupuesto extra real que debes agregar a tus gastos mensuales habituales. Se calcula restando a la cuota mensual que pagas al banco el ahorro mensual en electricidad que generan tus paneles (Pago neto = Cuota mensual al banco − Ahorro mensual solar). Por ejemplo, si hoy pagas $100.000 de luz y tu cuota al banco es $140.000, al dejar de pagar esa luz el impacto extra real en tu bolsillo es de solo $40.000 al mes. Si tu ahorro iguala o supera la cuota, el pago neto es $0 / mes (tus paneles se pagan solos e incluso pueden dejarte saldo a favor).",
    sourceRoute: "/financiamiento#simulador-financiamiento",
    keywords: [
      "pago neto",
      "valor neto",
      "que es pago neto",
      "que significa",
      "presupuesto extra",
      "gasto extra",
      "cuota menos ahorro",
      "bolsillo",
      "tarjeta promocion",
      "cotizacion",
    ],
  },
  {
    slug: "tecnologias-simulador-bateria-autonomia",
    category: "tecnologias",
    title: "Cuántas horas dura la casa sin luz con la batería Huawei LUNA2000-5-E0",
    content:
      "En el simulador de /tecnologias modelamos la batería modular Huawei LUNA2000-5-E0 (tecnología LiFePO4, 5 kWh nominales y 4,5 kWh útiles al 90 % de profundidad de descarga por módulo, ampliable de 1 a 4 módulos hasta 20 kWh nominales / 18 kWh útiles). Con 1 módulo de 5 kWh ante un corte de luz continuo: Solo Refrigerador (150 W) dura ~30 horas (1,3 días); Modo Esencial (225 W: refrigerador + Wi-Fi + luces LED) dura ~20 horas; Home Office (400 W: esencial + notebook + monitor) dura ~11 h 15 m; Casa Activa (690 W: todo lo anterior + Smart TV + microondas prom.) dura ~6 h 31 m. Con 2, 3 o 4 módulos la autonomía se multiplica proporcionalmente (hasta más de 4 días en modo esencial).",
    sourceRoute: "/tecnologias",
    keywords: [
      "cuanto dura",
      "cuantas horas",
      "autonomia",
      "red caida",
      "corte de luz",
      "sin luz",
      "bateria",
      "luna2000",
      "modulos",
      "refrigerador",
      "home office",
      "simulador",
    ],
  },
  {
    slug: "tecnologias-simulador-paneles-cargas",
    category: "tecnologias",
    title: "Qué electrodomésticos soportan los paneles solares (verano vs. invierno)",
    content:
      "En el simulador de paneles de /tecnologias puedes probar en vivo cuántos electrodomésticos simultáneos soporta tu techo según la cantidad de paneles y la estación del año. Cada panel de 585 W+ (o 625 W+) entrega su máxima potencia instantánea en verano (6,5 horas sol pico, ~3,8 kWh/día base) y cerca de un 46 % de potencia pico en invierno (3,0 horas sol pico, ~1,75 kWh/día base). Cargas de referencia: Router Wi-Fi (15 W), Celular (20 W), Luces LED (60 W), Notebook (65 W), TV LED (90 W), Refrigerador (150 W), Lavadora (500 W), Microondas (800 W), Aire Acondicionado (1.000 W), Secador de pelo (1.500 W), Secadora de ropa (2.200 W) y Cargador rápido auto eléctrico (7.000 W). En invierno o picos altos, el sistema Híbrido respalda con baterías y red.",
    sourceRoute: "/tecnologias",
    keywords: [
      "cuanto soportan",
      "electrodomesticos",
      "aire acondicionado",
      "lavadora",
      "secadora",
      "microondas",
      "auto electrico",
      "cargador",
      "invierno",
      "verano",
      "potencia",
      "simulador",
    ],
  },
  {
    slug: "tramites-net-billing-te4-sec",
    category: "tramites",
    title: "Trámite Net Billing, certificación SEC TE4 y medidor bidireccional",
    content:
      "En Panelios nos encargamos llave en mano de todo el trámite legal y eléctrico ante la SEC (declaración TE4 firmada por instalador autorizado) y ante tu distribuidora eléctrica (Enel, CGE, Chilquinta, etc.) para la conexión bajo la Ley de Generación Distribuida / Net Billing (Ley 21.118) y el cambio a medidor bidireccional. No tienes que hacer trámites engorrosos por tu cuenta.",
    sourceRoute: "/soluciones/on-grid",
    keywords: [
      "net billing",
      "te4",
      "sec",
      "tramite",
      "permiso",
      "medidor bidireccional",
      "ley 21118",
      "distribuidora",
      "enel",
      "cge",
    ],
  },
  {
    slug: "documentos-instalacion-netbilling",
    category: "tramites",
    title: "Documentos necesarios del cliente para iniciar la instalación y Net Billing",
    content:
      "Para gestionar la conexión Net Billing ante la distribuidora y la SEC se requieren 5 documentos simples: 1) Cédula de identidad vigente por ambas caras, 2) Última boleta eléctrica de la propiedad, 3) Certificado de dominio vigente (o contrato de arriendo/comodato o autorización del propietario si eres arrendatario), 4) Poder simple o mandato de representación para que Panelios haga los trámites por ti, y 5) Contrato de conexión Net Billing firmado.",
    sourceRoute: "/cotizador",
    keywords: [
      "documentos",
      "papeles",
      "requisitos",
      "arrendatario",
      "arriendo",
      "propietario",
      "cedula",
      "boleta",
      "poder simple",
      "dominio",
    ],
  },
  {
    slug: "proceso-instalacion-etapas",
    category: "tramites",
    title: "Cómo es el proceso paso a paso y cuánto tarda la instalación",
    content:
      "El proceso tiene 4 etapas claras: 1) Cotización online en minutos según tu boleta y techo. 2) Visita técnica en tu domicilio para revisar techumbre, tablero eléctrico, orientación y sombras, entregando el diseño definitivo. 3) Instalación limpia en tu techo (generalmente toma entre 1 y 3 días hábiles según el tamaño del sistema). 4) Puesta en marcha, configuración de la app de monitoreo y tramitación TE4 / Net Billing.",
    sourceRoute: "/soluciones/hibrido",
    keywords: [
      "proceso",
      "pasos",
      "cuanto demora",
      "cuanto tarda",
      "dias",
      "visita tecnica",
      "instalacion",
      "como contratar",
    ],
  },
  {
    slug: "garantias-panelios-vida-util",
    category: "garantias",
    title: "Garantía de Panelios (5 años) y vida útil de los equipos",
    content:
      "Panelios entrega una garantía integral de empresa de 5 años sobre la instalación y respaldo técnico. Además, los equipos instalados cuentan con larga vida útil: paneles solares Tier-1 con más de 25–30 años de generación proyectada, inversores diseñados para larga operación continua y baterías LiFePO4 de alta durabilidad sobre 6.000 ciclos.",
    sourceRoute: "/postventa",
    keywords: [
      "garantia",
      "garantias",
      "cuantos anos",
      "respaldo",
      "vida util",
      "falla",
      "durabilidad",
    ],
  },
  {
    slug: "postventa-mantencion-precios",
    category: "postventa",
    title: "Servicio de Postventa, mantención preventiva y visita técnica",
    content:
      "En Panelios acompañamos tu sistema año tras año. Recomendamos una mantención preventiva completa una vez al año (dura 3 a 4 horas e incluye revisión de conexionado y anclajes, mediciones eléctricas de potencia y limpieza técnica profesional de paneles con agua tratada). Sus tarifas son: $100.000 CLP (1 a 8 paneles), $135.000 CLP (9 a 14 paneles) o $170.000 CLP (15 a 20 paneles). También ofrecemos Visita de Revisión Técnica de diagnóstico en domicilio por $15.000 CLP (costo de traslado). Los clientes con instalación cerrada acceden a su portal en /postventa con su número de venta (PNL-XXXXXX).",
    sourceRoute: "/postventa",
    keywords: [
      "postventa",
      "mantencion",
      "limpieza",
      "cuanto cuesta mantencion",
      "visita tecnica",
      "portal",
      "pnl",
      "suciedad",
      "polvo",
    ],
  },
  {
    slug: "empresas-colegios-comercios",
    category: "empresa",
    title: "Instalaciones solares para empresas, colegios y comercios",
    content:
      "Además de viviendas residenciales, en Panelios diseñamos e instalamos proyectos solares a medida para empresas, colegios, oficinas, strip centers, bodegas y todo tipo de negocios en Chile. Para proyectos comerciales o institucionales evaluamos tu perfil de consumo horario, empalme (monofásico o trifásico) y superficie disponible mediante atención directa con nuestro equipo de ingeniería por WhatsApp o correo.",
    sourceRoute: "/nosotros",
    keywords: [
      "empresa",
      "empresas",
      "colegio",
      "colegios",
      "negocio",
      "comercio",
      "oficina",
      "pyme",
      "trifasico",
      "industrial",
    ],
  },
  {
    slug: "cobertura-comunas-contacto",
    category: "cobertura",
    title: "Cobertura geográfica, distribuidoras y canales de contacto Panelios",
    content: `Atendemos las 37 comunas del Gran Santiago y proyectos urbanos y rurales, trabajando con tarifas de Enel, CGE, Chilquinta, EEPA, CEC y otras distribuidoras eléctricas. Puedes contactarnos por WhatsApp o teléfono al ${FOOTER_CONTACT.phoneDisplay}, por correo a ${FOOTER_CONTACT.email}, en horario de ${FOOTER_CONTACT.schedule}. También puedes cotizar gratis 24/7 en panelios.cl/cotizador.`,
    sourceRoute: "/cotizador",
    keywords: [
      "cobertura",
      "comunas",
      "donde instalan",
      "santiago",
      "regiones",
      "telefono",
      "whatsapp",
      "correo",
      "email",
      "horario",
      "contacto",
    ],
  },
  // Sumar automáticamente las FAQs oficiales de Financiamiento y Postventa
  ...FINANCIAMIENTO_FAQS.map((faq) => ({
    slug: `faq-${faq.id}`,
    category: "financiamiento" as const,
    title: faq.question,
    content: faq.answer,
    sourceRoute: "/financiamiento#preguntas-financiamiento",
    keywords: ["faq", "financiamiento", "cuotas", "transferencia", "pie"],
  })),
  ...POSTVENTA_FAQS.map((faq) => ({
    slug: `faq-${faq.id}`,
    category: "postventa" as const,
    title: faq.question,
    content: faq.answer,
    sourceRoute: "/postventa#preguntas-postventa",
    keywords: ["faq", "postventa", "mantencion", "visita", "numero de venta"],
  })),
];

export const ASSISTANT_KNOWLEDGE_CHUNKS: readonly AssistantKnowledgeChunk[] =
  BASE_KNOWLEDGE_CHUNKS;

/**
 * Hash determinista isomórfico (sin dependencias Node) del contenido de un chunk
 * para re-indexar en Supabase únicamente los registros que realmente cambiaron.
 */
export function computeKnowledgeChunkHash(
  chunk: Pick<
    AssistantKnowledgeChunk,
    "slug" | "category" | "title" | "content" | "sourceRoute" | "keywords"
  >,
): string {
  const payload = JSON.stringify({
    slug: chunk.slug,
    category: chunk.category,
    title: chunk.title,
    content: chunk.content,
    sourceRoute: chunk.sourceRoute,
    keywords: chunk.keywords,
  });
  let h1 = 0xdeadbeef ^ payload.length;
  let h2 = 0x41c6ce57 ^ payload.length;
  for (let i = 0; i < payload.length; i++) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, "0")}${(h1 >>> 0).toString(16).padStart(8, "0")}`;
}

const SPANISH_STOPWORDS = new Set([
  "de",
  "la",
  "que",
  "el",
  "en",
  "y",
  "a",
  "los",
  "del",
  "se",
  "las",
  "por",
  "un",
  "para",
  "con",
  "no",
  "una",
  "su",
  "al",
  "lo",
  "como",
  "mas",
  "pero",
  "sus",
  "le",
  "ya",
  "o",
  "si",
  "porque",
  "esta",
  "son",
  "entre",
  "cuando",
  "muy",
  "sin",
  "sobre",
  "tambien",
  "me",
  "hasta",
  "hay",
  "donde",
  "quien",
  "desde",
  "todo",
  "nos",
  "durante",
  "todos",
  "uno",
  "les",
  "ni",
  "contra",
  "otros",
  "ese",
  "eso",
  "ante",
  "ellos",
  "e",
  "esto",
  "mi",
  "mis",
  "tu",
  "tus",
  "hola",
  "buenas",
  "quiero",
  "saber",
  "puedo",
  "puede",
  "tienen",
  "tiene",
]);

const CHILEAN_SYNONYMS: Readonly<Record<string, readonly string[]>> = {
  temblor: ["sismo", "terremoto", "antisismico", "nch433"],
  terremoto: ["sismo", "antisismico", "nch433"],
  apagon: ["corte", "luz", "respaldo", "hibrido", "bateria"],
  corte: ["respaldo", "hibrido", "bateria", "apagon"],
  boleta: ["cuenta", "luz", "ahorro", "net", "billing"],
  cuenta: ["boleta", "luz", "ahorro"],
  precio: ["financiamiento", "cuotas", "valor", "descuento"],
  valor: ["financiamiento", "cuotas", "precio"],
  pagar: ["financiamiento", "cuotas", "transferencia", "tarjeta"],
  lucas: ["precio", "cuotas", "boleta"],
  arriendo: ["arrendatario", "documentos", "propietario"],
  papeles: ["documentos", "requisitos", "tramite"],
  lluvia: ["invierno", "goteras", "impermeabilidad", "hibrido"],
  limpiar: ["limpieza", "mantencion", "postventa"],
  colegio: ["empresas", "comercio", "negocio"],
  pyme: ["empresas", "comercio", "negocio"],
  neto: ["pago", "neto", "presupuesto", "extra", "cuota", "ahorro"],
  presupuesto: ["pago", "neto", "extra", "cuota"],
  dura: ["cuanto", "dura", "horas", "autonomia", "bateria", "luna2000"],
  duracion: ["cuanto", "dura", "horas", "autonomia", "bateria"],
  aguanta: ["cuanto", "dura", "horas", "autonomia", "soportan", "bateria"],
  horas: ["cuantas", "horas", "autonomia", "bateria", "red", "caida"],
  soportan: ["cuanto", "soportan", "electrodomesticos", "paneles", "potencia"],
  soporta: ["cuanto", "soportan", "electrodomesticos", "paneles", "potencia"],
  aire: ["aire", "acondicionado", "electrodomesticos", "soportan"],
  refri: ["refrigerador", "bateria", "autonomia", "electrodomesticos"],
  refrigerador: ["refrigerador", "bateria", "autonomia", "electrodomesticos"],
  simulador: ["simulador", "tecnologias", "bateria", "paneles"],
};

export function normalizeSpanishText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeQuery(query: string): string[] {
  const baseTokens = normalizeSpanishText(query)
    .split(" ")
    .filter((tok) => tok.length >= 2 && !SPANISH_STOPWORDS.has(tok));

  const expanded = new Set<string>(baseTokens);
  for (const tok of baseTokens) {
    const syns = CHILEAN_SYNONYMS[tok];
    if (syns) {
      for (const s of syns) expanded.add(s);
    }
  }
  return Array.from(expanded);
}

/**
 * Respaldo léxico local (0 ms, sin red) con expansión de sinónimos chilenos.
 * Se usa automáticamente si Supabase pgvector o el embedding de Cloudflare no están disponibles.
 */
export function searchLocalKnowledgeChunks(
  query: string,
  limit = 4,
): RetrievedKnowledgeChunk[] {
  const safeLimit = Math.max(1, Math.min(limit, 8));
  const tokens = tokenizeQuery(query);
  if (tokens.length === 0) {
    return ASSISTANT_KNOWLEDGE_CHUNKS.slice(0, safeLimit).map((chunk) => ({
      ...chunk,
      similarity: 0.35,
    }));
  }

  const scored = ASSISTANT_KNOWLEDGE_CHUNKS.map((chunk) => {
    const titleNorm = normalizeSpanishText(chunk.title);
    const contentNorm = normalizeSpanishText(chunk.content);
    const keywordsNorm = normalizeSpanishText(chunk.keywords.join(" "));

    let weightedHits = 0;
    for (const token of tokens) {
      if (keywordsNorm.includes(token)) {
        weightedHits += 2.2;
      } else if (titleNorm.includes(token)) {
        weightedHits += 1.8;
      } else if (contentNorm.includes(token)) {
        weightedHits += 1.0;
      }
    }

    const maxPossible = tokens.length * 2.2;
    const rawScore = maxPossible > 0 ? weightedHits / maxPossible : 0;
    // Escala calibrada entre 0 y 0.96 para mantener coherencia con similitud coseno
    const similarity = Math.min(0.96, Math.round(rawScore * 115) / 100);
    return { ...chunk, similarity };
  });

  return scored
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, safeLimit);
}
