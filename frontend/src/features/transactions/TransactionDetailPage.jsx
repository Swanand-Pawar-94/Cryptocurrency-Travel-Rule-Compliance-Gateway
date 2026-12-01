import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, Clock3, Eye, ShieldAlert, XCircle } from 'lucide-react'
import { endpoints, apiError } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { Card, ErrorPanel, Loading, Modal, PageHeading, StatusBadge } from '../../components/ui'
import StatusTimeline from '../../components/StatusTimeline'
import { amount, dateTime, shortId } from '../../utils/format'

export default function TransactionDetailPage() {
  const { requestId } = useParams()
  const toast = useToast()
  const { user } = useAuth()
  const [busy, setBusy] = useState(false)
  const [confirmStatus, setConfirmStatus] = useState(null)
  const [decision, setDecision] = useState(null)
  const [decisionNote, setDecisionNote] = useState('')
  const [adminNote, setAdminNote] = useState('')
  const [payload, setPayload] = useState(null)
  const [showPayload, setShowPayload] = useState(false)
  const { data, loading, error, reload } = useLoad(async () => (await endpoints.request(requestId)).data, [requestId])

  useEffect(() => { setPayload(null); setShowPayload(false); setDecision(null); setConfirmStatus(null) }, [requestId])

  const canReview = user?.role === 'ADMIN' && ['ACKNOWLEDGED', 'REVIEW_REQUIRED'].includes(data?.status)
  const canReceive = data?.is_receiver && ['TRANSMITTED', 'REVIEW_REQUIRED'].includes(data?.status)
  async function changeStatus(status) {
    setBusy(true)
    try {
      await endpoints.updateRequest(requestId, { status, note: adminNote.trim() || undefined })
      toast('Request status updated.', 'success'); setConfirmStatus(null); setAdminNote(''); await reload()
    } catch (err) { toast(apiError(err), 'error') } finally { setBusy(false) }
  }
  async function decide(status) {
    setBusy(true)
    try {
      await endpoints.decideRequest(requestId, { status, note: decisionNote.trim() || undefined })
      toast(status === 'ACKNOWLEDGED' ? 'Receipt acknowledged.' : 'Receiver decision recorded.', 'success')
      setDecision(null); setDecisionNote(''); await reload()
    } catch (err) { toast(apiError(err), 'error') } finally { setBusy(false) }
  }
  async function openPayload() {
    setBusy(true)
    try { const response = await endpoints.requestPayload(requestId); setPayload(response.data); setShowPayload(true) }
    catch (err) { toast(apiError(err), 'error') } finally { setBusy(false) }
  }

  return <div className="page-wrap"><Link className="back-link page-back" to="/transactions"><ArrowLeft size={15}/> Back to transactions</Link>{loading ? <Loading/> : error ? <ErrorPanel message={error} onRetry={reload}/> : <>
    <PageHeading eyebrow="REQUEST DETAIL / WORKFLOW" title="Exchange request" description={`Request ${requestId}`} action={<StatusBadge status={data.status}/>}/>
    <div className="detail-grid"><div className="detail-main"><Card className="detail-summary"><div className="detail-card-head"><div><span className="section-kicker">INFORMATION EXCHANGE</span><h2>{data.transaction_reference || `Request ${shortId(requestId)}`}</h2></div><div className="asset-token">{data.asset}</div></div><div className="detail-fields"><div><span>Amount</span><strong className="detail-amount">{amount(data.amount, data.asset)}</strong></div><div><span>Blockchain/network</span><strong>{data.network || 'UNSPECIFIED'}</strong></div><div><span>Transaction reference</span><strong className="mono-text">{data.transaction_reference || 'Not returned'}</strong></div><div><span>Request ID</span><strong className="mono-text">{requestId}</strong></div><div><span>Current status</span><StatusBadge status={data.status}/></div><div><span>Standardization</span><strong>{data.standardization_version} · partial subset</strong></div></div><div className="route-banner"><div className="route-avatar">{data.sending_vasp?.name?.slice(0, 1) || 'S'}</div><div><span>Sending VASP</span><strong>{data.sending_vasp?.name || data.sending_vasp?.identifier}</strong><small>{data.sending_vasp?.identifier}</small></div><ArrowRight size={18}/><div className="route-avatar route-node-b">{data.receiving_vasp?.name?.slice(0, 1) || 'R'}</div><div><span>Receiving VASP</span><strong>{data.receiving_vasp?.name || data.receiving_vasp?.identifier}</strong><small>{data.receiving_vasp?.identifier}</small></div></div><div className="privacy-note"><ShieldAlert size={16}/><span>Identity and wallet values are encrypted at rest. Only an authenticated member of the receiving VASP can explicitly access the decrypted exchange payload.</span></div><div className="approval-note"><CheckCircle2 size={16}/><span>Exchange status reflects information delivery only. It does not approve or execute a blockchain transfer.</span></div></Card>
      {data.findings?.length > 0 && <Card className="finding-list-card"><div className="card-heading"><div><span className="section-kicker">LOCAL RULE RESULTS</span><h2>Compliance findings</h2></div><span className="record-count">Risk score {data.risk?.score ?? '—'} / 100</span></div><div className="request-findings">{data.findings.map((finding) => <div className="request-finding" key={finding.id}><div><strong>{finding.title}</strong><small>{finding.finding_type} · {finding.severity}</small></div><p>{finding.reason}</p><StatusBadge status={finding.resolution_state}/>{finding.resolution_note && <small>Resolution: {finding.resolution_note}</small>}</div>)}</div><p className="settings-help">Rules are deterministic and local. They do not perform AML or sanctions screening.</p></Card>}
      {data.is_receiver && <Card className="payload-access-card"><div><span className="section-kicker">RECEIVING VASP ACCESS</span><h3>Protected identity payload</h3><p>Access is recorded in the audit trail. The payload is fetched only after you choose to view it.</p></div><button className="btn btn-secondary" disabled={busy} onClick={openPayload}><Eye size={16}/>{busy ? 'Loading…' : payload ? 'View payload again' : 'Access payload'}</button></Card>}
      {canReceive && <Card className="aside-card review-actions receiver-actions"><div className="section-kicker">RECEIVER DECISION</div><h3>Respond to this request</h3><p>Acknowledge receipt, request review, or reject with a reason. These actions only update the information exchange.</p><label className="decision-note-label">Decision note{decision !== 'ACKNOWLEDGED' && <span> · required for review or rejection</span>}<textarea value={decisionNote} onChange={(e) => setDecisionNote(e.target.value)} maxLength={300} rows={3} placeholder="Add context for the other VASP"/></label><div className="receiver-decision-buttons"><button className="btn btn-success" disabled={busy} onClick={() => setDecision('ACKNOWLEDGED')}><CheckCircle2 size={15}/> Acknowledge</button><button className="btn btn-secondary" disabled={busy || data.status === 'REVIEW_REQUIRED' || !decisionNote.trim()} onClick={() => setDecision('REVIEW_REQUIRED')}><Clock3 size={15}/> Request review</button><button className="btn btn-danger" disabled={busy || !decisionNote.trim()} onClick={() => setDecision('REJECTED')}><XCircle size={15}/> Reject</button></div></Card>}
      <Card className="history-card"><div className="card-heading"><div><span className="section-kicker">LIFECYCLE</span><h2>Status history</h2></div><span className="history-count">{data.history?.length || 0} EVENTS</span></div><StatusTimeline history={data.history}/></Card></div>
      <div className="detail-aside"><Card className="aside-card"><div className="section-kicker">REQUEST OVERVIEW</div><h3>Exchange metadata</h3><div className="aside-line"><span>Asset / network</span><strong>{data.asset} · {data.network || 'UNSPECIFIED'}</strong></div><div className="aside-line"><span>Amount</span><strong>{amount(data.amount, data.asset)}</strong></div><div className="aside-line"><span>Last update</span><strong>{dateTime(data.history?.at(-1)?.at)}</strong></div><div className="aside-line"><span>Exchange approval</span><strong className="text-muted">Not provided</strong></div></Card>
      {canReview && <Card className="aside-card review-actions"><div className="section-kicker">ADMIN REVIEW</div><h3>Update workflow</h3><p>These controls change information-exchange status only. Rejections and review requests need a reason.</p>{data.status === 'ACKNOWLEDGED' && <><button className="btn btn-secondary full" disabled={busy} onClick={() => setConfirmStatus('REVIEW_REQUIRED')}><Clock3 size={16}/> Require review</button><button className="btn btn-success full" disabled={busy} onClick={() => setConfirmStatus('COMPLETED')}><CheckCircle2 size={16}/> Complete exchange</button></>}<button className="btn btn-danger full" disabled={busy} onClick={() => setConfirmStatus('REJECTED')}><XCircle size={16}/> Reject exchange</button></Card>}
      {data.status === 'REJECTED' && <Card className="aside-card reject-card"><XCircle size={19}/><strong>Exchange rejected</strong><p>This is a terminal workflow status.</p></Card>}{data.status === 'COMPLETED' && <Card className="aside-card complete-card"><CheckCircle2 size={19}/><strong>Information exchange completed</strong><p>This does not indicate blockchain transaction approval.</p></Card>}</div></div>
    {confirmStatus && <Modal title={`Confirm ${confirmStatus.replaceAll('_', ' ').toLowerCase()}`} description="This changes the compliance information-exchange workflow status." onClose={() => setConfirmStatus(null)}><p className="modal-copy">This action does not approve, reject, or initiate the blockchain transfer.</p>{['REVIEW_REQUIRED', 'REJECTED'].includes(confirmStatus) && <label className="decision-note-label">Reason<textarea value={adminNote} onChange={(e) => setAdminNote(e.target.value)} maxLength={300} rows={3} placeholder="Explain the administrator decision"/></label>}<div className="modal-actions"><button className="btn btn-ghost" onClick={() => setConfirmStatus(null)}>Cancel</button><button className={`btn ${confirmStatus === 'REJECTED' ? 'btn-danger' : 'btn-primary'}`} disabled={busy || (['REVIEW_REQUIRED', 'REJECTED'].includes(confirmStatus) && !adminNote.trim())} onClick={() => changeStatus(confirmStatus)}>{busy ? 'Updating…' : 'Confirm update'}</button></div></Modal>}
    {decision && <Modal title={`Confirm ${decision.replaceAll('_', ' ').toLowerCase()}`} description="This records the receiving VASP response." onClose={() => setDecision(null)}><p className="modal-copy">The gateway will record this decision in the request history and audit log. It does not authorize a blockchain transfer.</p>{decisionNote.trim() && <p className="decision-confirm-note">{decisionNote.trim()}</p>}<div className="modal-actions"><button className="btn btn-ghost" onClick={() => setDecision(null)}>Cancel</button><button className={`btn ${decision === 'REJECTED' ? 'btn-danger' : 'btn-primary'}`} disabled={busy || (decision !== 'ACKNOWLEDGED' && !decisionNote.trim())} onClick={() => decide(decision)}>{busy ? 'Saving…' : 'Confirm decision'}</button></div></Modal>}
    {showPayload && payload && <Modal wide title="Decrypted exchange payload" description="Visible to the receiving VASP. Payload access is recorded in the audit log." onClose={() => setShowPayload(false)}><pre className="payload-preview">{JSON.stringify(payload, null, 2)}</pre><div className="modal-actions"><button className="btn btn-secondary" onClick={() => setShowPayload(false)}>Close</button></div></Modal>}
  </>}</div>
}
