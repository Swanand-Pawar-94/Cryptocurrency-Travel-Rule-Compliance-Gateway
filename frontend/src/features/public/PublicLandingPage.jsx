import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  Activity, ArrowDown, ArrowRight, ArrowUpRight, BarChart3, Blocks, Check,
  ChevronDown, CircleCheck, ClipboardCheck, Database, Fingerprint, Globe2,
  KeyRound, Layers3, LockKeyhole, Menu, Network, Radio, ScanLine, ScrollText,
  Shield, ShieldAlert, ShieldCheck, UsersRound, X, Zap,
} from 'lucide-react'
import GatewayVisualFallback from '../cinematic/GatewayVisualFallback'
import {
  advanceExchangeSimulation,
  EXCHANGE_SIMULATION_STAGES,
  IDLE_SIMULATION,
  startExchangeSimulation,
} from './publicSimulation'
import './publicLanding.css'

const PublicGatewayScene = lazy(() => import('./PublicGatewayScene'))

const problems = [
  { icon: Blocks, title: 'Fragmented protocols', text: 'Each service provider may rely on a different channel, workflow, or handoff to exchange compliance information.' },
  { icon: Layers3, title: 'Inconsistent data formats', text: 'Identity fields can be structured differently, making reliable interpretation and validation harder.' },
  { icon: LockKeyhole, title: 'Sensitive information', text: 'Originator and beneficiary details need controlled access and protection throughout an exchange.' },
  { icon: ClipboardCheck, title: 'Manual verification', text: 'Disconnected processes make it harder to review required information and record the outcome consistently.' },
  { icon: Activity, title: 'Limited traceability', text: 'Teams need a clear record of request status, acknowledgments, and review decisions.' },
  { icon: Globe2, title: 'Cross-border friction', text: 'Different operational practices can slow the coordination required between independent VASPs.' },
]

const features = [
  { icon: Network, title: 'VASP network management', text: 'Maintain provider records, memberships, and the active directory used to route information requests.' },
  { icon: ScanLine, title: 'IVMS 101-compatible subset', text: 'Normalize supported identity fields into a versioned, structured representation.' },
  { icon: ShieldCheck, title: 'Secure information exchange', text: 'Protect sensitive payloads and verify message integrity in the gateway workflow.' },
  { icon: UsersRound, title: 'Originator & beneficiary data', text: 'Capture the information associated with each request and restrict access to authorized recipients.' },
  { icon: ClipboardCheck, title: 'Compliance validation', text: 'Apply deterministic format and completeness checks with explainable findings.' },
  { icon: Activity, title: 'Transaction monitoring', text: 'Follow information-exchange status, acknowledgments, and review-required requests.' },
  { icon: ScrollText, title: 'Audit trail management', text: 'Record key workflow actions and access events as searchable audit metadata.' },
  { icon: ShieldAlert, title: 'Risk intelligence', text: 'Surface rule-based indicators and scores for human review, not automatic decisions.' },
  { icon: BarChart3, title: 'Analytics dashboard', text: 'Explore persisted request, findings, status, and activity summaries for your VASP.' },
  { icon: KeyRound, title: 'Role-based access control', text: 'Enforce administrator privileges and VASP-scoped access at the API.' },
]

const workflow = [
  { number: '01', title: 'Transfer initiation', text: 'The sending VASP starts a Travel Rule information request alongside its own transfer workflow.' },
  { number: '02', title: 'Data collection', text: 'Originator and beneficiary information is collected for the request.' },
  { number: '03', title: 'Data validation', text: 'Required fields, formats, and configured rules are checked.' },
  { number: '04', title: 'Standardization', text: 'Supported fields are mapped into a versioned IVMS 101-compatible subset.' },
  { number: '05', title: 'Secure transmission', text: 'The gateway protects and routes information to the receiving VASP.' },
  { number: '06', title: 'Acknowledgment', text: 'The receiver acknowledges receipt, requests review, or rejects with a reason.' },
]

const securityLayers = [
  { id: 'identity', icon: Fingerprint, title: 'Identity & sessions', eyebrow: 'JWT AUTHENTICATION', detail: 'Login issues expiring bearer tokens. Protected APIs validate the token and active account on each request.' },
  { id: 'access', icon: KeyRound, title: 'Scoped authorization', eyebrow: 'ROLES + VASP MEMBERSHIP', detail: 'Administrator capabilities and VASP membership are checked by the backend before data is returned or changed.' },
  { id: 'transport', icon: Radio, title: 'API communication', eyebrow: 'HTTPS IN DEPLOYMENT', detail: 'The deployed frontend communicates with the gateway API over HTTPS. Local development uses its configured local proxy.' },
  { id: 'payload', icon: LockKeyhole, title: 'Payload protection', eyebrow: 'ENCRYPTED STORAGE', detail: 'Sensitive identity, wallet, and message payloads are encrypted at rest and exposed only through authorized receiver paths.' },
  { id: 'validation', icon: ScanLine, title: 'Input validation', eyebrow: 'BOUNDED SCHEMAS', detail: 'Schemas validate request shapes and formats. Error responses omit submitted values to reduce accidental disclosure.' },
  { id: 'audit', icon: ScrollText, title: 'Operational visibility', eyebrow: 'AUDIT METADATA', detail: 'Workflow events and protected-payload access are recorded without storing credentials in audit details.' },
]

const technologies = [
  { mark: 'Re', name: 'React', category: 'Interface' },
  { mark: 'V', name: 'Vite', category: 'Build system' },
  { mark: 'TW', name: 'Tailwind CSS', category: 'Styling' },
  { mark: '3D', name: 'Three.js', category: '3D rendering' },
  { mark: 'R3F', name: 'React Three Fiber', category: '3D interface' },
  { mark: 'Py', name: 'Python', category: 'Backend runtime' },
  { mark: 'FA', name: 'FastAPI', category: 'API framework' },
  { mark: 'PG', name: 'PostgreSQL', category: 'Production database' },
  { mark: 'SA', name: 'SQLAlchemy', category: 'Data access' },
  { mark: 'DK', name: 'Docker', category: 'Deployment' },
]

function useReducedMotionPreference() {
  const [reducedMotion, setReducedMotion] = useState(false)
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReducedMotion(preference.matches)
    update()
    preference.addEventListener?.('change', update)
    return () => preference.removeEventListener?.('change', update)
  }, [])
  return reducedMotion
}

function BrandMark({ small = false }) {
  return <span className={`public-brand-mark${small ? ' is-small' : ''}`} aria-hidden="true"><Fingerprint size={small ? 17 : 20}/></span>
}

function SectionHeading({ eyebrow, title, text, align = 'left' }) {
  return <div className={`public-section-heading is-${align}`} data-reveal>
    <span className="public-eyebrow"><i/> {eyebrow}</span>
    <h2>{title}</h2>
    {text && <p>{text}</p>}
  </div>
}

function PublicNavigation() {
  const [menuOpen, setMenuOpen] = useState(false)
  const links = [
    ['Overview', '#overview'],
    ['How it works', '#how-it-works'],
    ['Features', '#features'],
    ['Security', '#security'],
    ['Technology', '#technology'],
  ]
  const closeMenu = () => setMenuOpen(false)
  return <header className="public-nav-wrap">
    <nav className="public-nav" aria-label="Main navigation">
      <a className="public-brand" href="#overview" onClick={closeMenu} aria-label="Northstar home">
        <BrandMark/><span><strong>NORTHSTAR</strong><small>TRAVEL RULE GATEWAY</small></span>
      </a>
      <button className="public-menu-toggle" type="button" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="public-nav-links" onClick={() => setMenuOpen((open) => !open)}>
        {menuOpen ? <X size={20}/> : <Menu size={20}/>}
      </button>
      <div id="public-nav-links" className={`public-nav-links${menuOpen ? ' is-open' : ''}`}>
        {links.map(([label, href]) => <a key={href} href={href} onClick={closeMenu}>{label}</a>)}
        <Link className="public-nav-signin" to="/login" onClick={closeMenu}>Sign in</Link>
        <Link className="public-button public-button-small" to="/login" onClick={closeMenu}>Launch Gateway <ArrowUpRight size={15}/></Link>
      </div>
    </nav>
  </header>
}

function HeroVisual({ compact, reducedMotion }) {
  return <div className="public-hero-visual" role="img" aria-label="Exchange Alpha and Exchange Beta exchange protected Travel Rule information through the Northstar gateway; no cryptocurrency moves through this illustration">
    <div className="public-visual-topline"><span><i/> GATEWAY NETWORK / DEMONSTRATION</span><span>INFORMATION ONLY</span></div>
    <Suspense fallback={<GatewayVisualFallback decorative compact reducedMotion/>}>
      <PublicGatewayScene compact={compact} reducedMotion={reducedMotion}/>
    </Suspense>
    <div className="public-visual-bottomline"><span><LockKeyhole size={13}/> PROTECTED INFORMATION ROUTE</span><small>No funds · No blockchain execution</small></div>
  </div>
}

function ProblemSection() {
  return <section id="problem" className="public-section public-problem-section">
    <div className="public-container">
      <SectionHeading eyebrow="THE CHALLENGE" title={<>A connected blockchain.<br/><em>A disconnected compliance ecosystem.</em></>} text="Digital asset networks can move value globally. The information workflows between service providers still need a reliable way to connect."/>
      <div className="public-problem-grid">
        {problems.map(({ icon: Icon, title, text }, index) => <article className="public-problem-card" data-reveal key={title}>
          <span className="public-card-index">0{index + 1}</span><span className="public-icon-shell"><Icon size={19}/></span>
          <h3>{title}</h3><p>{text}</p><span className="public-card-line" aria-hidden="true"/>
        </article>)}
      </div>
    </div>
  </section>
}

function SolutionSection() {
  const capabilities = [
    'Connect independent VASPs through a shared gateway workflow',
    'Validate required fields before information is exchanged',
    'Structure supported identity data into an IVMS-compatible subset',
    'Protect payloads and limit access to authorized recipients',
    'Track acknowledgments, review decisions, and audit events',
  ]
  return <section id="solution" className="public-section public-solution-section">
    <div className="public-container public-solution-layout">
      <div className="public-solution-copy" data-reveal>
        <span className="public-eyebrow"><i/> THE NORTHSTAR APPROACH</span>
        <h2>One gateway.<br/><em>Multiple networks.</em></h2>
        <p>Northstar coordinates a secure information-exchange workflow between independent virtual asset service providers. Each organization remains responsible for its own review and decisions.</p>
        <ul className="public-check-list">{capabilities.map((item) => <li key={item}><CircleCheck size={17}/><span>{item}</span></li>)}</ul>
        <p className="public-note"><Shield size={15}/> IVMS 101 support is a validated subset, not full conformance or certification.</p>
      </div>
      <div className="public-solution-visual" data-reveal>
        <div className="public-solution-grid" aria-hidden="true"/>
        <div className="public-solution-orbit orbit-one" aria-hidden="true"/><div className="public-solution-orbit orbit-two" aria-hidden="true"/>
        <div className="public-solution-flow" aria-label="Information travels from Exchange Alpha through Northstar to Exchange Beta">
          <div className="public-solution-node"><span>A</span><small>SENDING VASP</small><strong>Exchange Alpha</strong></div>
          <div className="public-solution-link" aria-hidden="true"><i/><i/><i/></div>
          <div className="public-solution-core"><span><ShieldCheck size={25}/></span><small>NORTHSTAR</small><strong>Travel Rule<br/>Gateway</strong></div>
          <div className="public-solution-link is-violet" aria-hidden="true"><i/><i/><i/></div>
          <div className="public-solution-node is-violet"><span>B</span><small>RECEIVING VASP</small><strong>Exchange Beta</strong></div>
        </div>
        <div className="public-solution-caption"><LockKeyhole size={13}/> A protected information workflow between independent providers</div>
      </div>
    </div>
  </section>
}

function WorkflowSection() {
  return <section id="how-it-works" className="public-section public-workflow-section">
    <div className="public-container">
      <SectionHeading eyebrow="A CLEAR EXCHANGE LIFECYCLE" title="From initiation to verified information exchange." text="A request moves through explicit steps. The receiver controls acknowledgment, review, and rejection." align="center"/>
      <ol className="public-workflow-list">
        {workflow.map((step, index) => <li className="public-workflow-step" data-reveal key={step.number}>
          <div className="public-workflow-marker"><span>{step.number}</span>{index < workflow.length - 1 && <i aria-hidden="true"/>}</div>
          <div className="public-workflow-content"><span className="public-eyebrow">PHASE {step.number}</span><h3>{step.title}</h3><p>{step.text}</p></div>
          <span className="public-workflow-symbol" aria-hidden="true">{['01','02','03','04','05','06'][index]}</span>
        </li>)}
      </ol>
      <p className="public-workflow-footnote"><CircleCheck size={15}/> Acknowledgment records receipt of information. It does not authorize or execute a blockchain transfer.</p>
    </div>
  </section>
}

function FeatureSection() {
  return <section id="features" className="public-section public-features-section">
    <div className="public-container">
      <SectionHeading eyebrow="GATEWAY CAPABILITIES" title="Engineered for trust.<br/>Built for interoperability." text="Operational tools for receiving, reviewing, and tracking Travel Rule information between VASPs." align="center"/>
      <div className="public-feature-grid">
        {features.map(({ icon: Icon, title, text }, index) => <article className="public-feature-card" data-reveal key={title}>
          <div className="public-feature-card-top"><span className="public-icon-shell"><Icon size={19}/></span><small>0{index + 1}</small></div>
          <h3>{title}</h3><p>{text}</p><ArrowUpRight className="public-feature-arrow" size={16} aria-hidden="true"/>
        </article>)}
      </div>
    </div>
  </section>
}

function SecuritySection() {
  const [activeLayer, setActiveLayer] = useState(securityLayers[0])
  const ActiveIcon = activeLayer.icon
  return <section id="security" className="public-section public-security-section">
    <div className="public-container">
      <SectionHeading eyebrow="SECURITY ARCHITECTURE" title="Security at every layer." text="Access, payload handling, and workflow visibility are designed into the gateway's application paths."/>
      <div className="public-security-layout">
        <div className="public-security-visual" data-reveal>
          <div className="public-security-radar" aria-hidden="true"><i/><i/><i/><i/><span><ShieldCheck size={31}/></span></div>
          <div className="public-security-orbit-label orbit-label-one">AUTHENTICATE</div><div className="public-security-orbit-label orbit-label-two">AUTHORIZE</div>
          <div className="public-security-nodes" aria-hidden="true"><i/><i/><i/><i/><i/><i/></div>
          <span className="public-security-stamp"><i/> MULTI-LAYER CONTROLS</span>
        </div>
        <div className="public-security-content" data-reveal>
          <div className="public-security-tabs" role="tablist" aria-label="Security architecture layers">
            {securityLayers.map((layer) => {
              const Icon = layer.icon
              const selected = layer.id === activeLayer.id
              return <button key={layer.id} type="button" role="tab" id={`security-tab-${layer.id}`} aria-selected={selected} aria-controls="security-layer-detail" tabIndex={selected ? 0 : -1} className={selected ? 'is-selected' : ''} onClick={() => setActiveLayer(layer)}>
                <Icon size={16}/><span>{layer.title}</span><ChevronDown size={13}/>
              </button>
            })}
          </div>
          <article id="security-layer-detail" className="public-security-detail" role="tabpanel" aria-labelledby={`security-tab-${activeLayer.id}`}>
            <span className="public-eyebrow"><i/> {activeLayer.eyebrow}</span>
            <div className="public-security-detail-icon"><ActiveIcon size={20}/></div>
            <h3>{activeLayer.title}</h3><p>{activeLayer.detail}</p>
          </article>
          <p className="public-security-disclaimer"><ShieldAlert size={15}/> Northstar is a demonstration platform. No certification or regulatory approval is claimed.</p>
        </div>
      </div>
    </div>
  </section>
}

function SimulationSection({ reducedMotion }) {
  const [simulation, setSimulation] = useState(IDLE_SIMULATION)
  useEffect(() => {
    if (simulation.status !== 'running') return undefined
    const delay = reducedMotion ? 450 : 1180
    const timer = window.setTimeout(() => setSimulation((state) => advanceExchangeSimulation(state)), delay)
    return () => window.clearTimeout(timer)
  }, [simulation, reducedMotion])

  const message = simulation.status === 'complete'
    ? 'Information exchange acknowledged in this local visual simulation.'
    : simulation.status === 'running'
      ? EXCHANGE_SIMULATION_STAGES[simulation.activeStage]?.detail
      : 'Run a short, deterministic walkthrough of the gateway information path.'

  return <section id="demo" className="public-section public-simulation-section">
    <div className="public-container">
      <SectionHeading eyebrow="INTERACTIVE DEMONSTRATION" title="Witness the gateway in action." text="Follow a fictional request from Exchange Alpha through Northstar to Exchange Beta." align="center"/>
      <div className="public-simulation-card" data-reveal>
        <div className="public-simulation-topbar"><span><i className={simulation.status === 'running' ? 'is-running' : ''}/> SIMULATION CONSOLE</span><span>FRONTEND-ONLY · FICTIONAL DATA</span></div>
        <div className="public-simulation-main">
          <div className="public-simulation-route" aria-label="Exchange Alpha to Northstar gateway to Exchange Beta">
            <div className={`public-simulation-node${simulation.activeStage >= 0 ? ' is-active' : ''}`}><span>A</span><small>SENDER</small><strong>Exchange Alpha</strong></div>
            <div className={`public-simulation-route-link${simulation.activeStage >= 3 ? ' is-active' : ''}`} aria-hidden="true"><i/><i/><i/></div>
            <div className={`public-simulation-gateway${simulation.activeStage >= 2 ? ' is-active' : ''}`}><span><ShieldCheck size={22}/></span><small>NORTHSTAR</small><strong>Gateway</strong></div>
            <div className={`public-simulation-route-link is-violet${simulation.activeStage >= 4 ? ' is-active' : ''}`} aria-hidden="true"><i/><i/><i/></div>
            <div className={`public-simulation-node is-violet${simulation.activeStage >= 5 ? ' is-active' : ''}`}><span>B</span><small>RECEIVER</small><strong>Exchange Beta</strong></div>
          </div>
          <div className="public-simulation-status" role="status" aria-live="polite">
            <span className={`public-simulation-state is-${simulation.status}`}>{simulation.status === 'complete' ? <Check size={13}/> : simulation.status === 'running' ? <span className="public-mini-spinner"/> : <Zap size={13}/>} {simulation.status === 'complete' ? 'EXCHANGE ACKNOWLEDGED' : simulation.status === 'running' ? 'EXCHANGE IN PROGRESS' : 'READY TO RUN'}</span>
            <p>{message}</p>
          </div>
          <ol className="public-simulation-steps" aria-label="Simulation stages">
            {EXCHANGE_SIMULATION_STAGES.map((stage, index) => {
              const done = simulation.status === 'complete' || index < simulation.activeStage
              const active = simulation.status === 'running' && index === simulation.activeStage
              const Icon = [ArrowUpRight, ScanLine, Layers3, LockKeyhole, Radio, CircleCheck][index]
              return <li key={stage.id} className={`${done ? 'is-done' : ''}${active ? ' is-active' : ''}`}>
                <span className="public-simulation-step-icon">{done ? <Check size={15}/> : <Icon size={15}/>}</span>
                <span><strong>{stage.title}</strong><small>{stage.detail}</small></span>
                <span className="public-simulation-step-state">{done ? 'DONE' : active ? 'NOW' : 'WAITING'}</span>
              </li>
            })}
          </ol>
        </div>
        <div className="public-simulation-footer">
          <span className="public-simulation-reference"><Database size={14}/> DEMO REF · NS-TR-2048</span>
          <button className="public-button public-button-small" type="button" onClick={() => setSimulation(startExchangeSimulation())} disabled={simulation.status === 'running'}>
            {simulation.status === 'running' ? 'Running simulation' : simulation.status === 'complete' ? 'Run again' : 'Run Exchange Simulation'} <ArrowRight size={15}/>
          </button>
        </div>
      </div>
      <p className="public-simulation-disclaimer"><LockKeyhole size={15}/> This is a frontend-only illustration with fictional metadata. It sends no request to the backend, transmits no identity data, and does not move, approve, or execute cryptocurrency.</p>
    </div>
  </section>
}

function TechnologySection() {
  return <section id="technology" className="public-section public-technology-section">
    <div className="public-container">
      <SectionHeading eyebrow="THE PLATFORM STACK" title="Powered by modern technology." text="A repository-verified stack for a responsive operations console and API-driven gateway." align="center"/>
      <div className="public-tech-grid">
        {technologies.map((technology) => <div className="public-tech-card" data-reveal key={technology.name}>
          <span className="public-tech-mark">{technology.mark}</span><span><strong>{technology.name}</strong><small>{technology.category}</small></span>
        </div>)}
      </div>
    </div>
  </section>
}

function Footer() {
  return <footer className="public-footer">
    <div className="public-footer-main">
      <a className="public-brand" href="#overview" aria-label="Northstar home"><BrandMark small/><span><strong>NORTHSTAR</strong><small>TRAVEL RULE GATEWAY</small></span></a>
      <p>An information-exchange gateway concept for connecting independent digital asset service providers.</p>
      <div className="public-footer-links"><a href="#overview">Overview</a><a href="#how-it-works">How it works</a><a href="#features">Features</a><a href="#security">Security</a><Link to="/login">Launch Gateway <ArrowUpRight size={14}/></Link></div>
    </div>
    <div className="public-footer-bottom"><span>© 2026 Northstar Travel Rule Gateway</span><span className="public-footer-disclaimer">Northstar is a demonstration platform for Travel Rule information exchange and does not constitute regulatory certification or guarantee compliance.</span></div>
  </footer>
}

export default function PublicLandingPage() {
  const root = useRef(null)
  const [compact, setCompact] = useState(false)
  const reducedMotion = useReducedMotionPreference()

  useEffect(() => {
    const media = window.matchMedia('(max-width: 760px)')
    const update = () => setCompact(media.matches || (navigator.deviceMemory && navigator.deviceMemory <= 4) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) || Boolean(navigator.connection?.saveData))
    update()
    media.addEventListener?.('change', update)
    return () => media.removeEventListener?.('change', update)
  }, [])

  useLayoutEffect(() => {
    if (reducedMotion || !root.current) return undefined
    gsap.registerPlugin(ScrollTrigger)
    const context = gsap.context(() => {
      gsap.utils.toArray('[data-reveal]').forEach((element) => {
        gsap.from(element, {
          y: 20,
          opacity: 0,
          duration: 0.72,
          ease: 'power2.out',
          scrollTrigger: { trigger: element, start: 'top 88%', once: true },
        })
      })
      gsap.fromTo('.public-scroll-progress span', { scaleX: 0 }, {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: { trigger: root.current, start: 'top top', end: 'bottom bottom', scrub: 0.4 },
      })
    }, root)
    return () => context.revert()
  }, [reducedMotion])

  return <main className="public-landing" ref={root}>
    <div className="public-scroll-progress" aria-hidden="true"><span/></div>
    <PublicNavigation/>
    <section id="overview" className="public-hero">
      <div className="public-hero-glow public-glow-cyan" aria-hidden="true"/><div className="public-hero-glow public-glow-violet" aria-hidden="true"/>
      <div className="public-container public-hero-layout">
        <div className="public-hero-copy" data-reveal>
          <span className="public-status-line"><i/> SECURE INFORMATION EXCHANGE <b>·</b> VASP NETWORK</span>
          <h1>Trust beyond<br/><em>the blockchain.</em></h1>
          <p>Connecting digital asset ecosystems through secure, standardized and interoperable Travel Rule information exchange.</p>
          <div className="public-hero-actions">
            <a className="public-button public-button-primary" href="#solution">Explore the Gateway <ArrowDown size={16}/></a>
            <Link className="public-button public-button-outline" to="/login">Launch Gateway <ArrowUpRight size={16}/></Link>
          </div>
          <div className="public-hero-footnote"><LockKeyhole size={14}/><span>Protected information workflow</span><i/><span>No asset settlement</span></div>
        </div>
        <HeroVisual compact={compact} reducedMotion={reducedMotion}/>
      </div>
      <a href="#problem" className="public-scroll-cue" aria-label="Scroll to the challenge section"><span>SCROLL TO EXPLORE</span><ArrowDown size={15}/></a>
    </section>
    <div className="public-trust-strip" aria-label="Platform principles">
      <div><ShieldCheck size={17}/><span>Access controlled by the API</span></div><i/>
      <div><ScanLine size={17}/><span>Structured information workflows</span></div><i/>
      <div><Activity size={17}/><span>Traceable exchange status</span></div>
    </div>
    <ProblemSection/>
    <SolutionSection/>
    <WorkflowSection/>
    <FeatureSection/>
    <SecuritySection/>
    <SimulationSection reducedMotion={reducedMotion}/>
    <TechnologySection/>
    <section className="public-final-cta">
      <div className="public-final-lines" aria-hidden="true"><i/><i/><i/><i/><i/></div>
      <div className="public-final-content" data-reveal>
        <span className="public-eyebrow"><i/> CONNECTED COMPLIANCE WORKFLOWS</span>
        <h2>The future of connected crypto compliance starts here.</h2>
        <p>Experience an information-exchange gateway designed to connect digital asset service providers.</p>
        <div className="public-hero-actions"><Link className="public-button public-button-primary" to="/login">Launch Northstar Gateway <ArrowUpRight size={16}/></Link><a className="public-button public-button-outline" href="#features">Explore Features <ArrowDown size={16}/></a></div>
      </div>
    </section>
    <Footer/>
  </main>
}
