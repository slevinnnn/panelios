import React from "react";
import { serializeJsonLd } from "@/lib/seo";

export interface JsonLdScriptProps {
  readonly id?: string;
  readonly data: Record<string, unknown>;
}

export function JsonLdScript({ id, data }: JsonLdScriptProps) {
  return (
    <script
      id={id}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }}
    />
  );
}
