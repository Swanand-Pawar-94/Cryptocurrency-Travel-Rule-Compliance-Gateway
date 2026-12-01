import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
const colors = ['#47c9d5', '#91a6ff', '#e8b85e', '#f58b79', '#6dcc9b', '#73879f', '#cc82e6']
export default function StatusDonut({ stats = {} }) {
  const data = Object.entries(stats).map(([name, value]) => ({ name: name.replaceAll('_', ' '), value })).filter((item) => item.value > 0)
  if (!data.length) return <div className="chart-empty">No request status data is available yet.</div>
  return <div className="donut-wrap"><div className="donut-chart"><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={data} dataKey="value" nameKey="name" innerRadius={65} outerRadius={88} paddingAngle={4} stroke="none">{data.map((item, i) => <Cell key={item.name} fill={colors[i % colors.length]}/>)}</Pie><Tooltip contentStyle={{ background: '#101e30', border: '1px solid #26394f', borderRadius: 10, color: '#eef7ff' }} itemStyle={{ color: '#dbe8f4' }}/></PieChart></ResponsiveContainer><div className="donut-center"><strong>{Object.values(stats).reduce((a, b) => a + Number(b || 0), 0)}</strong><span>REQUESTS</span></div></div><div className="donut-legend">{data.map((item, i) => <div key={item.name}><span className="legend-swatch" style={{ background: colors[i % colors.length] }}/><span>{item.name}</span><strong>{item.value}</strong></div>)}</div></div>
}
