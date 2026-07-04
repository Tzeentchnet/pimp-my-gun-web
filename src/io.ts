// File + storage helpers: project save/load, PNG export, autosave, and reading
// an imported image file into a custom-part record.

import type { CustomPartRecord, ProjectState } from "./types";

const AUTOSAVE_KEY = "pmg-web:autosave";

export function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement("a");
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function downloadText(text: string, filename: string, type = "application/json"): void {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  downloadDataUrl(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function saveProjectFile(state: ProjectState, filename = "gun.pmg.json"): void {
  downloadText(JSON.stringify(state, null, 2), filename);
}

export function pickFile(accept: string): Promise<File | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.click();
  });
}

export async function readProjectFile(file: File): Promise<ProjectState> {
  const text = await file.text();
  const data = JSON.parse(text) as ProjectState;
  if (!data || !Array.isArray(data.items)) throw new Error("Not a valid project file.");
  return data;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function imageSize(dataUrl: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Could not read image."));
    img.src = dataUrl;
  });
}

export async function fileToCustomPart(file: File, name: string, category: string): Promise<CustomPartRecord> {
  const dataUrl = await readFileAsDataUrl(file);
  const { width, height } = await imageSize(dataUrl);
  const id = `custom:${Date.now().toString(36)}:${Math.random().toString(36).slice(2, 7)}`;
  return { id, name, category, dataUrl, width, height, recolor: true };
}

export function saveAutosave(state: ProjectState): void {
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(state));
  } catch {
    /* storage full / disabled — non-fatal */
  }
}

export function loadAutosave(): ProjectState | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as ProjectState;
    return Array.isArray(data.items) ? data : null;
  } catch {
    return null;
  }
}

export function clearAutosave(): void {
  try {
    localStorage.removeItem(AUTOSAVE_KEY);
  } catch {
    /* ignore */
  }
}
