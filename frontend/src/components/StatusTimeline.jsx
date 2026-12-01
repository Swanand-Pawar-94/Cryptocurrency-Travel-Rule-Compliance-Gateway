import { Check, Circle, LoaderCircle } from 'lucide-react'
import { dateTime, titleCase } from '../utils/format'

export default function StatusTimeline({ history = [] }) {
  if (!history.length) return <div className="muted-block">No status history was returned by the API.</div>
  return <div className="timeline">{history.map((event, index) => { const last = index === history.length - 1; return <div className="timeline-item" key={`${event.to}-${index}`}><div className={`timeline-dot ${last ? 'timeline-current' : 'timeline-done'}`}>{last ? <LoaderCircle size={13}/> : <Check size={13}/>}</div><div className="timeline-content"><div className="timeline-title">{titleCase(event.to)}</div>{event.note && <p>{event.note}</p>}<time>{dateTime(event.at)}</time></div><Circle className="timeline-ring" size={7}/></div> })}</div>
}
