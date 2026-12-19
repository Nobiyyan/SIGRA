import { inject } from 'vue'
import { pesan } from '../../components/ui/ui'

export const WARGA_KEY = Symbol('warga')

export function useWarga() {
  return inject(WARGA_KEY)
}

export { pesan }
