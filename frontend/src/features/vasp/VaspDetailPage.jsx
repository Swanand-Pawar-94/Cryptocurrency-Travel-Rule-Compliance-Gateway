import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Building2, Check, Globe2, KeyRound, ShieldCheck, Users, XCircle } from 'lucide-react'
import { endpoints, apiError } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { Card, ErrorPanel, Loading, Modal, PageHeading, StatusBadge } from '../../components/ui'

export default function VaspDetailPage() {
  const { identifier } = useParams(); const { user } = useAuth(); const toast = useToast()
  const [busy, setBusy] = useState(false); const [confirmStatus, setConfirmStatus] = useState(null); const [showEdit, setShowEdit] = useState(false); const [draft, setDraft] = useState({ name: '', jurisdiction: '' })
  const { data, loading, error, reload } = useLoad(async () => (await endpoints.vasp(identifier)).data, [identifier])
  async function update(status) {
    setBusy(true)
    try { await endpoints.setVaspStatus(identifier, status); toast(`VASP status changed to ${status}.`, 'success'); setConfirmStatus(null); await reload() }
    catch (err) { toast(apiError(err), 'error') }
    finally { setBusy(false) }
  }
  async function saveProfile(event) {
    event.preventDefault(); setBusy(true)
    try { await endpoints.updateVasp(identifier, draft); toast('VASP profile updated.', 'success'); setShowEdit(false); await reload() }
    catch (err) { toast(apiError(err), 'error') }
    finally { setBusy(false) }
  }
  return <div className="page-wrap"><Link className="back-link page-back" to="/vasps"><ArrowLeft size={15}/> Back to VASP network</Link>{loading ? <Loading/> : error ? <ErrorPanel message={error} onRetry={reload}/> : <>
    <PageHeading eyebrow="PARTICIPANT / PROFILE" title={data.name} description="Directory record and local integration state returned by the gateway." action={<StatusBadge status={data.status}/>}/>
    <div className="vasp-detail-grid"><Card className="vasp-profile-card"><div className="profile-hero"><div className="vasp-logo large-logo"><Building2 size={25}/></div><div><span className="section-kicker">REGISTERED PARTICIPANT</span><h2>{data.name}</h2><span className="vasp-id">{data.identifier}</span></div></div><div className="detail-fields"><div><span>Identifier</span><strong className="mono-text">{data.identifier}</strong></div><div><span>Jurisdiction</span><strong><Globe2 size={15}/> {data.jurisdiction}</strong></div><div><span>Registration status</span><StatusBadge status={data.status}/></div><div><span>Integration status</span><strong>{data.integration_status?.replaceAll('_', ' ')}</strong></div><div><span>Connection status</span><strong className="text-muted">{data.connection_status?.replaceAll('_', ' ')}</strong></div><div><span>VASP members</span><strong>{data.member_count}</strong></div></div><div className="privacy-note"><ShieldCheck size={16}/><span>Registered membership is distinct from a verified external connection. This build uses the local in-process adapter; no remote endpoint is connected.</span></div></Card>
      {user?.role === 'ADMIN' && <div className="vasp-admin-tools"><Card className="aside-card"><span className="section-kicker">ADMIN CONTROLS</span><h3>VASP profile</h3><p>Update directory details. The registered VASP identifier remains immutable.</p><button className="btn btn-secondary full" onClick={() => { setDraft({ name: data.name, jurisdiction: data.jurisdiction }); setShowEdit(true) }}>Edit profile</button><div className="button-stack">{data.status !== 'ACTIVE' && <button className="btn btn-success full" disabled={busy} onClick={() => setConfirmStatus('ACTIVE')}><Check size={16}/> Approve VASP</button>}{data.status !== 'SUSPENDED' && <button className="btn btn-secondary full" disabled={busy} onClick={() => setConfirmStatus('SUSPENDED')}><XCircle size={16}/> Suspend VASP</button>}{data.status !== 'REJECTED' && <button className="btn btn-danger full" disabled={busy} onClick={() => setConfirmStatus('REJECTED')}><XCircle size={16}/> Reject VASP</button>}</div></Card>
        <Card className="aside-card"><span className="section-kicker">MEMBERSHIP</span><h3>Manage members</h3><p>Assign users to active VASPs from the administrator user directory.</p><Link className="btn btn-primary full" to="/admin/users"><Users size={15}/> Open user management</Link></Card>
        <Card className="aside-card"><span className="section-kicker">API CREDENTIAL</span><h3>Credential handling</h3><p>Credential issuance exists in the API, but credentials are not used for frontend sign-in or request authentication.</p><div className="muted-block"><KeyRound size={15}/> Credential values are not displayed in this UI.</div></Card></div>}
    </div>
    {showEdit && <Modal title="Edit VASP profile" description={`${data.identifier} · changes are written to the backend`} onClose={() => !busy && setShowEdit(false)}><form className="modal-form" onSubmit={saveProfile}><label className="field-label">Organization name<input required maxLength={160} value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value })}/></label><label className="field-label">Jurisdiction code<input required minLength={2} maxLength={2} value={draft.jurisdiction} onChange={(event) => setDraft({ ...draft, jurisdiction: event.target.value.toUpperCase() })}/></label><div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={() => setShowEdit(false)}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></div></form></Modal>}
    {confirmStatus && <Modal title={`Confirm ${confirmStatus.toLowerCase()} status`} description={`${data.name} · ${data.identifier}`} onClose={() => setConfirmStatus(null)}><p className="modal-copy">This updates the VASP’s directory status. It does not establish a remote connection.</p><div className="modal-actions"><button className="btn btn-ghost" onClick={() => setConfirmStatus(null)}>Cancel</button><button className={`btn ${confirmStatus === 'REJECTED' ? 'btn-danger' : 'btn-primary'}`} disabled={busy} onClick={() => update(confirmStatus)}>{busy ? 'Updating…' : `Confirm ${confirmStatus.toLowerCase()}`}</button></div></Modal>}
  </>}</div>
}
