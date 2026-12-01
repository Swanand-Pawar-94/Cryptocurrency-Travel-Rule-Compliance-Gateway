import { useCallback, useEffect, useRef, useState } from 'react'
import { gsap } from 'gsap'
import { sphereFocusRotation, sphereWindows } from '../sphereConfig'
import { adjacentDashboard, nearestDashboard } from '../sphereInteraction'

const HOME_ROTATION = { x: 0, y: -0.14 }
const DRAG_THRESHOLD = 7
const DRAG_SENSITIVITY = 0.004
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const nearestAngle = (angle, current) => angle + Math.PI * 2 * Math.round((current - angle) / (Math.PI * 2))

export default function useSphereControls({
  selectedWindow,
  onSelectWindow,
  onClearSelection,
  onNavigateWindow,
  windows = sphereWindows,
  reducedMotion = false,
  focusLift = 0,
}) {
  const viewportRef = useRef(null)
  const targetRotation = useRef({ ...HOME_ROTATION })
  const drag = useRef(null)
  const inertia = useRef({ x: 0, y: 0 })
  const snapPending = useRef(false)
  const suppressClickUntil = useRef(0)
  const lastWheelStep = useRef(-Infinity)
  const [isDragging, setIsDragging] = useState(false)
  const [direction, setDirection] = useState({ pitch: 0, yaw: 0 })

  const focusWindow = useCallback((id) => {
    const item = windows.find((window) => window.id === id)
    if (!item) return
    snapPending.current = false
    inertia.current = { x: 0, y: 0 }
    onSelectWindow(id)
    const desired = sphereFocusRotation(item, focusLift)
    const desiredY = nearestAngle(desired.y, targetRotation.current.y)
    gsap.killTweensOf(targetRotation.current)
    if (reducedMotion) Object.assign(targetRotation.current, { x: desired.x, y: desiredY })
    else gsap.to(targetRotation.current, { x: desired.x, y: desiredY, duration: 0.82, ease: 'power3.out', overwrite: true })
  }, [focusLift, onSelectWindow, reducedMotion, windows])

  const resetView = useCallback(() => {
    snapPending.current = false
    inertia.current = { x: 0, y: 0 }
    onClearSelection()
    gsap.killTweensOf(targetRotation.current)
    if (reducedMotion) Object.assign(targetRotation.current, HOME_ROTATION)
    else gsap.to(targetRotation.current, { ...HOME_ROTATION, duration: 0.8, ease: 'power3.out', overwrite: true })
  }, [onClearSelection, reducedMotion])

  const navigateStep = useCallback((step) => {
    const next = adjacentDashboard(windows, selectedWindow, step)
    if (!next) return
    focusWindow(next.id)
    onNavigateWindow?.(next)
  }, [focusWindow, onNavigateWindow, selectedWindow, windows])

  const snapToNearest = useCallback(() => {
    const nearest = nearestDashboard(windows, targetRotation.current, focusLift)
    if (!nearest) return
    focusWindow(nearest.id)
    onNavigateWindow?.(nearest)
  }, [focusLift, focusWindow, onNavigateWindow, windows])

  useEffect(() => {
    const element = viewportRef.current
    if (!element) return undefined
    const body = document.body

    const onPointerDown = (event) => {
      if (!element.contains(event.target) || drag.current) return
      if (event.pointerType === 'mouse' && event.button !== 0) return
      if (event.isPrimary === false) return
      suppressClickUntil.current = 0
      if (event.target.closest?.('.sphere-workspace-controls, .sphere-workspace-label, input, textarea, select, [contenteditable="true"]')) return

      drag.current = {
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY,
        lastDx: 0,
        lastDy: 0,
        mode: 'pending',
        scrollTarget: event.target.closest?.('.sphere-dashboard-window-content') || null,
      }
      body.classList.add('sphere-gesture-pending')
    }

    const onPointerMove = (event) => {
      const active = drag.current
      if (!active || active.pointerId !== event.pointerId) return
      const dx = event.clientX - active.lastX
      const dy = event.clientY - active.lastY
      active.lastX = event.clientX
      active.lastY = event.clientY
      const totalX = event.clientX - active.startX
      const totalY = event.clientY - active.startY

      if (active.mode === 'pending' && Math.hypot(totalX, totalY) >= DRAG_THRESHOLD) {
        const touchScroll = active.pointerType === 'touch'
          && active.scrollTarget
          && Math.abs(totalY) > Math.abs(totalX)
        active.mode = touchScroll ? 'content-scroll' : 'sphere'
        snapPending.current = false
        inertia.current = { x: 0, y: 0 }
        if (active.mode === 'sphere') {
          gsap.killTweensOf(targetRotation.current)
          setIsDragging(true)
        }
        try { element.setPointerCapture(event.pointerId) } catch { /* The pointer may have been canceled by the browser. */ }
      }

      if (active.mode === 'sphere') {
        event.preventDefault()
        active.lastDx = dx
        active.lastDy = dy
        targetRotation.current.y += dx * DRAG_SENSITIVITY
        targetRotation.current.x = clamp(targetRotation.current.x - dy * DRAG_SENSITIVITY, -1.42, 1.42)
      } else if (active.mode === 'content-scroll') {
        event.preventDefault()
        active.scrollTarget.scrollTop -= dy
      }
    }

    const finishPointer = (event) => {
      const active = drag.current
      if (!active || active.pointerId !== event.pointerId) return
      if (active.mode === 'sphere') {
        inertia.current = { x: -active.lastDy * 0.025, y: active.lastDx * 0.025 }
        snapPending.current = true
        suppressClickUntil.current = Date.now() + 350
        setIsDragging(false)
      } else if (active.mode === 'content-scroll') {
        suppressClickUntil.current = Date.now() + 350
      }
      drag.current = null
      body.classList.remove('sphere-gesture-pending')
      if (element.hasPointerCapture?.(event.pointerId)) element.releasePointerCapture(event.pointerId)
    }

    const onClickCapture = (event) => {
      if (Date.now() > suppressClickUntil.current) return
      suppressClickUntil.current = 0
      event.preventDefault()
      event.stopPropagation()
      event.stopImmediatePropagation?.()
    }

    const onWheel = (event) => {
      if (!element.contains(event.target)) return
      const target = event.target
      if (target.closest?.('.sphere-workspace-controls, .sphere-workspace-label, input, textarea, select')) return
      const inDashboard = target.closest?.('.sphere-dashboard-window-content')
      const vertical = !event.shiftKey && Math.abs(event.deltaY) >= Math.abs(event.deltaX)
      if (inDashboard && vertical) {
        const canScroll = event.deltaY < 0
          ? inDashboard.scrollTop > 0
          : inDashboard.scrollTop + inDashboard.clientHeight < inDashboard.scrollHeight - 1
        if (canScroll) return
      }

      const delta = event.shiftKey
        ? (event.deltaY || event.deltaX)
        : Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY
      if (Math.abs(delta) < 24) return
      event.preventDefault()
      const now = performance.now()
      if (now - lastWheelStep.current < 650) return
      lastWheelStep.current = now
      navigateStep(delta > 0 ? 1 : -1)
    }

    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('pointermove', onPointerMove, { capture: true, passive: false })
    window.addEventListener('pointerup', finishPointer, true)
    window.addEventListener('pointercancel', finishPointer, true)
    window.addEventListener('click', onClickCapture, true)
    element.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('pointermove', onPointerMove, true)
      window.removeEventListener('pointerup', finishPointer, true)
      window.removeEventListener('pointercancel', finishPointer, true)
      window.removeEventListener('click', onClickCapture, true)
      element.removeEventListener('wheel', onWheel)
      body.classList.remove('sphere-gesture-pending')
    }
  }, [navigateStep])

  useEffect(() => () => gsap.killTweensOf(targetRotation.current), [])

  useEffect(() => {
    const interval = window.setInterval(() => {
      setDirection({
        pitch: Math.round(targetRotation.current.x * 180 / Math.PI),
        yaw: Math.round(((targetRotation.current.y * 180 / Math.PI) % 360 + 360) % 360),
      })
    }, 160)
    return () => window.clearInterval(interval)
  }, [])

  const onKeyDown = useCallback((event) => {
    if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
    const step = event.shiftKey ? 0.28 : 0.16
    if (event.key === 'ArrowUp') { event.preventDefault(); targetRotation.current.x = clamp(targetRotation.current.x - step, -1.42, 1.42) }
    if (event.key === 'ArrowDown') { event.preventDefault(); targetRotation.current.x = clamp(targetRotation.current.x + step, -1.42, 1.42) }
    if (event.key === 'ArrowLeft') { event.preventDefault(); targetRotation.current.y -= step }
    if (event.key === 'ArrowRight') { event.preventDefault(); targetRotation.current.y += step }
    if (event.key === 'Escape' && selectedWindow) resetView()
    if (event.key === 'Home') resetView()
  }, [resetView, selectedWindow])

  return {
    viewportRef,
    targetRotation,
    inertia,
    snapPending,
    isDragging,
    direction,
    focusWindow,
    navigateStep,
    snapToNearest,
    resetView,
    onKeyDown,
  }
}
