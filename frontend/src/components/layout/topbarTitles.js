const fixedTitles = {
  '/dashboard': ['Operations overview', 'Monitoring'],
  '/transactions': ['Transactions', 'Workflow'],
  '/transactions/new': ['New exchange', 'Workflow'],
  '/received': ['Received requests', 'Workflow'],
  '/compliance': ['Compliance center', 'Review queue'],
  '/vasps': ['VASP network', 'Directory'],
  '/identity': ['Identity information', 'Data standard'],
  '/risk': ['Risk monitoring', 'Signals'],
  '/audit': ['Audit trail', 'Governance'],
  '/analytics': ['Analytics', 'Reporting'],
  '/settings': ['Settings', 'Account'],
  '/admin/users': ['User management', 'Administration'],
  '/unauthorized': ['Access restricted', 'Security'],
}

export function resolveTopbarTitle(pathname) {
  if (fixedTitles[pathname]) return fixedTitles[pathname]
  if (/^\/transactions\/[^/]+$/.test(pathname)) return ['Transaction detail', 'Workflow']
  if (/^\/vasps\/[^/]+$/.test(pathname)) return ['VASP profile', 'Directory']
  return ['Gateway console', 'Northstar']
}
