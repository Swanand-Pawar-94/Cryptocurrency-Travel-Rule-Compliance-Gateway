import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export default function ActivityTimeline({ series }) {
  if (!series || !Array.isArray(series.points)) return <div className="chart-empty">Persisted activity history is not returned by the current API.</div>
  const points = series?.points || []
  const hasEvents = points.some((point) => point.started || point.completed || point.rejected)
  if (!hasEvents) return <div className="chart-empty">No persisted exchange events in this period.</div>
  return <div className="timeline-chart" role="img" aria-label={`Persisted exchange events over ${series.period}`}>
    <ResponsiveContainer width="100%" height="100%"><LineChart data={points} margin={{ top: 8, right: 12, left: -22, bottom: 4 }}>
      <CartesianGrid vertical={false} stroke="#1d2c3e"/>
      <XAxis dataKey="label" tick={{ fill: '#7f93a8', fontSize: 9 }} axisLine={false} tickLine={false} minTickGap={18}/>
      <YAxis allowDecimals={false} tick={{ fill: '#71869d', fontSize: 10 }} axisLine={false} tickLine={false}/>
      <Tooltip labelStyle={{ color: '#b7c9d6' }} contentStyle={{ background: '#101e30', border: '1px solid #26394f', borderRadius: 10, color: '#eef7ff', fontSize: 10 }}/>
      <Line type="monotone" dataKey="started" name="Started" stroke="#54d9e8" strokeWidth={2} dot={false} activeDot={{ r: 4 }}/>
      <Line type="monotone" dataKey="completed" name="Information exchange completed" stroke="#6dcc9b" strokeWidth={2} dot={false} activeDot={{ r: 4 }}/>
      <Line type="monotone" dataKey="rejected" name="Rejected exchange" stroke="#f38b91" strokeWidth={2} dot={false} activeDot={{ r: 4 }}/>
    </LineChart></ResponsiveContainer>
  </div>
}
