// Simple state-based undo/redo. Each entry is a serialised ProjectState.
// The scene is fully rebuilt on undo/redo, which is robust and easy to reason
// about for a part-count this app realistically handles.

import type { ProjectState, ResolvedPart } from "../types";
import type { Scene } from "./scene";

export class History {
  private stack: string[] = [];
  private index = -1;
  private limit = 60;
  private applying = false;

  onChange: (() => void) | null = null;

  constructor(
    private scene: Scene,
    private resolve: (partId: string) => ResolvedPart | undefined,
  ) {}

  /** Seed history with the current state (e.g. after opening a file or reset). */
  reset(): void {
    this.stack = [JSON.stringify(this.scene.serialize())];
    this.index = 0;
    this.onChange?.();
  }

  /** Record the current state as a new undo step (debounced by the caller). */
  push(): void {
    if (this.applying) return;
    const snap = JSON.stringify(this.scene.serialize());
    if (snap === this.stack[this.index]) return;
    this.stack = this.stack.slice(0, this.index + 1);
    this.stack.push(snap);
    if (this.stack.length > this.limit) this.stack.shift();
    this.index = this.stack.length - 1;
    this.onChange?.();
  }

  canUndo(): boolean {
    return this.index > 0;
  }

  canRedo(): boolean {
    return this.index < this.stack.length - 1;
  }

  async undo(): Promise<void> {
    if (!this.canUndo()) return;
    this.index--;
    await this.apply();
  }

  async redo(): Promise<void> {
    if (!this.canRedo()) return;
    this.index++;
    await this.apply();
  }

  private async apply(): Promise<void> {
    this.applying = true;
    try {
      const state = JSON.parse(this.stack[this.index]) as ProjectState;
      await this.scene.loadState(state, this.resolve);
    } finally {
      this.applying = false;
    }
    this.onChange?.();
  }
}
