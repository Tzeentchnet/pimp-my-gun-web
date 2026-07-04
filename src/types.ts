// Shared types for the Pimp My Gun web editor.

export interface PartDef {
  id: string;
  name: string;
  category: string;
  /** Path relative to the served root (e.g. "parts/barrels/Barrel001.png"). */
  file: string;
  width: number;
  height: number;
  /** Whether tint recolouring is offered for this part. */
  recolor: boolean;
}

export interface CategoryDef {
  id: string;
  name: string;
  count: number;
}

export interface Manifest {
  version: number;
  canvas: { width: number; height: number };
  categories: CategoryDef[];
  parts: PartDef[];
}

/** A part resolved to a loadable URL (built-in file path or custom data URL). */
export interface ResolvedPart {
  def: PartDef;
  url: string;
  isCustom: boolean;
}

/** One placed part in a saved project. */
export interface PlacedItem {
  partId: string;
  isCustom: boolean;
  left: number;
  top: number;
  angle: number;
  scaleX: number;
  scaleY: number;
  flipX: boolean;
  flipY: boolean;
  /** Tint colour as #rrggbb, or null for no recolour. */
  color: string | null;
  colorAlpha: number;
}

export interface ProjectState {
  version: number;
  canvas: { width: number; height: number; background: string };
  items: PlacedItem[];
}

/** A user-imported custom part persisted in IndexedDB. */
export interface CustomPartRecord {
  id: string;
  name: string;
  category: string;
  dataUrl: string;
  width: number;
  height: number;
  recolor: boolean;
}
