import { PaneliosLogo } from "@/components/PaneliosLogo";

export interface PaneliosLoadingMarkProps {
  readonly label?: string;
}

export function PaneliosLoadingMark({
  label = "Cargando página",
}: PaneliosLoadingMarkProps) {
  return (
    <div
      className="sw-loading-mark"
      role="status"
      aria-live="polite"
      aria-label={label}
    >
      <div className="sw-loading-emblem" aria-hidden="true">
        <span className="sw-loading-ring" />
        <PaneliosLogo width={56} height={35} className="sw-loading-logo" />
      </div>
      <span className="sw-loading-sr">{label}</span>
    </div>
  );
}
