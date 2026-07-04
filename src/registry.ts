// Loads the built-in manifest and any custom parts, and resolves part ids to
// loadable image URLs. Acts as the single source of truth for the palette.

import type { CategoryDef, CustomPartRecord, Manifest, PartDef, ResolvedPart } from "./types";
import { getAllCustomParts, putCustomPart, deleteCustomPart } from "./customParts";

export const CUSTOM_CATEGORY: CategoryDef = { id: "custom", name: "My Custom Parts", count: 0 };

export class PartRegistry {
  private defs = new Map<string, PartDef>();
  private customUrls = new Map<string, string>();
  private customIds = new Set<string>();
  manifest!: Manifest;

  async load(): Promise<void> {
    const res = await fetch(`${import.meta.env.BASE_URL}parts/manifest.json`);
    if (!res.ok) throw new Error(`Failed to load manifest.json (${res.status})`);
    this.manifest = (await res.json()) as Manifest;
    for (const p of this.manifest.parts) this.defs.set(p.id, p);

    const custom = await getAllCustomParts();
    for (const c of custom) this.registerCustom(c);
  }

  private registerCustom(c: CustomPartRecord): void {
    this.defs.set(c.id, {
      id: c.id,
      name: c.name,
      category: "custom",
      file: c.id,
      width: c.width,
      height: c.height,
      recolor: c.recolor,
    });
    this.customUrls.set(c.id, c.dataUrl);
    this.customIds.add(c.id);
  }

  async addCustom(c: CustomPartRecord): Promise<void> {
    await putCustomPart(c);
    this.registerCustom(c);
  }

  async removeCustom(id: string): Promise<void> {
    await deleteCustomPart(id);
    this.defs.delete(id);
    this.customUrls.delete(id);
    this.customIds.delete(id);
  }

  isCustom(id: string): boolean {
    return this.customIds.has(id);
  }

  get(id: string): ResolvedPart | undefined {
    const def = this.defs.get(id);
    if (!def) return undefined;
    const isCustom = this.customIds.has(id);
    const url = isCustom
      ? this.customUrls.get(id)!
      : `${import.meta.env.BASE_URL}${def.file}`;
    return { def, url, isCustom };
  }

  /** Categories that actually contain parts, custom category appended if present. */
  categories(): CategoryDef[] {
    const cats = [...this.manifest.categories];
    if (this.customIds.size > 0) {
      cats.push({ ...CUSTOM_CATEGORY, count: this.customIds.size });
    }
    return cats;
  }

  partsByCategory(categoryId: string): PartDef[] {
    return [...this.defs.values()].filter((p) => p.category === categoryId);
  }

  allParts(): PartDef[] {
    return [...this.defs.values()];
  }
}
