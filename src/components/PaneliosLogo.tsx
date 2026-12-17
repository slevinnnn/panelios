import React from "react";

export interface PaneliosLogoProps {
  width?: number;
  height?: number;
  className?: string;
}

export function PaneliosLogo({
  width = 38,
  height = 24,
  className,
}: PaneliosLogoProps) {
  return (
    <svg
      width={width}
      height={height}
      viewBox="0 0 120 74"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      {/* 7 Geometric Faceted Helios Crown Rays */}
      <polygon points="56,36 53,12 60,2 67,12 64,36" />
      <polygon points="48,38 34,19 37,8 48,14 53,36" />
      <polygon points="72,38 86,19 83,8 72,14 67,36" />
      <polygon points="42,43 20,31 19,21 31,22 46,39" />
      <polygon points="78,43 100,31 101,21 89,22 74,39" />
      <polygon points="39,50 11,48 18,40 40,45" />
      <polygon points="81,50 109,48 102,40 80,45" />
      {/* 4 Horizontal Solar Panel Bar Segments */}
      <polygon points="8,55 34,55 30,70 2,70" />
      <polygon points="38,55 58,55 58,70 34,70" />
      <polygon points="62,55 82,55 86,70 62,70" />
      <polygon points="86,55 112,55 118,70 90,70" />
    </svg>
  );
}
