import { useMemo, useState } from 'react'
import { Plus, Search, ShieldCheck, UserCog, UserRound, UserRoundX } from 'lucide-react'
import { endpoints, apiError } from '../../services/api'
import { useLoad } from '../../hooks/useLoad'
import { useToast } from '../../context/ToastContext'
import { useAuth } from '../../context/AuthContext'
import { Card, ErrorPanel, Loading, Modal, PageHeading, SearchBox } from '../../components/ui'
import { dateTime } from '../../utils/format'

const EMPTY_USER = { email: '', mobile_number: '', password: '', role: 'VASP', vasp_identifier: '' }

export default function UsersPage() {
  const toast = useToast(); const { user: signedInUser } = useAuth()
  const [query, setQuery] = useState(''); const [busyId, setBusyId] = useState(null); const [roleDrafts, setRoleDrafts] = useState({}); const [vaspDrafts, setVaspDrafts] = useState({}); const [showCreate, setShowCreate] = useState(false); const [newUser, setNewUser] = useState(EMPTY_USER); const [creating, setCreating] = useState(false)
  const { data, loading, error, reload } = useLoad(async () => {
    const [users, vasps] = await Promise.all([endpoints.users({ search: query.trim() || undefined }), endpoints.vasps({ status: 'ACTIVE' })])
    return { users: users.data, vasps: vasps.data }
  }, [query])
  const rows = useMemo(() => (data?.users || []).filter((row) => `${row.email} ${row.role} ${row.vasp_identifier || ''}`.toLowerCase().includes(query.toLowerCase())), [data, query])
  async function updateUser(id, operation, success) {
    setBusyId(id)
    try { await operation(); toast(success, 'success'); await reload() }
    catch (err) { toast(apiError(err), 'error') }
    finally { setBusyId(null) }
  }
  async function createUser(event) {
    event.preventDefault(); setCreating(true)
    try { await endpoints.createUser({ ...newUser, vasp_identifier: newUser.role === 'VASP' && newUser.vasp_identifier ? newUser.vasp_identifier : null }); toast('User account created.', 'success'); setShowCreate(false); setNewUser(EMPTY_USER); await reload() }
    catch (err) { toast(apiError(err), 'error') }
    finally { setCreating(false) }
  }

  return <div className="page-wrap"><PageHeading eyebrow="ADMINISTRATION / ACCESS CONTROL" title="User management" description="Create accounts, assign VASP membership, manage roles, and disable access. Backend authorization remains authoritative." action={<button className="btn btn-primary" onClick={() => setShowCreate(true)}><Plus size={16}/> Create user</button>}/>
    <Card className="table-card"><div className="table-toolbar"><SearchBox value={query} onChange={setQuery} placeholder="Search email, role, or VASP"/><span className="record-count">{rows.length} users · up to 250 returned</span></div>
      {loading ? <Loading label="Loading user directory"/> : error ? <ErrorPanel message={error} onRetry={reload}/> : rows.length ? <div className="table-scroll"><table className="admin-user-table"><thead><tr><th>User</th><th>Role</th><th>VASP membership</th><th>Account</th><th>Created</th><th>Manage</th></tr></thead><tbody>{rows.map((row) => {
        const role = roleDrafts[row.id] || row.role; const vasp = vaspDrafts[row.id] ?? row.vasp_identifier ?? ''; const membershipChanged = (vasp || null) !== (row.vasp_identifier || null); const busy = busyId === row.id
        return <tr key={row.id}><td><span className="admin-user-name">{row.role === 'ADMIN' ? <ShieldCheck size={16}/> : <UserRound size={16}/>}<span><strong>{row.email}</strong><small>{row.mobile_number || 'MOBILE NOT PROVIDED'} · USER ID {row.id}</small></span></span></td>
          <td><div className="admin-user-control"><select aria-label={`Role for ${row.email}`} value={role} disabled={busy} onChange={(e) => setRoleDrafts((current) => ({ ...current, [row.id]: e.target.value }))}><option value="VASP">VASP</option><option value="ADMIN">ADMIN</option></select><button className="btn btn-secondary btn-sm" disabled={busy || role === row.role} onClick={() => { if (window.confirm(`Change ${row.email} from ${row.role} to ${role}?`)) updateUser(row.id, () => endpoints.setUserRole(row.id, role), 'User role updated.') }}>{role === row.role ? 'Current' : 'Save'}</button></div></td>
          <td><div className="admin-user-control"><select aria-label={`VASP membership for ${row.email}`} value={vasp} disabled={busy || row.role !== 'VASP'} onChange={(e) => setVaspDrafts((current) => ({ ...current, [row.id]: e.target.value }))}><option value="">Unassigned</option>{row.vasp_identifier && !(data?.vasps || []).some((item) => item.identifier === row.vasp_identifier) && <option value={row.vasp_identifier}>{row.vasp_identifier} · inactive</option>}{(data?.vasps || []).map((item) => <option key={item.identifier} value={item.identifier}>{item.name}</option>)}</select><button className="btn btn-secondary btn-sm" disabled={busy || row.role !== 'VASP' || !membershipChanged} onClick={() => { if (!vasp && !window.confirm(`Remove ${row.email} from ${row.vasp_identifier}?`)) return; updateUser(row.id, () => endpoints.assignMember(row.id, vasp), vasp ? 'VASP membership assigned.' : 'VASP membership removed.') }}>{!membershipChanged ? (vasp ? 'Current' : 'None') : vasp ? 'Assign' : 'Remove'}</button></div>{row.vasp_identifier && <small className="admin-vasp-id">{row.vasp_identifier}</small>}</td>
          <td><span className={`user-active-state ${row.is_active ? 'user-active' : 'user-disabled'}`}>{row.is_active ? 'ACTIVE' : 'DISABLED'}</span></td><td>{dateTime(row.created_at)}</td><td><button className={`btn btn-sm ${row.is_active ? 'btn-danger' : 'btn-success'}`} disabled={busy || row.id === signedInUser?.id} onClick={() => { const action = row.is_active ? 'disable' : 'enable'; if (window.confirm(`${action[0].toUpperCase()}${action.slice(1)} ${row.email}?`)) updateUser(row.id, () => endpoints.setUserActive(row.id, !row.is_active), row.is_active ? 'User access disabled.' : 'User access restored.') }}>{row.is_active ? <><UserRoundX size={14}/> Disable</> : <><UserCog size={14}/> Enable</>}</button></td>
        </tr>
      })}</tbody></table></div> : <div className="admin-users-empty"><Search size={19}/><strong>No matching users</strong><span>Adjust the search to find an account.</span></div>}
    </Card>
    <div className="dashboard-note"><ShieldCheck size={15}/><span>VASP membership assignment is available only for active VASPs. The backend prevents deactivation or demotion of the last active administrator.</span></div>
    {showCreate && <Modal title="Create user account" description="The administrator supplies the initial password. It is stored as a hash and never returned by the API." onClose={() => !creating && setShowCreate(false)}><form className="modal-form" onSubmit={createUser}><label className="field-label">Email<input type="email" required maxLength={254} value={newUser.email} onChange={(event) => setNewUser({ ...newUser, email: event.target.value })}/></label><label className="field-label">Mobile number (optional)<input type="tel" autoComplete="tel" inputMode="tel" maxLength={32} placeholder="+14155552671" value={newUser.mobile_number} onChange={(event) => setNewUser({ ...newUser, mobile_number: event.target.value })}/><small>Use international format with country code.</small></label><label className="field-label">Initial password<input type="password" required minLength={12} maxLength={128} autoComplete="new-password" value={newUser.password} onChange={(event) => setNewUser({ ...newUser, password: event.target.value })}/><small>At least 12 characters.</small></label><label className="field-label">Role<select value={newUser.role} onChange={(event) => setNewUser({ ...newUser, role: event.target.value, vasp_identifier: '' })}><option value="VASP">VASP member</option><option value="ADMIN">Administrator</option></select></label>{newUser.role === 'VASP' && <label className="field-label">VASP membership<select value={newUser.vasp_identifier} onChange={(event) => setNewUser({ ...newUser, vasp_identifier: event.target.value })}><option value="">Unassigned</option>{(data?.vasps || []).map((item) => <option key={item.identifier} value={item.identifier}>{item.name} · {item.identifier}</option>)}</select></label>}<div className="modal-actions"><button type="button" className="btn btn-ghost" onClick={() => setShowCreate(false)}>Cancel</button><button className="btn btn-primary" disabled={creating}>{creating ? 'Creating…' : 'Create account'}</button></div></form></Modal>}
  </div>
}
