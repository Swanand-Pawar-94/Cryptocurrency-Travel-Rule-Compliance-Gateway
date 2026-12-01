import { Activity, Building2, Fingerprint, LockKeyhole, Network, Radio, ShieldCheck, Waypoints } from 'lucide-react'

export const SPHERE_RADIUS = 3.08
export const WINDOW_RADIUS = 3.34
export const FOCUS_LIFT = 20 * Math.PI / 180
export const SPHERE_ROTATION_ORDER = 'XYZ'

export function sphereWindowPosition(definition, radius = WINDOW_RADIUS) {
  const latitude = definition.latitude * Math.PI / 180
  const longitude = definition.longitude * Math.PI / 180
  return [
    Math.sin(longitude) * Math.cos(latitude) * radius,
    Math.sin(latitude) * radius,
    Math.cos(longitude) * Math.cos(latitude) * radius,
  ]
}

export function sphereFocusRotation(definition, lift = FOCUS_LIFT) {
  return {
    x: definition.latitude * Math.PI / 180 - lift,
    y: -definition.longitude * Math.PI / 180,
  }
}

export const sphereWindows = [
  { id: 'network', title: 'Network overview', eyebrow: '01 / NETWORK', latitude: 18, longitude: 0, icon: Network },
  { id: 'vasps', title: 'VASP directory', eyebrow: '02 / PARTICIPANTS', latitude: 17, longitude: 55, icon: Building2 },
  { id: 'transactions', title: 'Transaction monitoring', eyebrow: '03 / EXCHANGE FLOW', latitude: 17, longitude: 145, icon: Activity },
  { id: 'compliance', title: 'Compliance engine', eyebrow: '04 / REVIEW', latitude: -18, longitude: -148, icon: ShieldCheck },
  { id: 'ivms', title: 'IVMS 101 data', eyebrow: '05 / IDENTITY MODEL', latitude: -18, longitude: -55, icon: Fingerprint },
  { id: 'security', title: 'Security center', eyebrow: '06 / ACCESS & TRANSPORT', latitude: -48, longitude: 20, icon: LockKeyhole },
  { id: 'audit', title: 'Audit intelligence', eyebrow: '07 / EVENT RECORDS', latitude: -34, longitude: 143, icon: Radio },
  { id: 'analytics', title: 'Analytics', eyebrow: '08 / WORKSPACE TOTALS', latitude: 48, longitude: -145, icon: Waypoints },
]
