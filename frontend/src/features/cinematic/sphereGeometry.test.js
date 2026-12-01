import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { FOCUS_LIFT, SPHERE_RADIUS, SPHERE_ROTATION_ORDER, WINDOW_RADIUS, sphereFocusRotation, sphereWindowPosition, sphereWindows } from './sphereConfig.js'
import { AUTH_CAMERA_FOV, AUTH_CAMERA_Z, AUTH_WINDOW_RADIUS, authenticatedWindows, resolveDashboardWindow } from './authenticatedSphereConfig.js'
import { getSphereBridgeRouteContext } from './routeContext.js'
import { adjacentDashboard, dashboardPanelDistanceFactor, dashboardPanelSize, nearestDashboard } from './sphereInteraction.js'

const epsilon = 1e-9

function rotateBySphereFocus(position, rotation) {
  return new THREE.Vector3(...position)
    .applyEuler(new THREE.Euler(rotation.x, rotation.y, 0, SPHERE_ROTATION_ORDER))
    .toArray()
}

test('the eight information windows have unique positions on the sphere shell', () => {
  assert.equal(sphereWindows.length, 8)
  assert.equal(new Set(sphereWindows.map((window) => window.id)).size, 8)

  for (const definition of sphereWindows) {
    const position = sphereWindowPosition(definition)
    assert.equal(position.length, 3)
    assert.ok(Math.abs(Math.hypot(...position) - WINDOW_RADIUS) < epsilon, definition.id)
    assert.ok(Math.abs(Math.hypot(...sphereWindowPosition(definition, SPHERE_RADIUS)) - SPHERE_RADIUS) < epsilon, definition.id)
  }
})

test('focusing any window turns its normal toward the camera with a small lift', () => {
  for (const definition of sphereWindows) {
    const rotation = sphereFocusRotation(definition)
    const focused = rotateBySphereFocus(sphereWindowPosition(definition, 1), rotation)

    assert.ok(Math.abs(focused[0]) < epsilon, `${definition.id} horizontal alignment`)
    assert.ok(Math.abs(focused[1] - Math.sin(FOCUS_LIFT)) < epsilon, `${definition.id} vertical lift`)
    assert.ok(Math.abs(focused[2] - Math.cos(FOCUS_LIFT)) < epsilon, `${definition.id} faces camera`)
  }
})

test('authenticated dashboard windows focus directly toward the camera', () => {
  for (const definition of authenticatedWindows) {
    const rotation = sphereFocusRotation(definition, 0)
    const focused = rotateBySphereFocus(sphereWindowPosition(definition, 1), rotation)

    assert.ok(Math.abs(focused[0]) < epsilon, `${definition.id} horizontal alignment`)
    assert.ok(Math.abs(focused[1]) < epsilon, `${definition.id} centered vertically`)
    assert.ok(Math.abs(focused[2] - 1) < epsilon, `${definition.id} faces camera`)
    assert.ok(Math.abs(Math.hypot(...sphereWindowPosition(definition, AUTH_WINDOW_RADIUS)) - AUTH_WINDOW_RADIUS) < epsilon, definition.id)
  }
})

test('received requests has a dedicated authenticated sphere window and route mapping', () => {
  const received = authenticatedWindows.find((window) => window.id === 'received')
  assert.ok(received)
  assert.equal(received.to, '/received')
  assert.equal(resolveDashboardWindow('/received').id, 'received')
  assert.equal(resolveDashboardWindow('/transactions/new').id, 'transactions')
})

test('the detached sphere route context cannot consume the already-resolved dashboard outlet', () => {
  const parentRoute = { outlet: { type: 'resolved-dashboard-route' }, matches: [{ params: {} }] }
  const bridgeRoute = getSphereBridgeRouteContext(parentRoute)

  assert.equal(bridgeRoute.outlet, null)
  assert.equal(bridgeRoute.matches, parentRoute.matches)
})

test('dashboard panel dimensions stay inside the measured main viewport and reserve overlay controls', () => {
  const desktop = dashboardPanelSize(1112, 798)
  assert.deepEqual(desktop, { width: 1080, height: 682 })
  assert.ok(desktop.width < 1112)
  assert.ok(desktop.height < 798 - 55)

  const wide = dashboardPanelSize(1920, 1200)
  assert.deepEqual(wide, { width: 1480, height: 820 })

  const narrow = dashboardPanelSize(180, 220)
  assert.deepEqual(narrow, { width: 166, height: 185 })
  assert.ok(narrow.width <= 180)
  assert.ok(narrow.height <= 220)
})

test('camera-facing dashboard panels retain their requested pixel size at the focused distance', () => {
  const distance = AUTH_CAMERA_Z - AUTH_WINDOW_RADIUS
  const distanceFactor = dashboardPanelDistanceFactor(AUTH_CAMERA_FOV, distance)
  const projectedScale = distanceFactor / (2 * Math.tan(AUTH_CAMERA_FOV * Math.PI / 360) * distance)

  assert.ok(Math.abs(projectedScale - 1) < epsilon)
})

test('previous and next spherical navigation wrap through authorized dashboards', () => {
  const windows = authenticatedWindows.filter((window) => !window.admin)
  assert.equal(adjacentDashboard(windows, 'overview', 1).id, 'transactions')
  assert.equal(adjacentDashboard(windows, 'overview', -1).id, 'settings')
  assert.equal(adjacentDashboard(windows, 'transactions', -1).id, 'overview')
})

test('drag settling selects the nearest readable dashboard window', () => {
  const target = authenticatedWindows.find((window) => window.id === 'risk')
  const focused = sphereFocusRotation(target, 0)
  assert.equal(nearestDashboard(authenticatedWindows, focused, 0).id, 'risk')
})
