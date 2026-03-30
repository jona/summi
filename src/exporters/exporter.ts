import type { Exporter } from "../types.js";

const exporters = new Map<string, () => Exporter>();

export function registerExporter(name: string, factory: () => Exporter): void {
  exporters.set(name, factory);
}

export function getExporter(name: string): Exporter {
  const factory = exporters.get(name);
  if (!factory) {
    const available = [...exporters.keys()].join(", ");
    throw new Error(`Unknown exporter: "${name}". Available: ${available}`);
  }
  return factory();
}

export function listExporters(): string[] {
  return [...exporters.keys()];
}
