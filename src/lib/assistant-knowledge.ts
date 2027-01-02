import { FINANCIAMIENTO_FAQS } from "@/lib/financiamiento-data";
import { FOOTER_CONTACT } from "@/lib/footer-data";
import {
  POSTVENTA_FAQS,
  POSTVENTA_SERVICE_COMPARISON,
} from "@/lib/postventa-data";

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

const PREVENTIVA_SERVICE = POSTVENTA_SERVICE_COMPARISON[0];
const VISITA_TECNICA_SERVICE = POSTVENTA_SERVICE_COMPARISON[1];

const BASE_KNOWLEDGE_CHUNKS: readonly AssistantKnowledgeChunk[] = [
  {
    slug: "empresa-panelios-proposito",
    category: "empresa",
    title: "Quiénes somos en Panelios",
    content:
      "Panelios nació en Santiago de Chile para impulsar la transición hacia energías limpias desde cada techo. Diseñamos e instalamos sistemas solares eficientes con ingeniería certificada, estética arquitectónica coplanar (sin cables a la vista) y acompañamiento postventa cercano y continuo. Realizamos instalaciones residenciales (casas) y también proyectos para empresas, colegios y todo tipo de negocios o comercios que requieran energía solar a su medida.",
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
    slug: "por-que-elegir-panelios-competencia",
    category: "empresa",
    title: "Por qué elegir Panelios frente a instaladoras más baratas",
    content:
      "Cuando una cotización solar es más barata, el recorte suele estar en fijaciones genéricas, sellado deficiente, falta de trámites o abandono después de instalar. En Panelios el valor incluye: 1) Postventa cercana y real: nos preocupamos mucho por cada cliente una vez completada la instalación y estamos siempre disponibles para responder cualquier duda, inquietud o alerta. 2) Ingeniería antisísmica certificada bajo norma chilena NCh 433 con anclaje directo a la estructura portante y sello impermeable EPDM bicapa (cero goteras). 3) Equipos Tier-1 (vida útil 25–30+ años) e inversores/baterías Huawei LiFePO4. 4) Montaje estético coplanar sin cables a la vista. 5) Trámite SEC TE4 y Net Billing llave en mano más garantía integral de empresa de 5 años.",
    sourceRoute: "/nosotros",
    keywords: [
      "competencia",
      "mas barato",
      "mas baratos",
      "otra empresa",
      "otras empresas",
      "por que elegir",
      "por que panelios",
      "diferencia",
      "caro",
      "precio",
      "postventa",
      "calidad",
      "confianza",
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
      "invierno",
      "creditos",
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
      "se corta la luz",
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
    slug: "cuando-no-conviene-off-grid-ciudad",
    category: "soluciones",
    title: "Cuándo NO conviene un sistema Off-Grid en ciudad con red eléctrica",
    content:
      "Si tu casa está en ciudad y ya tiene conexión a la red eléctrica (Enel, CGE, Chilquinta), normalmente NO conviene instalar un sistema Off-Grid para desconectarte 100 %. Al cortar el empalme pierdes el respaldo de la red en días nublados de invierno y tendrías que pagar un banco de baterías mucho más grande y costoso. En viviendas urbanas con red siempre conviene On-Grid (máximo ahorro con Net Billing) o Híbrido (ahorro con Net Billing + respaldo automático con batería ante cortes de luz). Off-Grid se recomienda para parcelas o zonas sin acceso a red eléctrica.",
    sourceRoute: "/soluciones",
    keywords: [
      "off-grid",
      "offgrid",
      "ciudad",
      "providencia",
      "santiago",
      "enel",
      "cge",
      "cortar el cable",
      "desconectarme",
      "desconectar",
      "conviene off-grid",
      "no quiero pagarle a enel",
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
      "plusvalia",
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
    title: "Ingeniería antisísmica sobre tu techo (norma chilena NCh 433 y sello sin goteras)",
    content:
      "En Panelios protegemos tu inversión con anclaje antisísmico fijado directamente a la estructura portante de la casa (cerchas o vigas estructurales, nunca solo a la teja o plancha superficial), usando rieles de aluminio anodizado y pernería de acero inoxidable. Además, por normativa chilena NCh 433 las viviendas están diseñadas estructuralmente para soportar hasta 100 kg extras por metro cuadrado (mientras un arreglo solar bien distribuido agrega apenas ~15 a 20 kg/m²). Cada punto de fijación lleva sello hermético EPDM bicapa 100 % impermeable para asegurar cero goteras ante lluvias intensas, incluyendo techos de teja chilena. Con total honestidad: no podemos garantizar que un panel no pueda romperse ante un terremoto extremo (por ejemplo si cae un objeto sobre él), pero sí garantizamos que los paneles y su estructura no se caerán ni saldrán volando del techo.",
    sourceRoute: "/#resiliencia",
    keywords: [
      "sismo",
      "terremoto",
      "antisismico",
      "nch433",
      "nch 433",
      "100 kg",
      "100kg",
      "peso",
      "temblor",
      "viento",
      "lluvia",
      "goteras",
      "epdm",
      "impermeable",
      "filtraciones",
      "teja chilena",
      "rompan",
      "caigan",
      "vuelen",
      "anclaje",
      "estructura",
    ],
  },
  {
    slug: "techos-compatibles-pizarreno",
    category: "tecnologias",
    title: "Tipos de techo compatibles (teja chilena, cemento, zinc, losa, Pizarreño y sombras)",
    content:
      "Instalamos en prácticamente todos los techos residenciales de Chile: teja chilena de arcilla, teja de cemento, zinc metálico, teja asfáltica (shingle) y losa plana de hormigón. En techos de fibrocemento antiguo (tipo Pizarreño) NO confirmamos la instalación sin una evaluación técnica previa en terreno para verificar el estado estructural y la seguridad del anclaje. En la visita técnica también evaluamos orientación y sombras de árboles o muros cercanos para diseñar la mejor distribución de paneles.",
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
      "sombras",
      "arboles",
      "gotera",
    ],
  },
  {
    slug: "dimensionamiento-tamano-casa-personas-sin-boleta",
    category: "soluciones",
    title: "Cómo dimensionamos según tamaño de casa, personas o casa nueva sin boleta",
    content:
      "La cantidad de paneles solares que necesita tu hogar no se define solo por los metros cuadrados de la casa ni por cuántas personas viven en ella, sino principalmente por tu consumo eléctrico mensual (en pesos de tu boleta o en kWh/mes) y los equipos de alto consumo que usas (aire acondicionado, calefacción eléctrica, piscina temperada o cargador de auto eléctrico). Si te estás cambiando a una casa nueva y todavía no tienes boleta de luz, igualmente podemos avanzar: hacemos una estimación inicial según tus electrodomésticos principales y cantidad de personas (puedes apoyarte en el simulador de /tecnologias o ingresar un monto referencial en /cotizador) y luego nuestro equipo especialista define el tamaño exacto contigo por WhatsApp, tarjeta de contacto y visita técnica en terreno.",
    sourceRoute: "/cotizador",
    keywords: [
      "tamano",
      "metros cuadrados",
      "m2",
      "grande",
      "personas",
      "familia",
      "casa nueva",
      "sin boleta",
      "aun no tengo boleta",
      "chicureo",
      "piscina",
      "calefaccion electrica",
      "cuantos paneles",
      "dimensionar",
    ],
  },
  {
    slug: "techo-pequeno-orientacion-espacio",
    category: "tecnologias",
    title: "Techos pequeños, dos aguas y orientación (poniente, oriente, norte)",
    content:
      "Si tu techo es pequeño, de dos aguas o mira hacia el poniente u oriente, en muchos casos igual es totalmente viable instalar. En Panelios trabajamos con paneles monocristalinos Tier-1 de alta potencia (585 W a 625 W+), que generan mucha más energía usando menos superficie útil (aprox. 2,6 m² por panel). En la visita técnica en terreno medimos exactamente tu cubierta, orientación, inclinación y sombras para diseñar la ubicación más eficiente y estética.",
    sourceRoute: "/tecnologias",
    keywords: [
      "techo pequeno",
      "techo chico",
      "poco espacio",
      "caben",
      "dos aguas",
      "orientacion",
      "poniente",
      "oriente",
      "norte",
      "sur",
      "superficie",
      "espacio",
    ],
  },
  {
    slug: "parcela-red-inestable-viento-lluvia",
    category: "soluciones",
    title: "Zonas con viento fuerte, lluvias intensas, red inestable o continuidad crítica",
    content:
      "Si vives en una parcela o sector periurbano (como Calera de Tango, Pirque, Chicureo, Cajón del Maipo o Lo Barnechea) donde SÍ llega la red eléctrica pero se corta seguido o es inestable, NO necesitas un sistema Off-Grid: la solución recomendada es Híbrido, porque aprovecha la red con Net Billing y ante cualquier corte por temporal conmuta automáticamente a la batería LiFePO4 en 0,01 segundos (10 ms), protegiendo teletrabajo crítico, internet o equipos médicos domiciliarios sin interrupción. Además, frente a vientos fuertes y lluvias intensas, nuestro anclaje antisísmico NCh 433 fijado directo a la estructura portante y sellado con EPDM bicapa 100 % impermeable protege contra desprendimientos y asegura cero goteras.",
    sourceRoute: "/soluciones/hibrido",
    keywords: [
      "viento",
      "vientos fuertes",
      "temporal",
      "temporales",
      "lluvias fuertes",
      "red inestable",
      "inestable",
      "baja el voltaje",
      "se corta cada semana",
      "continuidad",
      "teletrabajo",
      "medico",
      "oxigeno",
      "concentrador",
      "calera de tango",
      "cajon del maipo",
      "lo barnechea",
      "hibrido",
    ],
  },
  {
    slug: "financiamiento-opciones-pago",
    category: "financiamiento",
    title: "Opciones de financiamiento y formas de pago en Panelios",
    content:
      "Ofrecemos 3 formas de pago flexibles: 1) Tarjeta de crédito Banco Santander o Banco Itaú: 12, 24, 36 o hasta 48 cuotas sin interés (0 % interés en CLP). 2) Tarjetas de crédito de otros bancos en Chile (Banco de Chile, BCI, BancoEstado, Scotiabank, Falabella, etc.): 6, 12, 18 o hasta 24 cuotas sin interés. En ambas opciones con tarjeta puedes dar un pie inicial por transferencia (10 % a 50 %) para bajar tu cuota mensual o ajustarlo al cupo disponible de tu tarjeta. 3) Transferencia bancaria 75/25 con 10 % de descuento directo: pagas 75 % al iniciar la instalación y 25 % al finalizarla.",
    sourceRoute: "/financiamiento",
    keywords: [
      "financiamiento",
      "cuotas",
      "sin interes",
      "santander",
      "itau",
      "banco de chile",
      "bci",
      "otros bancos",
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
      "En el simulador de paneles de /tecnologias puedes probar en vivo cuántos electrodomésticos simultáneos soporta tu techo según la cantidad de paneles y la estación del año. Cada panel de 585 W+ (o 625 W+) entrega su máxima potencia instantánea en verano (6,5 horas sol pico, ~3,8 kWh/día base) y cerca de un 46 % de potencia pico en invierno (3,0 horas sol pico, ~1,75 kWh/día base). Cargas de referencia: Router Wi-Fi (15 W), Celular (20 W), Luces LED (60 W), Notebook (65 W), TV LED (90 W), Refrigerador (150 W), Lavadora (500 W), Microondas (800 W), Aire Acondicionado (1.000 W), Secador de pelo (1.500 W), Secadora de ropa (2.200 W) y Cargador rápido auto eléctrico (7.000 W). En invierno, los créditos de Net Billing acumulados en verano compensan la menor radiación, y el sistema Híbrido respalda además con baterías y red.",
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
      "nublado",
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
    slug: "postventa-mantencion-anual",
    category: "postventa",
    title: "Mantención Preventiva Completa Anual y tarifas exactas por tramos de paneles",
    content: `${PREVENTIVA_SERVICE.title} (${PREVENTIVA_SERVICE.duration}): ${PREVENTIVA_SERVICE.summary} Incluye: ${PREVENTIVA_SERVICE.points.join(" ")} Recomendamos hacerla 1 vez al año en Santiago por el polvo y la contaminación (se lavan con cepillos suaves y agua tratada). ${PREVENTIVA_SERVICE.priceNote} Los clientes acceden a su portal en /postventa con su número de venta (PNL-XXXXXX).`,
    sourceRoute: "/postventa",
    keywords: [
      "postventa",
      "mantencion",
      "mantencion anual",
      "limpieza",
      "limpiar",
      "polvo",
      "suciedad",
      "cuanto cuesta mantencion",
      "tramos",
      "100.000",
      "135.000",
      "170.000",
      "agua tratada",
    ],
  },
  {
    slug: "postventa-visita-revision-tecnica",
    category: "postventa",
    title: "Visita de Revisión Técnica ($15.000 CLP) para alertas, app sin datos o fallas puntuales",
    content: `${VISITA_TECNICA_SERVICE.title} (${VISITA_TECNICA_SERVICE.duration}): ${VISITA_TECNICA_SERVICE.summary} Incluye: ${VISITA_TECNICA_SERVICE.points.join(" ")} Valor: ${VISITA_TECNICA_SERVICE.priceNote} Si tu app dejó de mostrar datos, ves una alerta en el inversor o notas una falla puntual, NO necesitas contratar la mantención anual completa primero: contáctanos por WhatsApp o correo para orientarte y, si se requiere diagnóstico en terreno, coordinamos esta visita técnica de $15.000 CLP. También puedes ingresar al portal /postventa con tu código PNL-XXXXXX.`,
    sourceRoute: "/postventa",
    keywords: [
      "visita de revision",
      "revision tecnica",
      "visita tecnica",
      "15.000",
      "app",
      "dejo de mostrar",
      "no reporta",
      "alerta",
      "falla",
      "problema",
      "diagnostico",
      "soporte",
      "pnl",
      "postventa",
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
    slug: "limites-cobertura-chat-asesor",
    category: "contacto",
    title: "Qué temas requieren validación directa con ingeniería o área comercial (fuera del chat)",
    content:
      "Algunos temas específicos no están cargados en este asistente automático y requieren validación directa con nuestro equipo comercial o de ingeniería: 1) Condiciones comerciales corporativas/B2B especiales (como factura a 60 días, leasing u órdenes de compra institucionales). 2) Subsidios estatales específicos o beneficios tributarios (en Panelios no damos asesoría tributaria; eso debe revisarlo el contador de tu institución y nuestro equipo comercial te apoya con los antecedentes del proyecto). 3) Especificaciones detalladas de hoja de datos de fabricante (como voltaje máximo MPPT, coeficiente de temperatura exacto o curvas técnicas). Ante estas consultas, confirma honestamente que no cuentas con ese dato exacto en el chat y deriva al equipo por WhatsApp, correo (cotizaciones@panelios.cl) o la tarjeta de contacto, sin inventar cifras ni proponer días u horarios cerrados de llamada.",
    sourceRoute: "/nosotros",
    keywords: [
      "leasing",
      "factura",
      "60 dias",
      "subsidio",
      "estado",
      "tributario",
      "impuestos",
      "ley",
      "mppt",
      "voltaje",
      "coeficiente",
      "temperatura",
      "ficha tecnica",
      "datasheet",
      "agendar",
    ],
  },
  {
    slug: "cobertura-comunas-contacto",
    category: "cobertura",
    title: "Cobertura geográfica, regiones, distribuidoras y canales de contacto Panelios",
    content: `Realizamos instalaciones residenciales principalmente en la Región Metropolitana (las 37 comunas del Gran Santiago y sectores rurales de la RM como Pirque, Colina, Buin o Calera de Tango), trabajando con tarifas de Enel, CGE, Chilquinta, EEPA, CEC y otras distribuidoras. Para proyectos en otras regiones fuera de la RM (como Región de Valparaíso, O'Higgins u otras) evaluamos factibilidad caso a caso directamente por WhatsApp según el tamaño del proyecto. Puedes contactarnos por WhatsApp o teléfono al ${FOOTER_CONTACT.phoneDisplay}, por correo a ${FOOTER_CONTACT.email}, en horario de ${FOOTER_CONTACT.schedule}, o cotizar gratis 24/7 en panelios.cl/cotizador.`,
    sourceRoute: "/cotizador",
    keywords: [
      "cobertura",
      "comunas",
      "donde instalan",
      "santiago",
      "region metropolitana",
      "regiones",
      "vina del mar",
      "valparaiso",
      "rancagua",
      "fuera de santiago",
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

export function computeKnowledgeCatalogSignature(): string {
  const summary = ASSISTANT_KNOWLEDGE_CHUNKS.map(
    (c) => `${c.slug}:${computeKnowledgeChunkHash(c)}`,
  ).join("|");
  return computeKnowledgeChunkHash({
    slug: "_catalog",
    category: "empresa",
    title: "catalog",
    content: summary,
    sourceRoute: "/",
    keywords: [],
  });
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
  temblor: ["sismo", "terremoto", "antisismico", "nch433", "estructura"],
  terremoto: ["sismo", "antisismico", "nch433", "100", "estructura", "rompan"],
  sismo: ["antisismico", "nch433", "estructura", "100", "rompan", "caigan"],
  rompan: ["sismo", "terremoto", "antisismico", "nch433", "caigan"],
  rompa: ["sismo", "terremoto", "antisismico", "nch433", "caigan"],
  vuelen: ["sismo", "antisismico", "nch433", "anclaje", "caigan"],
  caigan: ["sismo", "antisismico", "nch433", "anclaje"],
  goteras: ["epdm", "impermeable", "lluvia", "teja", "anclaje", "antisismico"],
  gotera: ["epdm", "impermeable", "lluvia", "teja", "anclaje", "antisismico"],
  filtraciones: ["goteras", "epdm", "impermeable", "lluvia"],
  competencia: ["baratos", "elegir", "panelios", "postventa", "calidad"],
  barato: ["competencia", "elegir", "panelios", "postventa", "calidad"],
  barata: ["competencia", "elegir", "panelios", "postventa", "calidad"],
  baratos: ["competencia", "elegir", "panelios", "postventa", "calidad"],
  apagon: ["corte", "luz", "respaldo", "hibrido", "bateria"],
  corte: ["respaldo", "hibrido", "bateria", "apagon"],
  corta: ["corte", "respaldo", "hibrido", "bateria", "apagon"],
  boleta: ["cuenta", "luz", "ahorro", "net", "billing"],
  cuenta: ["boleta", "luz", "ahorro"],
  precio: ["financiamiento", "cuotas", "valor", "descuento"],
  valor: ["financiamiento", "cuotas", "precio"],
  pagar: ["financiamiento", "cuotas", "transferencia", "tarjeta"],
  lucas: ["precio", "cuotas", "boleta", "cuenta"],
  luca: ["precio", "cuotas", "boleta", "cuenta"],
  arriendo: ["arrendatario", "documentos", "propietario"],
  papeles: ["documentos", "requisitos", "tramite"],
  lluvia: ["invierno", "goteras", "epdm", "impermeable", "hibrido"],
  invierno: ["invierno", "nublado", "net", "billing", "hibrido", "simulador"],
  limpiar: ["limpieza", "mantencion", "postventa", "polvo"],
  polvo: ["limpieza", "mantencion", "postventa", "agua"],
  falla: ["visita", "revision", "tecnica", "alerta", "app", "postventa", "diagnostico"],
  alerta: ["visita", "revision", "tecnica", "app", "postventa", "diagnostico"],
  app: ["monitoreo", "visita", "revision", "alerta", "postventa"],
  colegio: ["empresas", "comercio", "negocio", "trifasico"],
  pyme: ["empresas", "comercio", "negocio"],
  pizarreno: ["fibrocemento", "techo", "evaluacion"],
  fibrocemento: ["pizarreno", "techo", "evaluacion"],
  sombra: ["sombras", "arboles", "visita", "tecnica"],
  arboles: ["sombras", "visita", "tecnica"],
  vina: ["regiones", "valparaiso", "cobertura", "fuera"],
  valparaiso: ["regiones", "cobertura", "fuera"],
  rancagua: ["regiones", "cobertura", "fuera"],
  region: ["regiones", "cobertura", "fuera", "santiago"],
  regiones: ["cobertura", "fuera", "santiago"],
  leasing: ["factura", "subsidio", "limites", "ingenieria"],
  subsidio: ["tributario", "estado", "limites"],
  tributario: ["subsidio", "estado", "limites"],
  mppt: ["voltaje", "coeficiente", "ficha", "limites"],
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
  feos: ["estetica", "full", "black", "coplanar", "cables"],
  feo: ["estetica", "full", "black", "coplanar", "cables"],
  cables: ["estetica", "coplanar", "fachada"],
  desconectarme: ["off-grid", "ciudad", "enel", "on-grid", "hibrido"],
  viento: ["vientos", "temporal", "antisismico", "nch433", "epdm", "hibrido"],
  temporal: ["viento", "lluvia", "epdm", "hibrido", "respaldo"],
  temporales: ["viento", "lluvia", "epdm", "hibrido", "respaldo"],
  inestable: ["red", "inestable", "hibrido", "respaldo", "bateria"],
  voltaje: ["red", "inestable", "hibrido", "mppt"],
  teletrabajo: ["continuidad", "hibrido", "bateria", "0.01", "home", "office"],
  oxigeno: ["medico", "continuidad", "hibrido", "bateria", "respaldo"],
  medico: ["continuidad", "hibrido", "bateria", "respaldo"],
  chico: ["techo", "pequeno", "espacio", "dos", "aguas", "orientacion"],
  pequeno: ["techo", "espacio", "dos", "aguas", "orientacion"],
  poniente: ["orientacion", "techo", "espacio", "visita"],
  oriente: ["orientacion", "techo", "espacio", "visita"],
  m2: ["metros", "cuadrados", "tamano", "personas", "boleta", "dimensionar"],
  metros: ["m2", "tamano", "personas", "boleta", "dimensionar"],
  personas: ["familia", "tamano", "boleta", "dimensionar", "nueva"],
  familia: ["personas", "tamano", "boleta", "dimensionar"],
  nueva: ["casa", "nueva", "sin", "boleta", "electrodomesticos", "visita"],
  piscina: ["tamano", "consumo", "alto", "aire", "calefaccion"],
  calefaccion: ["tamano", "consumo", "alto", "aire", "piscina"],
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
