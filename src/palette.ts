// The parts palette: a searchable, categorised, collapsible browser of every
// part in the registry. Clicking (or dragging) a part adds it to the canvas.

import type { PartRegistry } from "./registry";
import type { PartDef } from "./types";

export const PART_DND_TYPE = "text/pmg-part";

interface PaletteHandlers {
  onAdd: (partId: string) => void;
  onDeleteCustom: (partId: string) => void;
}

export class Palette {
  private search = "";

  constructor(
    private container: HTMLElement,
    private registry: PartRegistry,
    private handlers: PaletteHandlers,
  ) {}

  render(): void {
    this.container.innerHTML = "";

    const searchBox = document.createElement("input");
    searchBox.type = "search";
    searchBox.placeholder = "Search parts…";
    searchBox.className = "palette-search";
    searchBox.value = this.search;
    searchBox.addEventListener("input", () => {
      this.search = searchBox.value.trim().toLowerCase();
      this.renderList(list);
    });

    const list = document.createElement("div");
    list.className = "palette-list";

    this.container.append(searchBox, list);
    this.renderList(list);
  }

  private renderList(list: HTMLElement): void {
    list.innerHTML = "";
    const q = this.search;

    for (const cat of this.registry.categories()) {
      let parts = this.registry.partsByCategory(cat.id);
      if (q) parts = parts.filter((p) => p.id.toLowerCase().includes(q) || p.name.toLowerCase().includes(q));
      if (!parts.length) continue;

      const section = document.createElement("section");
      section.className = "palette-cat";
      if (!q && cat.id !== "custom") section.classList.add("collapsed");

      const header = document.createElement("button");
      header.type = "button";
      header.className = "palette-cat-header";
      header.innerHTML = `<span class="chevron">▸</span><span>${cat.name}</span><span class="count">${parts.length}</span>`;
      header.addEventListener("click", () => section.classList.toggle("collapsed"));

      const grid = document.createElement("div");
      grid.className = "palette-grid";
      for (const part of parts) grid.append(this.renderItem(part, cat.id === "custom"));

      section.append(header, grid);
      list.append(section);
    }

    if (!list.children.length) {
      const empty = document.createElement("p");
      empty.className = "palette-empty";
      empty.textContent = "No parts match your search.";
      list.append(empty);
    }
  }

  private renderItem(part: PartDef, isCustom: boolean): HTMLElement {
    const resolved = this.registry.get(part.id);
    const item = document.createElement("div");
    item.className = "palette-item";
    item.title = part.name;
    item.draggable = true;

    const img = document.createElement("img");
    img.loading = "lazy";
    img.alt = part.name;
    img.draggable = false; // the whole item is the drag source, not the <img>
    if (resolved) img.src = resolved.url;

    const label = document.createElement("span");
    label.className = "palette-item-label";
    label.textContent = part.name;

    item.append(img, label);

    item.addEventListener("click", () => this.handlers.onAdd(part.id));
    item.addEventListener("dragstart", (e) => {
      e.dataTransfer?.setData(PART_DND_TYPE, part.id);
      e.dataTransfer?.setData("text/plain", part.id);
      if (e.dataTransfer) e.dataTransfer.effectAllowed = "copy";
    });

    if (isCustom) {
      const del = document.createElement("button");
      del.type = "button";
      del.className = "palette-item-del";
      del.title = "Delete custom part";
      del.textContent = "×";
      del.addEventListener("click", (e) => {
        e.stopPropagation();
        this.handlers.onDeleteCustom(part.id);
      });
      item.append(del);
    }

    return item;
  }
}
