import { sphereFocusRotation } from './sphereConfig.js'

const tau = Math.PI * 2
const nearestAngle = (angle, current) => angle + tau * Math.round((current - angle) / tau)

export function dashboardPanelSize(width, height) {
  const availableWidth = Math.max(0, width)
  const availableHeight = Math.max(0, height)
  const sideMargin = Math.min(32, Math.floor(availableWidth * 0.08))
  const controlReserve = Math.min(116, Math.floor(availableHeight * 0.16))
  return {
    width: Math.max(1, Math.min(1480, Math.floor(availableWidth - sideMargin))),
    height: Math.max(1, Math.min(820, Math.floor(availableHeight - controlReserve))),
  }
}

export function dashboardPanelDistanceFactor(fovDegrees, distance) {
  return 2 * Math.tan(fovDegrees * Math.PI / 360) * distance
}

export function adjacentDashboard(windows, currentId, direction) {
  if (!windows.length) return null
  const index = windows.findIndex((window) => window.id === currentId)
  const current = index < 0 ? 0 : index
  return windows[(current + Math.sign(direction) + windows.length) % windows.length]
}

export function nearestDashboard(windows, rotation, focusLift = 0) {
  if (!windows.length) return null
  return windows.reduce((nearest, window) => {
    const target = sphereFocusRotation(window, focusLift)
    const dx = target.x - rotation.x
    const dy = nearestAngle(target.y, rotation.y) - rotation.y
    const score = dx * dx + dy * dy
    return !nearest || score < nearest.score ? { window, score } : nearest
  }, null).window
}
