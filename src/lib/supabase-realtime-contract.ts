export const CRM_REALTIME_TOPIC = "panelios-crm-events" as const;

export type CrmRealtimeEventType =
  | "quote_created"
  | "quote_updated"
  | "maintenance_created"
  | "maintenance_updated";

/**
 * Evento liviano sin datos personales (cero PII) emitido vía Supabase Realtime Broadcast.
 * Al recibirlo, el panel autenticado `/administrador` recarga los registros usando su cookie HttpOnly.
 */
export interface CrmRealtimeEvent {
  readonly type: CrmRealtimeEventType;
  readonly resourceId: string;
  readonly at: string;
}

export type CrmRealtimeConnectionState =
  | "connecting"
  | "connected"
  | "fallback";
