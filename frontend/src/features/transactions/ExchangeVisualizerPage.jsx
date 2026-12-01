import { useEffect, useState } from 'react'
import { ArrowLeft, ArrowRight, Box } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Card, EmptyState, ErrorPanel, Loading, StatusBadge } from '../../components/ui'
import StatusTimeline from '../../components/StatusTimeline'
import { endpoints } from '../../services/api'
import { amount, dateTime, shortId } from '../../utils/format'
import { useLoad } from '../../hooks/useLoad'
import ExchangeVisualization from './ExchangeVisualization.jsx'
import './exchangeVisualizerPage.css'
import {
  EXCHANGE_VISUALIZER_REQUEST_LIMIT,
  getInitialVisualizerRequestId,
  getVisualizerReturnPath,
} from './visualizerNavigation'

function requestOption(request) {
  const reference = request.transaction_reference || shortId(request.request_id)
  const route = `${request.sending_vasp?.name || request.sending_vasp?.identifier || 'Sender'} → ${request.receiving_vasp?.name || request.receiving_vasp?.identifier || 'Receiver'}`
  return `${reference} · ${route} · ${request.status?.replaceAll('_', ' ') || 'Status unavailable'}`
}

function useRequestDetail(requestId, retryKey) {
  const [state, setState] = useState({ data: null, loading: true, error: '' })

  useEffect(() => {
    let current = true
    if (!requestId) {
      setState({ data: null, loading: false, error: '' })
      return () => { current = false }
    }
    setState({ data: null, loading: true, error: '' })
    endpoints.request(requestId)
      .then(({ data }) => { if (current) setState({ data, loading: false, error: '' }) })
      .catch((error) => { if (current) setState({ data: null, loading: false, error: error.userMessage || 'This exchange record could not be loaded for your account.' }) })
    return () => { current = false }
  }, [requestId, retryKey])

  return state
}

export default function ExchangeVisualizerPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const preferredRequestId = location.state?.requestId || ''
  const [selectedRequestId, setSelectedRequestId] = useState(preferredRequestId)
  const [detailRetryKey, setDetailRetryKey] = useState(0)
  const requestData = useLoad(async () => {
    const response = await endpoints.requests({
      limit: EXCHANGE_VISUALIZER_REQUEST_LIMIT,
      offset: 0,
      sort_by: 'created_at',
      sort_order: 'desc',
    })
    return response.data
  }, [])
  const requests = Array.isArray(requestData.data) ? requestData.data : []
  const detail = useRequestDetail(selectedRequestId, detailRetryKey)

  useEffect(() => {
    if (!selectedRequestId && requests.length) {
      setSelectedRequestId(getInitialVisualizerRequestId(requests, preferredRequestId))
    }
  }, [preferredRequestId, requests, selectedRequestId])

  function goBack() {
    navigate(getVisualizerReturnPath(location.state), { replace: true })
  }

  const selectedRow = requests.find((request) => request.request_id === selectedRequestId)

  return <div className="exchange-visualizer-page">
    <header className="exchange-visualizer-header">
      <button className="exchange-visualizer-back" type="button" onClick={goBack}><ArrowLeft size={17}/> Back to Main Workspace</button>
      <div className="exchange-visualizer-title"><span><Box size={14}/> NORTHSTAR / IMMERSIVE WORKSPACE</span><h1>3D Exchange Visualizer</h1></div>
      <label className="exchange-visualizer-picker"><span>SCOPED EXCHANGE REQUEST</span><select aria-label="Select exchange request" value={selectedRequestId} onChange={(event) => setSelectedRequestId(event.target.value)} disabled={requestData.loading || !requests.length}>
        {!requests.length && <option value="">{requestData.loading ? 'Loading visible requests…' : 'No visible requests'}</option>}
        {selectedRequestId && !selectedRow && <option value={selectedRequestId}>Selected request · {shortId(selectedRequestId)}</option>}
        {requests.map((request) => <option value={request.request_id} key={request.request_id}>{requestOption(request)}</option>)}
      </select></label>
    </header>

    {requestData.error && <div className="exchange-visualizer-list-error"><ErrorPanel message={requestData.error} onRetry={requestData.reload}/></div>}

    {requestData.loading && !selectedRequestId ? <main className="exchange-visualizer-empty"><Loading label="Loading VASP-visible exchange requests"/></main> : !selectedRequestId ? <main className="exchange-visualizer-empty"><EmptyState icon={Box} title="No exchange requests are available" description="The visualizer displays records returned by the gateway for your account. Create or receive an exchange request, then open it here." action={<Link className="btn btn-secondary" to="/transactions"><ArrowLeft size={15}/> Return to Transactions</Link>}/></main> : detail.loading ? <main className="exchange-visualizer-loading"><Loading label="Loading selected exchange details"/></main> : detail.error || !detail.data ? <main className="exchange-visualizer-empty"><ErrorPanel message={detail.error || 'The selected request did not return exchange details.'} onRetry={() => setDetailRetryKey((value) => value + 1)}/><button className="btn btn-secondary" type="button" onClick={goBack}><ArrowLeft size={15}/> Back to Main Workspace</button></main> : <main className="exchange-visualizer-content">
      <section className="exchange-visualizer-stage" aria-label="Three-dimensional request route">
        <ExchangeVisualization detail={detail.data} fullScreen/>
      </section>
      <aside className="exchange-visualizer-details">
        <Card className="exchange-visualizer-status-card">
          <div className="exchange-visualizer-status-heading"><div><span className="section-kicker">GATEWAY API STATUS</span><h2>{detail.data.transaction_reference || `Request ${shortId(detail.data.request_id)}`}</h2></div><StatusBadge status={detail.data.status}/></div>
          <div className="exchange-visualizer-route"><div><small>SENDING VASP</small><strong>{detail.data.sending_vasp?.name || detail.data.sending_vasp?.identifier || 'Not returned'}</strong></div><ArrowRight size={15}/><div><small>RECEIVING VASP</small><strong>{detail.data.receiving_vasp?.name || detail.data.receiving_vasp?.identifier || 'Not returned'}</strong></div></div>
          <div className="exchange-visualizer-facts"><div><small>Asset / amount</small><strong>{detail.data.asset || 'N/A'} · {detail.data.amount != null ? amount(detail.data.amount, detail.data.asset) : 'Not returned'}</strong></div><div><small>Network</small><strong>{detail.data.network || 'Not returned'}</strong></div><div><small>Request ID</small><strong>{detail.data.request_id}</strong></div><div><small>Last updated</small><strong>{dateTime(detail.data.updated_at)}</strong></div></div>
          <p className="exchange-visualizer-privacy">Identity payload remains protected. This view loads request metadata and status only.</p>
        </Card>
        <Card className="exchange-visualizer-history-card"><div className="exchange-visualizer-history-heading"><div><span className="section-kicker">PERSISTED API HISTORY</span><h2>Status timeline</h2></div><span>{detail.data.history?.length || 0} EVENTS</span></div><StatusTimeline history={detail.data.history}/></Card>
      </aside>
    </main>}

    <footer className="exchange-visualizer-footer"><span><i/> LIVE REQUEST METADATA · {selectedRow ? selectedRow.direction || 'SCOPED REQUEST' : 'AUTHORIZED RECORD'}</span><span>Travel Rule information exchange only · No blockchain execution</span></footer>
  </div>
}
