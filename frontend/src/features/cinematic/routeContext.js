// The route's outlet is resolved by Shell in the primary React Router tree
// before its element is mounted inside Drei's independent Html React root.
export function getSphereBridgeRouteContext(parentRoute) {
  return {
    ...parentRoute,
    outlet: null,
  }
}
