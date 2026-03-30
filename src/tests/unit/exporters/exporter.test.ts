import { describe, it, expect, beforeEach } from "vitest";
import type { Exporter } from "../../../types.js";

// Test the registry pattern in isolation (same pattern as provider.ts)
describe("exporter registry pattern", () => {
  let exporters: Map<string, () => Exporter>;

  function registerExporter(name: string, factory: () => Exporter) {
    exporters.set(name, factory);
  }

  function getExporter(name: string): Exporter {
    const factory = exporters.get(name);
    if (!factory) {
      const available = [...exporters.keys()].join(", ");
      throw new Error(`Unknown exporter: "${name}". Available: ${available}`);
    }
    return factory();
  }

  function listExporters(): string[] {
    return [...exporters.keys()];
  }

  beforeEach(() => {
    exporters = new Map();
  });

  const mockExporter: Exporter = {
    name: "json",
    initialize: async () => {},
    export: async () => ({ status: "exported" as const, title: "test" }),
  };

  it("registers and retrieves an exporter", () => {
    registerExporter("json", () => mockExporter);
    expect(getExporter("json").name).toBe("json");
  });

  it("throws on unknown exporter", () => {
    registerExporter("json", () => mockExporter);
    expect(() => getExporter("notion")).toThrow('Unknown exporter: "notion"');
  });

  it("lists registered exporters", () => {
    registerExporter("json", () => mockExporter);
    registerExporter("obsidian", () => ({ ...mockExporter, name: "obsidian" }));
    expect(listExporters()).toEqual(["json", "obsidian"]);
  });

  it("returns empty list when no exporters registered", () => {
    expect(listExporters()).toEqual([]);
  });
});
