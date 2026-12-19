import { inject } from 'vue'

export * from '../../components/ui/ui'

/** Disediakan AdminLayout: { dashboard, muatDashboard(), pesan(teks, jenis) } */
export const ADMIN_KEY = Symbol('admin')
export const useAdmin = () => inject(ADMIN_KEY)
