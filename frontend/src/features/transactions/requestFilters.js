export const PAGE_SIZE = 25

export function buildRequestParams(filters, offset = 0) {
  const params = { limit: PAGE_SIZE, offset, sort_by: filters.sortBy || 'created_at', sort_order: filters.sortOrder || 'desc' }
  const fields = {
    search: filters.search?.trim(),
    status: filters.status,
    direction: filters.direction,
    risk_band: filters.riskBand,
    sending_vasp_identifier: filters.sendingVasp,
    receiving_vasp_identifier: filters.receivingVasp,
    asset: filters.asset?.trim().toUpperCase(),
    created_from: filters.createdFrom,
    created_to: filters.createdTo,
  }
  for (const [key, value] of Object.entries(fields)) {
    if (value && value !== 'ALL') params[key] = value
  }
  return params
}
