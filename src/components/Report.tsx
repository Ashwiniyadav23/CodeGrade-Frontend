import { Evaluation, EvalCriterion, LEVEL_LABEL, LEVELS } from '../lib/api'
import { Card, Badge } from './ui'
type Props = { ev:Evaluation; editable?:boolean; onChange?:(e:Evaluation)=>void }
export default function Report({ ev, editable, onChange }:Props) {
  const levelFor = (total:number):Evaluation['performance_level'] => { const percentage = ev.max ? total / ev.max * 100 : 0; return percentage < 30 ? 'Basic' : percentage < 70 ? 'Average' : percentage < 85 ? 'Good' : 'Excellent' }
  const setCrit = (i:number, patch:Partial<EvalCriterion>) => {
    const criteria = ev.criteria.map((c,j)=> j===i ? { ...c, ...patch, score: Math.min(Math.max(Number(patch.score ?? c.score),0), c.max) } : c)
    const total = criteria.reduce((s,c)=>s+Number(c.score),0) + Number(ev.theory_total || 0)
    onChange?.({ ...ev, criteria, total, performance_level: levelFor(total) })
  }
  const list = (k:'strengths'|'weaknesses'|'suggestions', title:string) => <Card className="min-w-0"><h3 className="mb-3 text-sm font-semibold tracking-tight text-slate-900">{title}</h3>
    {editable ? <textarea rows={5} value={ev[k].join('\n')} onChange={e=>onChange?.({ ...ev, [k]: e.target.value.split('\n').filter(Boolean) })}/>
    : <ul className="list-disc space-y-2 pl-4 text-sm leading-6 text-slate-600 [overflow-wrap:anywhere]">{ev[k].map((s,i)=><li key={i}>{s}</li>)}</ul>}</Card>
  return <div className="space-y-4">
    <Card className="flex items-center justify-between overflow-hidden bg-gradient-to-r from-white via-white to-blue-50/70"><div><div className="text-xs font-semibold uppercase tracking-wider text-slate-500">Total marks</div><div className="mt-1 text-4xl font-semibold tracking-tight text-slate-950">{ev.total}<span className="text-xl font-normal text-slate-400"> / {ev.max}</span></div><div className="mt-2 text-sm text-slate-600">Performance: <span className="font-semibold text-slate-900">{ev.performance_level}</span></div></div>
      <Badge tone={ev.status==='published'?'green':'amber'}>{ev.status==='published'?'Published':'Draft'}</Badge></Card>
    <Card><h3 className="mb-2 text-sm font-semibold tracking-tight text-slate-900">AI feedback summary</h3>{editable ? <textarea rows={3} value={ev.summary} onChange={e=>onChange?.({ ...ev, summary:e.target.value })}/> : <p className="text-sm leading-6 text-slate-600">{ev.summary}</p>}</Card>
    {ev.theory_criteria?.length ? <Card><h3 className="mb-3 text-sm font-semibold">Theory assessment</h3><div className="space-y-4">{ev.theory_criteria.map((c:any,i:number)=><div key={c.question_id} className="border-b border-zinc-100 pb-3 last:border-0"><p className="font-medium">{i+1}. {c.question}</p><p className="mt-1 whitespace-pre-wrap text-sm text-zinc-600"><strong>Answer:</strong> {c.answer || 'No answer'}</p><div className="mt-1 flex items-center gap-2 text-sm"><span>{editable ? <input className="!w-16" type="number" value={c.score} onChange={e=>{ const theory_criteria=ev.theory_criteria!.map((x:any,j:number)=>j===i?{...x,score:Math.min(Math.max(Number(e.target.value)||0,0),x.max)}:x); const theory_total=theory_criteria.reduce((s:number,x:any)=>s+x.score,0); onChange?.({...ev,theory_criteria,theory_total,total:(ev.practical_total||0)+theory_total}) }}/> : c.score} / {c.max}</span></div><p className="mt-1 text-sm text-zinc-700">{editable ? <textarea rows={2} value={c.feedback} onChange={e=>onChange?.({...ev,theory_criteria:ev.theory_criteria!.map((x:any,j:number)=>j===i?{...x,feedback:e.target.value}:x)})}/> : c.feedback}</p></div>)}</div></Card> : null}
    <Card className="divide-y divide-zinc-100 p-0">{ev.criteria.map((c,i)=><div key={c.criterion_id} className="p-5">
      <div className="flex items-center justify-between"><div className="font-medium">{c.name}</div>
        <div className="flex items-center gap-2">{editable ? <><select className="!w-40" value={c.level} onChange={e=>setCrit(i,{ level:e.target.value })}>{LEVELS.map(l=><option key={l} value={l}>{LEVEL_LABEL[l]}</option>)}</select>
          <input className="!w-16" type="number" value={c.score} onChange={e=>setCrit(i,{ score:Number(e.target.value) })}/></> : <><Badge tone="blue">{LEVEL_LABEL[c.level] ?? c.level}</Badge><span className="text-sm font-medium">{c.score}</span></>}
          <span className="text-sm text-zinc-500">/ {c.max}</span></div></div>
      {editable ? <textarea className="mt-2" rows={3} value={c.feedback} onChange={e=>setCrit(i,{ feedback:e.target.value })}/> : <p className="mt-2 text-sm text-zinc-700">{c.feedback}</p>}
      {editable ? <textarea className="mt-2" rows={2} placeholder="Evidence supporting this score" value={c.evidence} onChange={e=>setCrit(i,{ evidence:e.target.value })}/> : c.evidence && <pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-md bg-zinc-50 p-2 text-xs text-zinc-600">{c.evidence}</pre>}</div>)}</Card>
    {editable ? <Card><h3 className="mb-2 text-sm font-semibold">Mentor recommendations</h3><textarea rows={5} value={ev.mentor_recommendations} onChange={e=>onChange?.({ ...ev, mentor_recommendations:e.target.value })}/></Card>
      : <Card><h3 className="mb-2 text-sm font-semibold">Mentor recommendations</h3><p className="whitespace-pre-wrap text-sm text-zinc-700">{ev.mentor_recommendations}</p></Card>}
    <div className="grid gap-4 md:grid-cols-3">{list('strengths','Strengths')}{list('weaknesses','Areas for improvement')}{list('suggestions','Improvement suggestions')}</div></div>
}
