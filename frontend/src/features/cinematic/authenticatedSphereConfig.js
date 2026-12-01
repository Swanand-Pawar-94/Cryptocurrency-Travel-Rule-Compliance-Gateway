import { Activity, BadgeCheck, BarChart3, Fingerprint, Inbox, LayoutDashboard, Network, Settings2, ShieldAlert, Users } from 'lucide-react'

export const AUTH_SPHERE_RADIUS = 11.5
export const AUTH_WINDOW_RADIUS = AUTH_SPHERE_RADIUS + 0.26
export const AUTH_CAMERA_Z = 15
export const AUTH_CAMERA_FOV = 40

export const authenticatedWindows = [
  { id: 'overview', title: 'Operations overview', eyebrow: 'OPERATIONS', to: '/dashboard', latitude: 12, longitude: 0, icon: LayoutDashboard },
  { id: 'transactions', title: 'Transactions', eyebrow: 'EXCHANGE WORKFLOW', to: '/transactions', latitude: 8, longitude: 48, icon: Activity },
  { id: 'received', title: 'Received requests', eyebrow: 'RECEIVER INBOX', to: '/received', latitude: -2, longitude: 88, icon: Inbox },
  { id: 'vasps', title: 'VASP network', eyebrow: 'PARTICIPANTS', to: '/vasps', latitude: 8, longitude: 112, icon: Network },
  { id: 'compliance', title: 'Compliance center', eyebrow: 'REVIEW OPERATIONS', to: '/compliance', latitude: -8, longitude: 168, icon: BadgeCheck },
  { id: 'identity', title: 'Identity information', eyebrow: 'IVMS 101', to: '/identity', latitude: -15, longitude: -128, icon: Fingerprint },
  { id: 'risk', title: 'Risk monitoring', eyebrow: 'SIGNALS & FLAGS', to: '/risk', latitude: -28, longitude: -50, icon: ShieldAlert },
  { id: 'analytics', title: 'Analytics', eyebrow: 'WORKSPACE TOTALS', to: '/analytics', latitude: 30, longitude: -116, icon: BarChart3 },
  { id: 'settings', title: 'Settings', eyebrow: 'ACCOUNT', to: '/settings', latitude: 28, longitude: -48, icon: Settings2 },
  { id: 'audit', title: 'Audit trail', eyebrow: 'ADMIN GOVERNANCE', to: '/audit', latitude: -30, longitude: 72, icon: BadgeCheck, admin: true },
  { id: 'admin-users', title: 'User management', eyebrow: 'ACCESS CONTROL', to: '/admin/users', latitude: 56, longitude: 174, icon: Users, admin: true },
]

export function resolveDashboardWindow(pathname) {
  if (pathname === '/dashboard') return authenticatedWindows.find((item) => item.id === 'overview')
  if (pathname.startsWith('/transactions')) return authenticatedWindows.find((item) => item.id === 'transactions')
  if (pathname === '/received') return authenticatedWindows.find((item) => item.id === 'received')
  if (pathname.startsWith('/vasps')) return authenticatedWindows.find((item) => item.id === 'vasps')
  if (pathname === '/compliance') return authenticatedWindows.find((item) => item.id === 'compliance')
  if (pathname === '/identity') return authenticatedWindows.find((item) => item.id === 'identity')
  if (pathname === '/risk') return authenticatedWindows.find((item) => item.id === 'risk')
  if (pathname === '/analytics') return authenticatedWindows.find((item) => item.id === 'analytics')
  if (pathname === '/settings') return authenticatedWindows.find((item) => item.id === 'settings')
  if (pathname === '/audit') return authenticatedWindows.find((item) => item.id === 'audit')
  if (pathname.startsWith('/admin/users')) return authenticatedWindows.find((item) => item.id === 'admin-users')
  return authenticatedWindows.find((item) => item.id === 'overview')
}
