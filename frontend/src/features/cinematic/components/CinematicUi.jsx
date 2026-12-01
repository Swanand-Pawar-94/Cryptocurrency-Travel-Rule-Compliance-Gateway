import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ChevronDown, Command, LockKeyhole, Menu, Radio, ShieldCheck, X } from 'lucide-react'

const sections = [
  ['problem', 'The gap'], ['solution', 'The gateway'], ['workflow', 'How it works'],
  ['security', 'Security'], ['interoperability', 'Interoperability'], ['demo', 'Live demo'],
]

export function NavigationBar({ user }) {
  const [open, setOpen] = useState(false)
  const launchTo = user ? '/dashboard' : '/login'
  return <header className="cin-nav">
    <a className="cin-brand" href="#hero" aria-label="Gateway home" onClick={() => setOpen(false)}>
      <span className="cin-brand-mark"><Command size={18}/></span>
      <span><strong>TRAVEL RULE</strong><small>COMPLIANCE GATEWAY</small></span>
    </a>
    <button className="cin-menu-toggle" type="button" aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open} onClick={() => setOpen(!open)}>{open ? <X size={19}/> : <Menu size={19}/>}</button>
    <nav className={`cin-nav-links ${open ? 'is-open' : ''}`} aria-label="Experience sections">
      {sections.map(([id, label]) => <a key={id} href={`#${id}`} onClick={() => setOpen(false)}>{label}</a>)}
      <Link className="cin-nav-launch" to={launchTo} state={!user ? { from: '/dashboard' } : undefined} onClick={() => setOpen(false)}>{user ? 'Open console' : 'Sign in'}<ArrowRight size={14}/></Link>
    </nav>
  </header>
}

export function ScrollProgressIndicator() {
  const [progress, setProgress] = useState(0)
  useEffect(() => {
    let frame = 0
    const update = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight
        setProgress(max > 0 ? window.scrollY / max : 0)
      })
    }
    update(); window.addEventListener('scroll', update, { passive: true }); window.addEventListener('resize', update)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', update); window.removeEventListener('resize', update) }
  }, [])
  return <div className="cin-scroll-progress" aria-hidden="true"><span style={{ transform: `scaleX(${progress})` }}/></div>
}

export function HolographicPanel({ eyebrow, title, children, className = '' }) {
  return <section className={`holo-panel ${className}`}>
    {eyebrow && <span className="holo-eyebrow">{eyebrow}</span>}
    {title && <h3>{title}</h3>}
    {children}
  </section>
}

export function FloatingDataCard({ label, value, detail, icon: Icon }) {
  return <div className="floating-data-card"><span className="floating-card-icon">{Icon && <Icon size={15}/>}</span><span className="floating-card-copy"><small>{label}</small><strong>{value}</strong>{detail && <em>{detail}</em>}</span></div>
}

export function StatusIndicator({ status = 'READY', tone = 'cyan' }) {
  return <span className={`cin-status cin-status-${tone}`}><i/>{status}</span>
}

export function SecurityPanel() {
  const safeguards = [
    ['Encrypted payloads', 'Identity data and relay envelopes use the configured Fernet encryption key.'],
    ['Validated data model', 'The API checks a typed IVMS 101 style subset before exchange.'],
    ['Scoped access', 'The backend limits request visibility by VASP membership and role.'],
    ['Recorded workflow', 'Status history and audit events are stored with the request.'],
  ]
  return <div className="security-panel-list">{safeguards.map(([title, description], i) => <article className="security-panel-row" key={title}><span className="security-index">0{i + 1}</span><span className="security-row-icon">{i === 0 ? <LockKeyhole size={16}/> : i === 1 ? <Radio size={16}/> : <ShieldCheck size={16}/>}</span><div><strong>{title}</strong><p>{description}</p></div><span className="security-check">✓</span></article>)}</div>
}

export function TransactionOverlay({ result, onClose }) {
  if (!result) return null
  const live = result.mode === 'live'
  return <div className="transaction-overlay-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <section className="transaction-overlay" role="dialog" aria-modal="true" aria-labelledby="transaction-result-title">
      <button className="transaction-overlay-close" type="button" onClick={onClose} aria-label="Close result"><X size={17}/></button>
      <div className="demo-result-mark">{live ? <ShieldCheck size={21}/> : <Radio size={21}/>}</div>
      <span className={`demo-mode-tag ${live ? 'is-live' : 'is-sim'}`}>{live ? 'BACKEND RESPONSE' : 'LOCAL SIMULATION · NOT SENT'}</span>
      <h3 id="transaction-result-title">{live ? 'Exchange response received' : 'Illustrative exchange complete'}</h3>
      <p>{live ? 'The following values came from the authenticated gateway API.' : 'This walkthrough ran in your browser. No identity information was sent to the backend.'}</p>
      <div className="demo-result-steps">
        {(live ? result.steps : result.steps).map((step, index) => <div className="demo-result-step" key={`${step.label}-${index}`}><span className="demo-step-check">{live ? '✓' : String(index + 1).padStart(2, '0')}</span><span><strong>{step.label}</strong><small>{step.value}</small></span></div>)}
      </div>
      {live && <div className="demo-disclaimer"><ShieldCheck size={15}/> Acknowledgment confirms receipt of compliance information. It is not approval of a blockchain transaction.</div>}
      <button type="button" className="cin-button cin-button-secondary demo-close-button" onClick={onClose}>Close result</button>
    </section>
  </div>
}

export function NetworkNode({ name, kind, active, onClick, color = 'cyan' }) {
  return <button type="button" className={`network-node network-node-${color} ${active ? 'is-selected' : ''}`} aria-pressed={active} onClick={onClick}>
    <span className="network-node-orbit"><i/><b/></span><span className="network-node-text"><small>{kind}</small><strong>{name}</strong></span><ChevronDown className="network-node-chevron" size={14}/>
  </button>
}
