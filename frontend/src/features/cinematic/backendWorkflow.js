const ACTIVE_WORKFLOW_STATUSES = new Set(['TRANSMITTED', 'REVIEW_REQUIRED', 'ACKNOWLEDGED'])

export function shouldPollWorkflowStatus(status) {
  return ACTIVE_WORKFLOW_STATUSES.has(status)
}

/** Return only lifecycle events returned by the gateway request detail API. */
export function getBackendWorkflowEvents(detail) {
  if (!Array.isArray(detail?.history)) return []
  return detail.history.filter((event) => event && typeof event.to === 'string')
}

export function getWorkflowStatus(detail, createResponse) {
  return detail?.status || createResponse?.status || null
}
