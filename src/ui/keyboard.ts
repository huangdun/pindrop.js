import type { PindropMode } from '../core/types';

export interface KeyboardCallbacks {
  onSetMode: (mode: PindropMode) => void;
  onEscape: () => void;
  onNextPin: () => void;
  onPrevPin: () => void;
}

export class KeyboardHandler {
  private handler: ((e: KeyboardEvent) => void) | null = null;
  private readOnly = false;
  private enabled = true;

  constructor(private callbacks: KeyboardCallbacks) { }

  attach(): void {
    this.handler = (e: KeyboardEvent) => {
      if (!this.enabled) return;
      const target = e.target;
      if (this.isInputElement(target)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      switch (e.key) {
        case 'v':
        case 'V':
          e.preventDefault();
          this.callbacks.onSetMode('view');
          break;
        case 'c':
        case 'C':
          if (!this.readOnly) {
            e.preventDefault();
            this.callbacks.onSetMode('comment');
          }
          break;
        case 'r':
        case 'R':
          e.preventDefault();
          this.callbacks.onSetMode('review');
          break;
        case 'Escape':
          this.callbacks.onEscape();
          break;
        case ']':
          this.callbacks.onNextPin();
          break;
        case '[':
          this.callbacks.onPrevPin();
          break;
      }
    };
    document.addEventListener('keydown', this.handler);
  }

  setReadOnly(readOnly: boolean): void {
    this.readOnly = readOnly;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  detach(): void {
    if (this.handler) {
      document.removeEventListener('keydown', this.handler);
      this.handler = null;
    }
  }

  private isInputElement(target: EventTarget | null): boolean {
    if (!(target instanceof HTMLElement)) {
      return false;
    }

    const tag = target.tagName.toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || target.isContentEditable;
  }
}