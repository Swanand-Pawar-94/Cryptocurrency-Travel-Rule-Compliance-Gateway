import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
export default function ActivityBars({ stats = {} }) {
  const data = Object.entries(stats).map(([name, count]) => ({ status: name.replaceAll('_', ' ').toLowerCase(), count }))
  if (!data.length) return <div className="chart-empty">Status activity will appear when requests are available.</div>
  return <ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 10, right: 12, left: -22, bottom: 4 }}><CartesianGrid vertical={false} stroke="#1d2c3e"/><XAxis dataKey="status" tick={{ fill: '#7f93a8', fontSize: 10 }} axisLine={false} tickLine={false} interval={0} angle={-12} textAnchor="end" height={48}/><YAxis allowDecimals={false} tick={{ fill: '#71869d', fontSize: 11 }} axisLine={false} tickLine={false}/><Tooltip cursor={{ fill: '#17263a' }} contentStyle={{ background: '#101e30', border: '1px solid #26394f', borderRadius: 10, color: '#eef7ff' }}/><Bar dataKey="count" name="Requests" fill="#54d9e8" radius={[5, 5, 0, 0]} maxBarSize={44}/></BarChart></ResponsiveContainer>
}
