// A value kept in this browser (localStorage) and shared by every open Urooj tab and window. Each write starts from
// what is stored now, so a tab left open in the background never puts back its older copy.

// Keys whose last change the browser refused to save (storage full, or turned off as in some private windows).
const unsaved = new Set<string>()
const unsavedListeners = new Set<() => void>()
const mark = (key: string, refused: boolean) => {
  if (unsaved.has(key) === refused) return
  if (refused) unsaved.add(key)
  else unsaved.delete(key)
  unsavedListeners.forEach((f) => f())
}

/** True while a change lives only in this window and would be lost when it closes. */
export const hasUnsaved = () => unsaved.size > 0
export const onUnsaved = (f: () => void): (() => void) => {
  unsavedListeners.add(f)
  return () => void unsavedListeners.delete(f)
}

export class Stored<T> {
  value: T
  private raw: string | null = null
  private listeners = new Set<() => void>()

  /** `parse` turns the saved JSON (`undefined` when there is none, or it can't be read) into a sound value. */
  constructor(private key: string, private parse: (saved: unknown) => T) {
    this.value = parse(undefined)
    this.read()
    if (typeof addEventListener !== 'function' || typeof document === 'undefined') return
    addEventListener('storage', (e) => {
      if (e.key === null || e.key === key) this.refresh()
    })
    // A frozen background tab can miss storage events.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.refresh()
    })
  }

  /** Takes up what another tab saved; true if that changed anything. */
  private read(): boolean {
    let raw: string | null
    try {
      raw = localStorage.getItem(this.key)
    } catch {
      return false
    }
    if (raw === this.raw) return false
    this.raw = raw
    try {
      this.value = this.parse(raw === null ? undefined : JSON.parse(raw))
    } catch {
      this.value = this.parse(undefined)
    }
    return true
  }

  refresh() {
    if (this.read()) this.listeners.forEach((f) => f())
  }

  update(change: (now: T) => T) {
    this.read()
    this.value = change(this.value)
    try {
      const raw = JSON.stringify(this.value)
      localStorage.setItem(this.key, raw)
      this.raw = raw
      mark(this.key, false)
    } catch {
      // The change still shows for this visit; the app says that it won't last.
      mark(this.key, true)
    }
    this.listeners.forEach((f) => f())
  }

  subscribe(f: () => void): () => void {
    this.listeners.add(f)
    return () => void this.listeners.delete(f)
  }
}

/** `v` as an object whose fields can be read safely. */
export const fields = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : {})

/** A saved number, or 0 for anything else. */
export const number = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
