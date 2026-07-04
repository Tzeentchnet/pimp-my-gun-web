// The editor scene: a thin, typed wrapper around a Fabric.js canvas that knows
// how to place PMG parts, transform/layer/recolour them, and (de)serialise the
// whole build to a compact project format.

import { ActiveSelection, Canvas, FabricImage, filters } from "fabric";
import type { PlacedItem, ProjectState, ResolvedPart } from "../types";

export type PartObject = FabricImage & {
  partId: string;
  isCustom: boolean;
  partColor: string | null;
  colorAlpha: number;
};

export function isPartObject(o: unknown): o is PartObject {
  return !!o && typeof (o as PartObject).partId === "string";
}

type CreateOpts = Partial<Pick<PlacedItem, "left" | "top" | "angle" | "scaleX" | "scaleY" | "flipX" | "flipY" | "color" | "colorAlpha">>;

export type ArrangeDir = "forward" | "backward" | "front" | "back";

export class Scene {
  readonly canvas: Canvas;
  readonly baseWidth: number;
  readonly baseHeight: number;
  private zoom = 1;
  private restoring = false;

  onChange: (() => void) | null = null;
  onSelection: (() => void) | null = null;

  constructor(el: HTMLCanvasElement, width: number, height: number) {
    this.baseWidth = width;
    this.baseHeight = height;
    this.canvas = new Canvas(el, {
      width,
      height,
      backgroundColor: "#ffffff",
      preserveObjectStacking: true,
      selection: true,
      controlsAboveOverlay: true,
    });

    this.canvas.on("object:modified", () => this.emitChange());
    this.canvas.on("selection:created", () => this.onSelection?.());
    this.canvas.on("selection:updated", () => this.onSelection?.());
    this.canvas.on("selection:cleared", () => this.onSelection?.());
  }

  private emitChange(): void {
    if (!this.restoring) this.onChange?.();
  }

  private applyColor(img: PartObject): void {
    img.filters = img.partColor
      ? [new filters.BlendColor({ color: img.partColor, mode: "tint", alpha: img.colorAlpha })]
      : [];
    img.applyFilters();
  }

  private async createPart(part: ResolvedPart, opts: CreateOpts): Promise<PartObject> {
    const img = (await FabricImage.fromURL(part.url, { crossOrigin: "anonymous" })) as PartObject;
    img.set({
      originX: "center",
      originY: "center",
      left: opts.left ?? this.baseWidth / 2,
      top: opts.top ?? this.baseHeight / 2,
      angle: opts.angle ?? 0,
      scaleX: opts.scaleX ?? 1,
      scaleY: opts.scaleY ?? 1,
      flipX: opts.flipX ?? false,
      flipY: opts.flipY ?? false,
    });
    img.partId = part.def.id;
    img.isCustom = part.isCustom;
    img.partColor = opts.color ?? null;
    img.colorAlpha = opts.colorAlpha ?? 0.6;
    this.applyColor(img);
    return img;
  }

  async addPart(part: ResolvedPart, at?: { left: number; top: number }): Promise<PartObject> {
    const obj = await this.createPart(part, at ?? {});
    this.canvas.add(obj);
    this.canvas.setActiveObject(obj);
    this.canvas.requestRenderAll();
    this.emitChange();
    return obj;
  }

  async duplicateSelection(): Promise<void> {
    const objs = this.canvas.getActiveObjects().filter(isPartObject);
    if (!objs.length) return;
    const clones: PartObject[] = [];
    for (const o of objs) {
      const c = (await o.clone()) as PartObject;
      c.set({ left: (o.left ?? 0) + 24, top: (o.top ?? 0) + 24 });
      c.partId = o.partId;
      c.isCustom = o.isCustom;
      c.partColor = o.partColor;
      c.colorAlpha = o.colorAlpha;
      this.canvas.add(c);
      clones.push(c);
    }
    this.canvas.discardActiveObject();
    if (clones.length === 1) this.canvas.setActiveObject(clones[0]);
    else this.canvas.setActiveObject(new ActiveSelection(clones, { canvas: this.canvas }));
    this.canvas.requestRenderAll();
    this.emitChange();
  }

  deleteSelection(): void {
    const objs = this.canvas.getActiveObjects();
    if (!objs.length) return;
    this.canvas.remove(...objs);
    this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();
    this.emitChange();
  }

  flip(axis: "x" | "y"): void {
    const objs = this.canvas.getActiveObjects().filter(isPartObject);
    for (const o of objs) {
      o.set(axis === "x" ? "flipX" : "flipY", !(axis === "x" ? o.flipX : o.flipY));
      o.setCoords();
    }
    this.canvas.requestRenderAll();
    if (objs.length) this.emitChange();
  }

  arrange(dir: ArrangeDir): void {
    const objs = this.canvas.getActiveObjects();
    for (const o of objs) {
      if (dir === "forward") this.canvas.bringObjectForward(o);
      else if (dir === "backward") this.canvas.sendObjectBackwards(o);
      else if (dir === "front") this.canvas.bringObjectToFront(o);
      else this.canvas.sendObjectToBack(o);
    }
    this.canvas.requestRenderAll();
    if (objs.length) this.emitChange();
  }

  recolorSelection(color: string | null, alpha: number): void {
    const objs = this.canvas.getActiveObjects().filter(isPartObject);
    for (const o of objs) {
      o.partColor = color;
      o.colorAlpha = alpha;
      this.applyColor(o);
    }
    this.canvas.requestRenderAll();
    if (objs.length) this.emitChange();
  }

  updateSelected(props: Partial<Pick<PartObject, "angle" | "scaleX" | "scaleY" | "left" | "top">>): void {
    const objs = this.canvas.getActiveObjects().filter(isPartObject);
    for (const o of objs) {
      o.set(props);
      o.setCoords();
    }
    this.canvas.requestRenderAll();
    if (objs.length) this.emitChange();
  }

  getActiveParts(): PartObject[] {
    return this.canvas.getActiveObjects().filter(isPartObject);
  }

  selectAll(): void {
    const objs = this.canvas.getObjects().filter(isPartObject);
    if (!objs.length) return;
    this.canvas.discardActiveObject();
    this.canvas.setActiveObject(
      objs.length === 1 ? objs[0] : new ActiveSelection(objs, { canvas: this.canvas }),
    );
    this.canvas.requestRenderAll();
  }

  setBackground(color: string): void {
    this.canvas.backgroundColor = color;
    this.canvas.requestRenderAll();
    this.emitChange();
  }

  getBackground(): string {
    return (this.canvas.backgroundColor as string) || "";
  }

  setZoom(z: number): void {
    this.zoom = Math.min(5, Math.max(0.1, z));
    this.canvas.setZoom(this.zoom);
    this.canvas.setDimensions({ width: this.baseWidth * this.zoom, height: this.baseHeight * this.zoom });
    this.canvas.requestRenderAll();
  }

  getZoom(): number {
    return this.zoom;
  }

  clear(): void {
    this.canvas.remove(...this.canvas.getObjects());
    this.canvas.discardActiveObject();
    this.canvas.requestRenderAll();
    this.emitChange();
  }

  isEmpty(): boolean {
    return this.canvas.getObjects().filter(isPartObject).length === 0;
  }

  serialize(): ProjectState {
    const items: PlacedItem[] = [];
    for (const o of this.canvas.getObjects()) {
      if (!isPartObject(o)) continue;
      items.push({
        partId: o.partId,
        isCustom: o.isCustom,
        left: o.left ?? 0,
        top: o.top ?? 0,
        angle: o.angle ?? 0,
        scaleX: o.scaleX ?? 1,
        scaleY: o.scaleY ?? 1,
        flipX: !!o.flipX,
        flipY: !!o.flipY,
        color: o.partColor,
        colorAlpha: o.colorAlpha,
      });
    }
    return {
      version: 1,
      canvas: { width: this.baseWidth, height: this.baseHeight, background: this.getBackground() },
      items,
    };
  }

  /** Rebuilds the whole scene. Does not emit change events (used for restore/open). */
  async loadState(state: ProjectState, resolve: (partId: string) => ResolvedPart | undefined): Promise<string[]> {
    this.restoring = true;
    const missing: string[] = [];
    try {
      this.canvas.remove(...this.canvas.getObjects());
      this.canvas.backgroundColor = state.canvas.background || "#ffffff";
      for (const it of state.items) {
        const part = resolve(it.partId);
        if (!part) {
          missing.push(it.partId);
          continue;
        }
        this.canvas.add(await this.createPart(part, it));
      }
      this.canvas.discardActiveObject();
      this.canvas.requestRenderAll();
    } finally {
      this.restoring = false;
    }
    this.onSelection?.();
    return missing;
  }

  /** Renders the stage (at native resolution) to a PNG data URL. */
  exportPng(multiplier: number, transparent: boolean): string {
    this.canvas.discardActiveObject();
    const savedZoom = this.zoom;
    const savedBg = this.canvas.backgroundColor;
    this.setZoom(1);
    if (transparent) this.canvas.backgroundColor = "";
    this.canvas.requestRenderAll();
    const url = this.canvas.toDataURL({ format: "png", multiplier, enableRetinaScaling: false });
    this.canvas.backgroundColor = savedBg;
    this.setZoom(savedZoom);
    return url;
  }
}
