import { Vault } from '@iiif/helpers/vault'
import { createTestVault } from '@/__tests__/createTestVault.ts'

/**
 * The viewer store takes the app's singleton vault when its module loads. In a spec that uses the
 * store, mock that module with this proxy, so the store uses the vault of the current test:
 *
 *   vi.mock('@/lib/useVault.ts', async () => ({
 *     useVault: (await import('@/__tests__/storeVault.ts')).useStoreVault
 *   }))
 *
 * and call `useTestVault()` in each test (before loading anything).
 */
const holder = { vault: null as unknown as object }

export const useStoreVault = (): Vault =>
  new Proxy(
    {},
    {
      get: (_, key) => {
        const value = Reflect.get(holder.vault, key)
        return typeof value === 'function' ? value.bind(holder.vault) : value
      }
    }
  ) as Vault

export const useTestVault = (vault?: Vault) => {
  const testVault = vault ? { vault, fetched: [] as string[] } : createTestVault()
  holder.vault = testVault.vault
  return testVault
}
