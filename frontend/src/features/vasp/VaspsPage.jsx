import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Building2, Globe2, Network, Plus, Search, ShieldCheck } from 'lucide-react'
import { endpoints, apiError } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { Card, EmptyState, ErrorPanel, Loading, Modal, PageHeading, SearchBox, StatusBadge } from '../../components/ui'

export default function VaspsPage() {
  const { user } = useAuth(); const toast = useToast(); const { data, loading, error, reload } = useLoad(async () => (await endpoints.vasps()).data, [])
  const [query, setQuery] = useState(''); const [showCreate, setShowCreate] = useState(false)
  const filtered = useMemo(() => (data || []).filter((v) => `${v.identifier} ${v.name} ${v.jurisdiction} ${v.status}`.toLowerCase().includes(query.toLowerCase())), [data, query])
  async function create(form) { try { await endpoints.createVasp(form); toast('VASP submitted for administrator approval.', 'success'); setShowCreate(false); reload() } catch (err) { toast(apiError(err), 'error') } }
  return <div className="page-wrap"><PageHeading eyebrow="NETWORK / PARTICIPANTS" title="VASP network" description="Participating VASP directory, approval, and local integration status." action={<button onClick={() => setShowCreate(true)} className="btn btn-primary"><Plus size={16}/> Register VASP</button>}/>
    <div className="vasp-summary"><Card className="network-banner"><div className="network-symbol"><Network size={25}/></div><div><span className="section-kicker">PARTICIPANT DIRECTORY</span><h2>{loading ? '—' : data?.length || 0} registered providers</h2><p>VASP records are provided by the gateway API. Pending providers are not available as exchange recipients.</p></div><div className="network-banner-meta"><span>YOUR ROLE</span><strong>{user?.role === 'ADMIN' ? 'Administrator' : 'VASP member'}</strong></div></Card></div>
    <Card className="table-card"><div className="table-toolbar"><SearchBox value={query} onChange={setQuery} placeholder="Search name, identifier, country"/><span className="record-count">{filtered.length} providers</span></div>{loading ? <Loading label="Loading VASP directory"/> : error ? <ErrorPanel message={error} onRetry={reload}/> : filtered.length ? <div className="vasp-grid">{filtered.map((v) => <Link to={`/vasps/${encodeURIComponent(v.identifier)}`} className="vasp-card" key={v.identifier}><div className="vasp-card-top"><div className="vasp-logo"><Building2 size={19}/></div><StatusBadge status={v.status}/></div><h3>{v.name}</h3><span className="vasp-id">{v.identifier}</span><div className="vasp-card-foot"><span><Globe2 size={14}/>{v.jurisdiction}</span><span>View profile <ArrowUpRight size={14}/></span></div><div className="vasp-integration-label">{v.integration_status?.replaceAll('_', ' ')} · {v.connection_status?.replaceAll('_', ' ')}</div></Link>)}</div> : <EmptyState icon={Building2} title="No VASPs match this search" description="Try a different name, identifier, or jurisdiction."/>}</Card>
    {showCreate && <CreateVaspModal onClose={() => setShowCreate(false)} onSubmit={create}/>}
  </div>
}

function CreateVaspModal({ onClose, onSubmit }) {
  const [form, setForm] = useState({ identifier: '', name: '', jurisdiction: '' }); const [busy, setBusy] = useState(false)
  async function submit(e) { e.preventDefault(); setBusy(true); await onSubmit({ ...form, identifier: form.identifier.toUpperCase(), jurisdiction: form.jurisdiction.toUpperCase() }); setBusy(false) }
  return <Modal title="Register a VASP" description="New registrations start pending and require administrator approval." onClose={onClose}><form className="modal-form" onSubmit={submit}><label className="field-label">VASP identifier<input required minLength={3} maxLength={80} value={form.identifier} onChange={(e) => setForm({ ...form, identifier: e.target.value })} placeholder="EXCHANGE-GAMMA"/></label><label className="field-label">Organization name<input required maxLength={160} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Exchange Gamma"/></label><label className="field-label">Jurisdiction code<input required minLength={2} maxLength={2} value={form.jurisdiction} onChange={(e) => setForm({ ...form, jurisdiction: e.target.value })} placeholder="US"/></label><div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>{busy ? 'Submitting…' : 'Submit for approval'}<ShieldCheck size={16}/></button></div></form></Modal>
}
