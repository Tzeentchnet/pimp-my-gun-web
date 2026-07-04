import "./styles.css";
import { PartRegistry } from "./registry";
import { Scene } from "./editor/scene";
import { History } from "./editor/history";
import { Palette, PART_DND_TYPE } from "./palette";
import {
  clearAutosave,
  fileToCustomPart,
  loadAutosave,
  pickFile,
  readProjectFile,
  saveAutosave,
  saveProjectFile,
  downloadDataUrl,
} from "./io";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

function debounce(fn: () => void, ms: number): () => void {
  let t: number | undefined;
  return () => {
    clearTimeout(t);
    t = window.setTimeout(fn, ms);
  };
}

async function main(): Promise<void> {
  const registry = new PartRegistry();
  await registry.load();

  const { width, height } = registry.manifest.canvas;
  const scene = new Scene($<HTMLCanvasElement>("canvas"), width, height);
  const resolve = (id: string) => registry.get(id);
  const history = new History(scene, resolve);

  const palette = new Palette($("palette"), registry, {
    onAdd: (id) => {
      const part = registry.get(id);
      if (part) void scene.addPart(part);
    },
    onDeleteCustom: async (id) => {
      if (!safeConfirm("Delete this custom part? Placed copies remain until you remove them.")) return;
      await registry.removeCustom(id);
      palette.render();
    },
  });
  palette.render();

  // ---- Change plumbing: history + autosave ----
  const pushHistory = debounce(() => history.push(), 250);
  const autosave = debounce(() => saveAutosave(scene.serialize()), 500);
  scene.onChange = () => {
    pushHistory();
    autosave();
    updateToolbar();
  };
  scene.onSelection = () => updateSelectionUI();
  history.onChange = () => updateToolbar();

  // ---- Toolbar wiring ----
  const bind = (id: string, fn: () => void) => $(id).addEventListener("click", fn);

  bind("tb-new", () => {
    if (!scene.isEmpty() && !safeConfirm("Clear the canvas and start a new build?")) return;
    scene.clear();
    clearAutosave();
    history.reset();
  });
  bind("tb-open", openProject);
  bind("tb-save", () => saveProjectFile(scene.serialize()));
  bind("tb-export", exportPng);
  bind("tb-import", importCustomPart);

  bind("tb-undo", () => void history.undo().then(afterRestore));
  bind("tb-redo", () => void history.redo().then(afterRestore));

  bind("tb-front", () => scene.arrange("front"));
  bind("tb-forward", () => scene.arrange("forward"));
  bind("tb-backward", () => scene.arrange("backward"));
  bind("tb-back", () => scene.arrange("back"));

  bind("tb-flip-h", () => scene.flip("x"));
  bind("tb-flip-v", () => scene.flip("y"));
  bind("tb-duplicate", () => void scene.duplicateSelection());
  bind("tb-delete", () => scene.deleteSelection());

  bind("tb-zoom-in", () => setZoom(scene.getZoom() * 1.2));
  bind("tb-zoom-out", () => setZoom(scene.getZoom() / 1.2));
  bind("tb-zoom-reset", zoomFit);

  // ---- Properties panel ----
  const angle = $<HTMLInputElement>("prop-angle");
  const scale = $<HTMLInputElement>("prop-scale");
  angle.addEventListener("input", () => {
    scene.updateSelected({ angle: Number(angle.value) });
    $("prop-angle-val").textContent = `${angle.value}°`;
  });
  scale.addEventListener("input", () => {
    const s = Number(scale.value) / 100;
    scene.updateSelected({ scaleX: s, scaleY: s });
    $("prop-scale-val").textContent = `${scale.value}%`;
  });
  bind("prop-flip-h", () => scene.flip("x"));
  bind("prop-flip-v", () => scene.flip("y"));
  bind("prop-duplicate", () => void scene.duplicateSelection());
  bind("prop-delete", () => scene.deleteSelection());

  // ---- Recolor ----
  const recEnable = $<HTMLInputElement>("recolor-enable");
  const recColor = $<HTMLInputElement>("recolor-color");
  const recAlpha = $<HTMLInputElement>("recolor-alpha");
  const applyRecolor = () => {
    $("recolor-alpha-val").textContent = `${recAlpha.value}%`;
    scene.recolorSelection(recEnable.checked ? recColor.value : null, Number(recAlpha.value) / 100);
  };
  recEnable.addEventListener("change", applyRecolor);
  recColor.addEventListener("input", () => {
    if (!recEnable.checked) recEnable.checked = true;
    applyRecolor();
  });
  recAlpha.addEventListener("input", applyRecolor);

  // ---- Canvas options ----
  $<HTMLInputElement>("bg-color").addEventListener("input", (e) => {
    scene.setBackground((e.target as HTMLInputElement).value);
  });

  // ---- Drag & drop from palette ----
  // Fabric attaches its own native drag listeners to the upper canvas and
  // consumes the `drop` event before it bubbles to a DOM wrapper, so we hook
  // Fabric's own drag events. A stage-level fallback handles drops that land
  // outside the (possibly zoomed-out, small) canvas rectangle.
  const readDropId = (e: DragEvent) =>
    e.dataTransfer?.getData(PART_DND_TYPE) || e.dataTransfer?.getData("text/plain") || "";

  let droppedOnCanvas = false;
  scene.canvas.on("dragenter", (opt) => opt.e.preventDefault());
  scene.canvas.on("dragover", (opt) => {
    opt.e.preventDefault();
    const dt = (opt.e as DragEvent).dataTransfer;
    if (dt) dt.dropEffect = "copy";
  });
  scene.canvas.on("drop", (opt) => {
    const e = opt.e as DragEvent;
    e.preventDefault();
    const id = readDropId(e);
    if (!id) return;
    const part = registry.get(id);
    if (!part) return;
    droppedOnCanvas = true;
    setTimeout(() => (droppedOnCanvas = false), 0);
    const pt = scene.canvas.getScenePoint(e);
    void scene.addPart(part, { left: pt.x, top: pt.y });
  });

  const stage = document.querySelector(".stage") as HTMLElement;
  stage.addEventListener("dragover", (e) => e.preventDefault());
  stage.addEventListener("drop", (e) => {
    e.preventDefault();
    if (droppedOnCanvas) return; // already handled by the Fabric drop above
    const id = readDropId(e);
    if (!id) return;
    const part = registry.get(id);
    if (part) void scene.addPart(part); // dropped off-canvas → place at center
  });

  // ---- Keyboard shortcuts ----
  window.addEventListener("keydown", (e) => {
    const el = document.activeElement;
    if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key.toLowerCase() === "z") {
      e.preventDefault();
      void (e.shiftKey ? history.redo() : history.undo()).then(afterRestore);
    } else if (ctrl && e.key.toLowerCase() === "y") {
      e.preventDefault();
      void history.redo().then(afterRestore);
    } else if (ctrl && e.key.toLowerCase() === "d") {
      e.preventDefault();
      void scene.duplicateSelection();
    } else if (ctrl && e.key.toLowerCase() === "a") {
      e.preventDefault();
      scene.selectAll();
      updateSelectionUI();
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      scene.deleteSelection();
    }
  });

  // ---- UI refresh helpers ----
  function updateToolbar(): void {
    const has = scene.getActiveParts().length > 0;
    document.querySelectorAll<HTMLElement>("[data-requires-selection]").forEach((g) => g.classList.toggle("active", has));
    ($("tb-undo") as HTMLButtonElement).disabled = !history.canUndo();
    ($("tb-redo") as HTMLButtonElement).disabled = !history.canRedo();
    $("tb-zoom-label").textContent = `${Math.round(scene.getZoom() * 100)}%`;
  }

  function updateSelectionUI(): void {
    const parts = scene.getActiveParts();
    const empty = $("selection-empty");
    const props = $("selection-props");
    const multi = $("selection-multi");
    const single = $("selection-single");
    updateToolbar();

    if (parts.length === 0) {
      empty.hidden = false;
      props.hidden = true;
      return;
    }
    empty.hidden = true;
    props.hidden = false;

    if (parts.length > 1) {
      multi.hidden = false;
      multi.textContent = `${parts.length} parts selected.`;
      single.hidden = true;
    } else {
      multi.hidden = true;
      single.hidden = false;
      const p = parts[0];
      angle.value = String(Math.round(p.angle ?? 0));
      $("prop-angle-val").textContent = `${angle.value}°`;
      scale.value = String(Math.round((p.scaleX ?? 1) * 100));
      $("prop-scale-val").textContent = `${scale.value}%`;
    }

    // Sync recolor controls from the (first) selected part.
    const first = parts[0];
    recEnable.checked = !!first.partColor;
    if (first.partColor) recColor.value = first.partColor;
    recAlpha.value = String(Math.round((first.colorAlpha ?? 0.6) * 100));
    $("recolor-alpha-val").textContent = `${recAlpha.value}%`;
  }

  function setZoom(z: number): void {
    scene.setZoom(z);
    updateToolbar();
  }

  function zoomFit(): void {
    const stage = document.querySelector(".stage") as HTMLElement;
    const pad = 56;
    const z = Math.min((stage.clientWidth - pad) / scene.baseWidth, (stage.clientHeight - pad) / scene.baseHeight);
    setZoom(Math.max(0.1, Math.min(1, z)));
  }

  function afterRestore(): void {
    updateSelectionUI();
    saveAutosave(scene.serialize());
  }

  // ---- File actions ----
  async function openProject(): Promise<void> {
    const file = await pickFile(".json,application/json");
    if (!file) return;
    try {
      const state = await readProjectFile(file);
      const missing = await scene.loadState(state, resolve);
      $<HTMLInputElement>("bg-color").value = rgbToHex(scene.getBackground());
      history.reset();
      afterRestore();
      if (missing.length) {
        safeAlert(`Loaded, but ${missing.length} part(s) were not found (custom parts must be imported first):\n${[...new Set(missing)].slice(0, 10).join(", ")}`);
      }
    } catch (err) {
      safeAlert(`Could not open file: ${(err as Error).message}`);
    }
  }

  function exportPng(): void {
    const scaleSel = Number($<HTMLSelectElement>("export-scale").value);
    const transparent = $<HTMLInputElement>("bg-transparent-export").checked;
    const url = scene.exportPng(scaleSel, transparent);
    downloadDataUrl(url, "pimp-my-gun.png");
  }

  async function importCustomPart(): Promise<void> {
    const file = await pickFile("image/png,image/svg+xml,image/jpeg,image/webp");
    if (!file) return;
    const name = safePrompt("Name for this part?", file.name.replace(/\.[^.]+$/, ""));
    try {
      const rec = await fileToCustomPart(file, name, "custom");
      await registry.addCustom(rec);
      palette.render();
      // Reveal the (otherwise easy-to-miss) custom category.
      requestAnimationFrame(() => {
        const secs = document.querySelectorAll("#palette .palette-cat");
        secs[secs.length - 1]?.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    } catch (err) {
      console.error(err);
      safeAlert(`Could not import part: ${(err as Error).message}`);
    }
  }

  // ---- Boot: restore autosave, seed history, fit view ----
  const saved = loadAutosave();
  if (saved) {
    await scene.loadState(saved, resolve);
    $<HTMLInputElement>("bg-color").value = rgbToHex(scene.getBackground());
  }
  history.reset();
  zoomFit();
  updateSelectionUI();
}

function safeConfirm(message: string): boolean {
  try {
    return window.confirm(message);
  } catch {
    return true; // embedded browsers may not support confirm()
  }
}

function safeAlert(message: string): void {
  try {
    window.alert(message);
  } catch {
    console.warn(message);
  }
}

function safePrompt(message: string, fallback: string): string {
  try {
    return window.prompt(message, fallback) ?? fallback;
  } catch {
    return fallback; // embedded browsers may not support prompt()
  }
}

function rgbToHex(color: string): string {
  if (!color) return "#ffffff";
  if (color.startsWith("#")) return color;
  const m = color.match(/\d+/g);
  if (!m || m.length < 3) return "#ffffff";
  return "#" + m.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("");
}

void main().catch((err) => {
  console.error(err);
  document.body.innerHTML = `<pre style="color:#e6e8ee;padding:24px">Failed to start: ${(err as Error).message}</pre>`;
});
