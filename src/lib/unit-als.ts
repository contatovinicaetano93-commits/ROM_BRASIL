import { AsyncLocalStorage } from 'node:async_hooks'
import type { RomPanelId } from '@/lib/brand'

export type UnitScopeSelection = RomPanelId | 'all'

export interface UnitAlsState {
  /** Unidade cujo banco o `getSql()` deve abrir. `null` = consolidado (proibido em getSql). */
  dataUnit: RomPanelId | null
  selection: UnitScopeSelection
  homeUnit: RomPanelId
}

const storage = new AsyncLocalStorage<UnitAlsState>()

export function runWithUnitAls<T>(state: UnitAlsState, fn: () => T): T {
  return storage.run(state, fn)
}

export function peekUnitAls(): UnitAlsState | undefined {
  return storage.getStore()
}

export function peekActiveDataUnit(): RomPanelId | null {
  return storage.getStore()?.dataUnit ?? null
}

/** Prefixo de cache em memória — sem isso um isolate misturaria Brasil e Iguatemi. */
export function unitScopedCacheKey(key: string): string {
  const unit = peekActiveDataUnit()
  if (!unit) return key
  return `u=${unit}:${key}`
}
