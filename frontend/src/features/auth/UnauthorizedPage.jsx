import { ShieldX } from 'lucide-react'
import { Link } from 'react-router-dom'
export default function UnauthorizedPage() { return <div className="fullscreen-loading"><div className="empty-state"><div className="empty-icon"><ShieldX size={24}/></div><h2>Access restricted</h2><p>Your current role cannot access this area.</p><Link className="btn btn-primary" to="/dashboard">Return to overview</Link></div></div> }
