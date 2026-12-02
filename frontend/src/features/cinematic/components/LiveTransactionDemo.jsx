import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, Check, CircleAlert, Clock3, Inbox, LockKeyhole, Play, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import { useAuth } from '../../../context/AuthContext'
import { apiError, endpoints } from '../../../services/api'
import { positiveAmountError } from '../../../utils/decimalAmount.js'
import { canInitiateAlphaDemo, selectAlphaDemoRoute } from '../demoRoute.js'
import { getBackendWorkflowEvents, getWorkflowStatus, shouldPollWorkflowStatus } from '../backendWorkflow.js'
import './backendWorkflow.css'

const REQUEST_SESSION_KEY = 'northstar_demo_request_id'

const identity = (family, given, customerId) => ({
  naturalPerson: {
    name: { nameIdentifier: [{ primaryIdentifier: family, secondaryIdentifier: given, nameIdentifierType: 'LEGL' }] },
    customerIdentification: customerId,
  },
})

function prettyStatus(status) {
  return status ? status.replaceAll('_', ' ') : 'Not available'
}

function displayTime(value) {
  if (!value) return 'Time not returned'
  const parsed = new Date(value)
  return Number.isNaN(parsed.getTime()) ? 'Time not returned' : parsed.toLocaleString()
}

export default function LiveTransactionDemo() {
  const { user } = useAuth()
  const [vaspDirectory, setVaspDirectory] = useState(null)
  const [directoryError, setDirectoryError] = useState('')
  const [scenario, setScenario] = useState('STANDARD')
  const [asset, setAsset] = useState('BTC')
  const [amount, setAmount] = useState('0.042')
  const [network, setNetwork] = useState('BITCOIN')
  const [requestId, setRequestId] = useState(() => window.sessionStorage.getItem(REQUEST_SESSION_KEY) || '')
  const [createResponse, setCreateResponse] = useState(null)
  const [requestDetail, setRequestDetail] = useState(null)
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const [refreshCycle, setRefreshCycle] = useState(0)
  const [requestError, setRequestError] = useState('')
  const [detailError, setDetailError] = useState('')

  const amountError = positiveAmountError(amount)
  const networkError = !/^[A-Za-z0-9._-]{2,32}$/.test(network.trim())
  const demoRoute = selectAlphaDemoRoute(user, vaspDirectory)
  const canSend = canInitiateAlphaDemo(user, demoRoute)
  const currentStatus = getWorkflowStatus(requestDetail, createResponse)
  const events = useMemo(() => getBackendWorkflowEvents(requestDetail), [requestDetail])
  const returnedRiskIndicators = requestDetail?.risk?.indicators ?? createResponse?.risk_indicators
  const riskIndicators = Array.isArray(returnedRiskIndicators) ? returnedRiskIndicators : []
  const reviewSignalSelected = scenario === 'REVIEW' && network.trim().toUpperCase() === 'NORTHSTAR-DEMO-REVIEW'

  useEffect(() => {
    let current = true
    endpoints.vasps({ status: 'ACTIVE' })
      .then(({ data }) => { if (current) setVaspDirectory(Array.isArray(data) ? data : []) })
      .catch((error) => { if (current) { setVaspDirectory([]); setDirectoryError(apiError(error)) } })
    return () => { current = false }
  }, [])

  const refreshRequest = useCallback(async () => {
    if (!requestId) return
    setRefreshing(true)
    try {
      const { data } = await endpoints.request(requestId)
      setRequestDetail(data)
      setDetailError('')
    } catch (error) {
      setDetailError(apiError(error))
    } finally {
      setRefreshing(false)
      setRefreshCycle((cycle) => cycle + 1)
    }
  }, [requestId])

  useEffect(() => { void refreshRequest() }, [refreshRequest])

  useEffect(() => {
    if (!requestId || !shouldPollWorkflowStatus(currentStatus)) return undefined
    const timer = window.setTimeout(() => { void refreshRequest() }, 5000)
    return () => window.clearTimeout(timer)
  }, [requestId, currentStatus, refreshCycle, refreshRequest])

  async function sendRequest() {
    if (!canSend || amountError || networkError || busy) return
    setBusy(true)
    setRequestError('')
    try {
      const reference = `NORTHSTAR-DEMO-${crypto.randomUUID()}`
      const payload = {
        receiving_vasp_identifier: demoRoute.receiver.identifier,
        asset,
        network: network.trim().toUpperCase(),
        amount: amount.trim(),
        wallet_address: 'bc1qfictionaltravelrulegateway000000000000000',
        transaction_reference: reference,
        originator: identity('Chen', 'Maya', 'DEMO-ORIGINATOR-001'),
        beneficiary: identity('Rivera', 'Leo', 'DEMO-BENEFICIARY-002'),
      }
      const { data } = await endpoints.createRequest(payload, crypto.randomUUID())
      setRequestDetail(null)
      setDetailError('')
      setCreateResponse(data)
      window.sessionStorage.setItem(REQUEST_SESSION_KEY, data.request_id)
      setRequestId(data.request_id)
    } catch (error) {
      setRequestError(apiError(error))
    } finally {
      setBusy(false)
    }
  }

  function chooseScenario(value) {
    setScenario(value)
    setNetwork(value === 'REVIEW' ? 'NORTHSTAR-DEMO-REVIEW' : 'BITCOIN')
  }

  function clearView() {
    window.sessionStorage.removeItem(REQUEST_SESSION_KEY)
    setRequestId('')
    setRequestDetail(null)
    setCreateResponse(null)
    setDetailError('')
    setRequestError('')
  }

  const initiated = events.some((event) => event.to === 'INITIATED')
  const transmitted = events.some((event) => event.to === 'TRANSMITTED')
    || ['TRANSMITTED', 'ACKNOWLEDGED', 'REVIEW_REQUIRED', 'REJECTED', 'COMPLETED'].includes(currentStatus)
  const receiverResponded = events.some((event) => ['ACKNOWLEDGED', 'REVIEW_REQUIRED', 'REJECTED'].includes(event.to))
    || ['ACKNOWLEDGED', 'REVIEW_REQUIRED', 'REJECTED', 'COMPLETED'].includes(currentStatus)

  return <section className="workflow-demo" aria-labelledby="workflow-demo-title">
    <header className="workflow-demo-header">
      <div>
        <span className="section-kicker">DEMO WORKSPACE / BACKEND-DRIVEN EXCHANGE</span>
      <h2 id="workflow-demo-title">{demoRoute?.sender.name || 'VASP unavailable'} <ArrowRight size={19}/> {demoRoute?.receiver.name || 'VASP unavailable'}</h2>
        <p>Submit a fictional request to the authenticated gateway and follow the persisted lifecycle.</p>
      </div>
      <span className="workflow-demo-tag"><ShieldCheck size={14}/> LOCAL DEMO ADAPTER</span>
    </header>

    <div className="workflow-demo-route" aria-label="Exchange Alpha sends information through the Northstar gateway to Exchange Beta">
      <div className={initiated ? 'is-reached' : ''}><span className="workflow-node-mark">A</span><span><small>SENDING VASP</small><strong>{demoRoute?.sender.name || 'Directory unavailable'}</strong></span></div>
      <span className={`workflow-route-line${transmitted ? ' is-reached' : ''}`} aria-hidden="true"/>
      <div className={transmitted ? 'is-reached' : ''}><span className="workflow-node-mark"><LockKeyhole size={15}/></span><span><small>INFORMATION RELAY</small><strong>Northstar Gateway</strong></span></div>
      <span className={`workflow-route-line${receiverResponded ? ' is-reached' : ''}`} aria-hidden="true"/>
      <div className={receiverResponded ? 'is-reached' : ''}><span className="workflow-node-mark workflow-node-beta">B</span><span><small>RECEIVING VASP</small><strong>{demoRoute?.receiver.name || 'Directory unavailable'}</strong></span></div>
    </div>

    <div className="workflow-demo-panel workflow-api-panel" aria-labelledby="api-demo-title">
      <div className="workflow-panel-heading">
        <div><span className="section-kicker">AUTHENTICATED GATEWAY API</span><h3 id="api-demo-title">Create and monitor a demo request</h3></div>
        <span className={`workflow-status ${canSend ? 'is-active' : ''}`}>{canSend ? 'SENDER ACCESS' : 'BETA INBOX / READ ONLY'}</span>
      </div>

      <p className="workflow-help">Only API responses and persisted request history advance the route. Maya Chen and Leo Rivera are fictional; identity details are sent to the backend, encrypted there, and not shown in this panel.</p>

      {directoryError && <div className="workflow-live-error" role="status"><CircleAlert size={15}/><span><strong>VASP directory unavailable</strong><small>{directoryError}</small></span></div>}
      {canSend ? <div className="workflow-demo-inputs">
        <label>Backend scenario<select value={scenario} onChange={(event) => chooseScenario(event.target.value)} disabled={busy}><option value="STANDARD">Standard catalog input</option><option value="REVIEW">Unrecognized network review signal</option></select></label>
        <label>Fictional asset<select value={asset} onChange={(event) => setAsset(event.target.value)} disabled={busy}><option>BTC</option><option>ETH</option><option>USDC</option><option>USDT</option></select></label>
        <label>Fictional amount<input type="text" inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} aria-invalid={Boolean(amountError)} disabled={busy}/></label>
        <label>Network sent to API<input type="text" value={network} onChange={(event) => setNetwork(event.target.value.toUpperCase())} maxLength={32} aria-invalid={networkError} disabled={busy}/></label>
      </div> : <div className="workflow-access-note"><LockKeyhole size={15}/><span>{user?.role === 'VASP' && ['BETA-DEMO-001', 'EXCHANGE-BETA'].includes(user.vasp_identifier) ? 'Receiver decisions are made by Exchange Beta in its protected inbox.' : directoryError ? 'The API directory could not be loaded, so this interactive route is unavailable.' : 'An active Exchange Alpha member or administrator can create a request when the API directory includes a distinct active receiver.'}</span></div>}

      {amountError && canSend && <p className="workflow-field-error" role="alert">{amountError}</p>}
      {networkError && canSend && <p className="workflow-field-error" role="alert">Enter a network identifier with 2–32 letters, digits, dots, underscores, or hyphens.</p>}
      {reviewSignalSelected && canSend && <p className="workflow-scenario-note">This uses a network outside the default local catalog to exercise backend review rules. The configured backend decides the actual result; no review status is assumed.</p>}

      <div className="workflow-demo-actions">
        {canSend && <button className="btn btn-primary btn-sm" type="button" onClick={sendRequest} disabled={busy || Boolean(amountError || networkError)}>{busy ? <RefreshCw className="spin" size={14}/> : <Play size={14}/>} {busy ? 'Waiting for API…' : 'Create API-backed request'}</button>}
        {user?.role === 'VASP' && <Link className="btn btn-secondary btn-sm" to="/received"><Inbox size={14}/> Open my VASP inbox</Link>}
        {requestId && <button className="btn btn-ghost btn-sm" type="button" onClick={() => { void refreshRequest() }} disabled={refreshing}><RefreshCw className={refreshing ? 'spin' : ''} size={14}/> Refresh server state</button>}
        {requestId && <button className="btn btn-ghost btn-sm" type="button" onClick={clearView}><Trash2 size={14}/> Clear this view</button>}
      </div>

      {requestError && <div className="workflow-live-error" role="alert"><CircleAlert size={15}/><span><strong>Gateway rejected the request</strong><small>{requestError}</small></span></div>}

      {requestId && <div className="workflow-api-result" aria-live="polite">
        <div className="workflow-result-heading"><span className="section-kicker">PERSISTED GATEWAY REQUEST</span><strong className="workflow-current-status">{prettyStatus(currentStatus)}</strong></div>
        {detailError && <div className="workflow-live-error" role="alert"><CircleAlert size={15}/><span><strong>Request details could not be refreshed</strong><small>{detailError} The creation response and request reference are retained.</small></span></div>}
        {requestDetail && <>
          <div><span>Transaction reference</span><strong>{requestDetail.transaction_reference || 'Not returned'}</strong></div>
          <div><span>Amount / asset / network</span><strong>{requestDetail.amount} {requestDetail.asset} · {requestDetail.network || 'UNSPECIFIED'}</strong></div>
          <div><span>Standardization</span><strong>{requestDetail.standardization_version || 'Not returned'} · supported subset</strong></div>
          <div><span>Risk indicators</span><strong>{riskIndicators.length ? riskIndicators.join(', ') : 'None returned'}</strong></div>
          <div className="workflow-request-reference"><span>Request ID</span><code>{requestId}</code></div>
          {requestDetail.findings?.length > 0 && <div className="workflow-findings"><strong>Backend findings</strong>{requestDetail.findings.map((finding) => <p key={finding.id}><b>{finding.severity} · {finding.title}</b><small>{finding.reason}</small></p>)}</div>}
          <ol className="workflow-event-list" aria-label="Persisted gateway status history">
            {events.length ? events.map((event, index) => <li key={`${event.to}-${event.at}-${index}`}><span className="workflow-event-check"><Check size={12}/></span><span><strong>{prettyStatus(event.to)}</strong><small>{event.from ? `${prettyStatus(event.from)} → ${prettyStatus(event.to)} · ` : ''}{displayTime(event.at)}{event.note ? ` · ${event.note}` : ''}</small></span></li>) : <li><span className="workflow-event-check"><Activity size={12}/></span><span><strong>Status history unavailable</strong><small>No lifecycle events were returned by the current API response.</small></span></li>}
          </ol>
        </>}
        {!requestDetail && !detailError && <p>Loading request metadata and status history from the gateway…</p>}
        <div className="workflow-next-step"><Clock3 size={14}/><span>{currentStatus === 'TRANSMITTED' || currentStatus === 'REVIEW_REQUIRED' ? 'Sign in as Exchange Beta, open Received Requests, then acknowledge, request review, or reject with a reason.' : currentStatus === 'ACKNOWLEDGED' ? 'Beta acknowledged receipt. An administrator may complete the information-exchange workflow after review.' : currentStatus === 'REJECTED' ? 'Beta rejected this information request. The rejected record remains in history; correction and retry creates a separate request.' : currentStatus === 'COMPLETED' ? 'The information-exchange workflow is complete. This does not approve or execute a blockchain transfer.' : 'The server response is shown above; no local status is being inferred.'}</span></div>
        <div className="workflow-demo-actions">
          <Link className="text-link" to={`/transactions/${encodeURIComponent(requestId)}`}>Open request detail <ArrowRight size={13}/></Link>
          {user?.role === 'ADMIN' && <Link className="text-link" to="/audit">Open audit log <ArrowRight size={13}/></Link>}
          {shouldPollWorkflowStatus(currentStatus) && <span className="workflow-polling-note">Auto-refreshing every 5 seconds</span>}
        </div>
      </div>}

      <p className="workflow-correction-note">Correction and retry: edit the request inputs and submit again. Each submission gets a new transaction reference and backend record; this panel never overwrites or deletes prior requests. Clear this view only removes its request ID from this browser session.</p>
    </div>

    <div className="workflow-demo-disclaimer"><ShieldCheck size={15}/><span>COMPLETED refers only to the information-exchange workflow. This console does not approve, initiate, or execute a blockchain transfer.</span></div>
  </section>
}
