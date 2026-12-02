const ALPHA_IDS = ['ALPHA-DEMO-001', 'EXCHANGE-ALPHA']

export function selectAlphaDemoRoute(user, vasps) {
  if (!Array.isArray(vasps)) return null
  const active = vasps.filter((vasp) => vasp?.status === 'ACTIVE' && vasp.identifier)
  const sender = user?.role === 'VASP' && ALPHA_IDS.includes(user.vasp_identifier)
    ? active.find((vasp) => vasp.identifier === user.vasp_identifier)
    : active.find((vasp) => ALPHA_IDS.includes(vasp.identifier))
  if (!sender) return null
  const receiver = active.find((vasp) => vasp.identifier === 'BETA-DEMO-001' && vasp.identifier !== sender.identifier)
    || active.find((vasp) => vasp.identifier === 'EXCHANGE-BETA' && vasp.identifier !== sender.identifier)
    || active.find((vasp) => vasp.identifier !== sender.identifier)
  return receiver ? { sender, receiver } : null
}

export function canInitiateAlphaDemo(user, route) {
  if (!route) return false
  if (user?.role === 'ADMIN') return true
  return user?.role === 'VASP' && ALPHA_IDS.includes(user.vasp_identifier) && user.vasp_identifier === route.sender.identifier
}
