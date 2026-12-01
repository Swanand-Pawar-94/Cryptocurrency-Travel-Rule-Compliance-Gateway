import assert from 'node:assert/strict'
import test from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { Outlet, UNSAFE_RouteContext as RouteContext, useOutlet } from 'react-router-dom'
import { getSphereBridgeRouteContext } from './routeContext.js'

const routeContext = {
  outlet: React.createElement('strong', null, 'Resolved dashboard'),
  matches: [],
  isDataRoute: false,
}

function ResolvedOutletInHtmlRoot() {
  const resolvedOutlet = useOutlet()
  return React.createElement(RouteContext.Provider, {
    value: getSphereBridgeRouteContext(routeContext),
  }, resolvedOutlet)
}

function OutletInsideHtmlRoot() {
  return React.createElement(RouteContext.Provider, {
    value: getSphereBridgeRouteContext(routeContext),
  }, React.createElement(Outlet))
}

test('resolving Outlet before the detached sphere root preserves dashboard content', () => {
  const html = renderToStaticMarkup(React.createElement(
    RouteContext.Provider,
    { value: routeContext },
    React.createElement(ResolvedOutletInHtmlRoot),
  ))

  assert.match(html, /Resolved dashboard/)
})

test('re-evaluating Outlet inside the detached root reproduces the blank dashboard', () => {
  const html = renderToStaticMarkup(React.createElement(
    RouteContext.Provider,
    { value: routeContext },
    React.createElement(OutletInsideHtmlRoot),
  ))

  assert.equal(html, '')
})
