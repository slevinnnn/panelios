export interface FinancingHeroMetric {
  readonly id: string;
  readonly value: string;
  readonly countTarget: number;
  readonly countSuffix: string;
  readonly label: string;
}

export type PaymentPlanCardId = "transferencia" | "santander-itau" | "otros-bancos";
export type PaymentPlanIconId = "savings" | "flexible" | "downpayment";

export interface FinancingPlanCard {
  readonly id: PaymentPlanCardId;
  readonly iconId: PaymentPlanIconId;
  readonly tag: string;
  readonly featured?: boolean;
  readonly headline: string;
  readonly subheadline?: string;
  readonly highlights: readonly [string, string, string];
  readonly actionLabel: string;
}

export interface FinancingFaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

export const FINANCIAMIENTO_METADATA = {
  title: "Financiamiento | Panelios — 10 % Descuento o Hasta 48 Cuotas Sin Interés",
  description:
    "Elige la forma de pago que más te acomode: 10 % de descuento con transferencia (50 % antes y 50 % al terminar), hasta 48 cuotas sin interés con Santander o Itaú, o 24 cuotas con otros bancos.",
} as const;

export const FINANCIAMIENTO_HERO = {
  breadcrumbHome: "Inicio",
  breadcrumbCurrent: "Financiamiento",
  headline: "Financiamos tu transición solar a tu medida.",
  subtitle:
    "Elige la forma de pago que más te acomode y comienza a ahorrar desde el primer mes.",
  imageSrc: "/assets/plates/pillar-1-ahorro.jpg",
  imageAlt:
    "Techo residencial con paneles solares monocristalinos integrados bajo luz cálida",
  imageBadge: "Financiamiento residencial en CLP",
  metrics: [
    {
      id: "transferencia",
      value: "10 %",
      countTarget: 10,
      countSuffix: " %",
      label: "Descuento con transferencia",
    },
    {
      id: "santander-itau",
      value: "48",
      countTarget: 48,
      countSuffix: "",
      label: "Cuotas con convenio",
    },
    {
      id: "otros-bancos",
      value: "24",
      countTarget: 24,
      countSuffix: "",
      label: "Cuotas con otros bancos",
    },
  ] as readonly [FinancingHeroMetric, FinancingHeroMetric, FinancingHeroMetric],
} as const;

export const FINANCIAMIENTO_PLAN_CARDS: readonly [
  FinancingPlanCard,
  FinancingPlanCard,
  FinancingPlanCard,
] = [
  {
    id: "transferencia",
    iconId: "savings",
    tag: "La que más ahorra",
    headline: "10 % de descuento",
    highlights: [
      "10 % de descuento directo sobre el total de tu proyecto.",
      "Pagas el 50 % al iniciar la instalación.",
      "Pagas el 50 % restante al finalizar la instalación en tu casa.",
    ],
    actionLabel: "Simular con 10 % dcto.",
  },
  {
    id: "santander-itau",
    iconId: "flexible",
    tag: "La más flexible",
    featured: true,
    headline: "Hasta 48 cuotas sin interés",
    subheadline: "Tarjeta de crédito Banco Santander o Itaú",
    highlights: [
      "12, 24, 36 o 48 cuotas fijas en CLP con 0 % de interés.",
      "El ahorro mensual en tu cuenta de luz ayuda a pagar tus cuotas.",
      "Opcionalmente puedes abonar pie inicial para reducir aún más la cuota.",
    ],
    actionLabel: "Simular hasta 48 cuotas",
  },
  {
    id: "otros-bancos",
    iconId: "downpayment",
    tag: "Con pago inicial",
    headline: "Hasta 24 cuotas sin interés",
    subheadline: "Otros bancos + pie inicial opcional",
    highlights: [
      "Hasta 24 cuotas sin interés con tarjetas de crédito de otros bancos en Chile.",
      "Combina un pie inicial por transferencia y financia el saldo sin interés.",
      "Ideal para adaptar el monto al cupo disponible de tu tarjeta.",
    ],
    actionLabel: "Simular 24 cuotas + pie",
  },
] as const;

export const FINANCIAMIENTO_SELF_PAY = {
  sideLabel: "Autopago solar",
  headline: "Tus paneles generan el ahorro que ayuda a pagar tus cuotas.",
  body:
    "Cada mes que tu techo produce energía limpia reduces tu cuenta de luz. Ese mismo ahorro ayuda a cubrir tus cuotas para que los paneles se financien a sí mismos y luego te entreguen energía por más de 25 años.",
  secondaryBody:
    "Ajusta el pie inicial o el plazo en el simulador hasta lograr un pago mensual mínimo o incluso cero.",
  imageSrc: "/assets/postventa/monitoreo-uso.jpg",
  imageAlt:
    "Propietaria revisando el ahorro y generación solar de su hogar desde su teléfono",
} as const;

export const FINANCIAMIENTO_FAQS: readonly [
  FinancingFaqItem,
  FinancingFaqItem,
  FinancingFaqItem,
  FinancingFaqItem,
  FinancingFaqItem,
] = [
  {
    id: "fin-faq-1",
    question:
      "¿Las 48 cuotas con Banco Santander e Itaú tienen realmente 0 % de interés?",
    answer:
      "Sí. Al pagar con tarjeta de crédito emitida por Banco Santander o Banco Itaú puedes dividir tu proyecto solar en 12, 24, 36 o hasta 48 cuotas sin interés en pesos chilenos (sujeto al cupo disponible de tu tarjeta).",
  },
  {
    id: "fin-faq-2",
    question: "¿Qué opciones tengo si mi tarjeta de crédito es de otro banco?",
    answer:
      "Con tarjetas de crédito de cualquier otro banco en Chile puedes pagar en hasta 24 cuotas sin interés (6, 12, 18 o 24 cuotas) y, si lo deseas, sumar un pie inicial por transferencia para bajar tu cuota.",
  },
  {
    id: "fin-faq-3",
    question: "¿Qué pasa si el cupo de mi tarjeta no cubre el 100 % del proyecto?",
    answer:
      "Puedes usar pago mixto: abonas un pie inicial mediante transferencia electrónica (por ejemplo entre 10 % y 50 % del proyecto) y financias el saldo restante en cuotas sin interés con tu tarjeta de crédito.",
  },
  {
    id: "fin-faq-4",
    question: "¿Cómo funciona el 10 % de descuento por transferencia?",
    answer:
      "Al elegir pago por transferencia bancaria abonas el 50 % antes de iniciar la instalación y el 50 % restante una vez terminada y probada en tu vivienda, accediendo a un 10 % de descuento directo sobre el total.",
  },
  {
    id: "fin-faq-5",
    question:
      "¿De verdad el ahorro en mi cuenta de luz ayuda a pagar las cuotas?",
    answer:
      "Sí. Al generar tu propia energía solar reduces mensualmente el monto que pagas por electricidad. Ese ahorro recurrente compensa gran parte —o incluso el total— de tu cuota mensual en 48 cuotas, permitiendo que los paneles se financien a sí mismos y luego te entreguen energía limpia por décadas.",
  },
] as const;

export const FINANCIAMIENTO_LEGAL_NOTE =
  "Simulación referencial en pesos chilenos (CLP). Cuotas sin interés sujetas a cupo disponible y condiciones vigentes de tarjetas de crédito emitidas en Chile por Banco Santander, Banco Itaú u otros bancos. Descuento del 10 % válido para pago vía transferencia bancaria (50 % antes de iniciar y 50 % al finalizar la instalación).";
