import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { Badge, Button, Card, PageHeader, statusTone } from '../../components/ui'

type Row = {
  id: string
  status: string
  created_at: string
  total: number | null
  student?: { full_name?: string; email?: string; batch?: string }
  assessment?: { title?: string; max_marks?: number }
}

const dateLabel = (date: string) => new Date(date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?'

export default function Submissions() {
  const [rows, setRows] = useState<Row[]>([])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const load = () => api.get('/submissions').then(setRows).finally(() => setLoading(false))
  useEffect(() => { load() }, [])

  const visibleRows = useMemo(() => rows.filter(row => {
    const text = `${row.student?.full_name ?? ''} ${row.student?.email ?? ''} ${row.assessment?.title ?? ''} ${row.student?.batch ?? ''}`.toLowerCase()
    return text.includes(query.toLowerCase()) && (filter === 'all' || (filter === 'needs-review' ? ['submitted', 'review', 'evaluating', 'theory_pending'].includes(row.status) : row.status === filter))
  }), [rows, query, filter])
  const groups = useMemo(() => {
    const map = new Map<string, { title: string; max: number; items: Row[] }>()
    visibleRows.forEach(row => {
      const key = row.assessment?.title || 'Untitled task'
      if (!map.has(key)) map.set(key, { title: key, max: row.assessment?.max_marks ?? 0, items: [] })
      map.get(key)!.items.push(row)
    })
    return [...map.values()].sort((a, b) => a.title.localeCompare(b.title))
  }, [visibleRows])
  const needsReview = rows.filter(row => ['submitted', 'review', 'evaluating', 'theory_pending'].includes(row.status)).length
  const reviewed = rows.filter(row => row.total != null).length

  const remove = async (id: string) => {
    if (!confirm('Permanently delete this submission, its evaluation, and uploaded files? This cannot be undone.')) return
    try { await api.del(`/submissions/${id}`); await load() } catch (e: any) { alert(e.message) }
  }

  return <>
    <PageHeader title="Submissions" sub="See student work grouped by task, then review each submission." />

    <div className="mb-6 grid gap-3 sm:grid-cols-3">
      <Card className="flex items-center gap-3.5 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-lg text-blue-700">↥</div><div><p className="text-xs font-medium text-slate-500">Total submissions</p><p className="mt-0.5 text-xl font-semibold tracking-tight text-slate-950">{rows.length}</p></div></Card>
      <Card className="flex items-center gap-3.5 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-lg text-amber-700">◷</div><div><p className="text-xs font-medium text-slate-500">Awaiting review</p><p className="mt-0.5 text-xl font-semibold tracking-tight text-slate-950">{needsReview}</p></div></Card>
      <Card className="flex items-center gap-3.5 p-4"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-lg text-emerald-700">✓</div><div><p className="text-xs font-medium text-slate-500">Evaluated</p><p className="mt-0.5 text-xl font-semibold tracking-tight text-slate-950">{reviewed}</p></div></Card>
    </div>

    <Card className="mb-5 p-3.5 sm:p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block flex-1 sm:max-w-sm"><span className="sr-only">Search submissions</span><span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">⌕</span><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by task or student" className="!pl-9" /></label>
        <div className="flex items-center gap-1.5 overflow-x-auto" aria-label="Filter submissions">
          {[['all', 'All'], ['needs-review', 'Needs review'], ['published', 'Published'], ['pending', 'Pending']].map(([value, label]) => <button key={value} onClick={() => setFilter(value)} className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${filter === value ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800'}`}>{label}</button>)}
        </div>
      </div>
    </Card>

    <div className="mb-3 flex items-center justify-between"><h2 className="text-sm font-semibold text-slate-800">Tasks</h2><span className="text-xs text-slate-500">{visibleRows.length} {visibleRows.length === 1 ? 'submission' : 'submissions'}</span></div>
    {loading ? <Card className="py-14 text-center text-sm text-slate-500">Loading submissions…</Card> : groups.length ? <div className="space-y-4">
      {groups.map(group => {
        const reviewedCount = group.items.filter(item => item.total != null).length
        return <Card key={group.title} className="overflow-hidden p-0">
          <div className="flex flex-col gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate font-semibold text-slate-900">{group.title}</h3><Badge tone="gray">{group.items.length} {group.items.length === 1 ? 'submission' : 'submissions'}</Badge></div><p className="mt-1 text-xs text-slate-500">{group.max ? `${group.max} marks` : 'Task submissions'} · {reviewedCount} of {group.items.length} evaluated</p></div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 sm:w-28"><div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${group.items.length ? reviewedCount / group.items.length * 100 : 0}%` }} /></div>
          </div>
          <div className="divide-y divide-slate-100">
            {group.items.map(row => <div key={row.id} className="flex flex-col gap-3 px-5 py-4 transition hover:bg-slate-50/60 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">{initials(row.student?.full_name)}</div><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{row.student?.full_name || 'Unknown student'}</p><p className="truncate text-xs text-slate-500">{row.student?.email || 'No email'}{row.student?.batch ? ` · ${row.student.batch}` : ''}</p></div></div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 sm:w-[420px] sm:justify-end"><div className="text-xs text-slate-500"><span className="text-slate-400">Submitted </span>{dateLabel(row.created_at)}</div><Badge tone={statusTone[row.status] || 'gray'}>{row.status.replaceAll('_', ' ')}</Badge><div className="w-[76px] text-right text-sm font-semibold text-slate-700">{row.total != null ? <>{row.total}<span className="font-normal text-slate-400"> / {group.max || '—'}</span></> : <span className="font-normal text-slate-400">No score</span>}</div><div className="ml-auto flex gap-2 sm:ml-0"><Link to={`/admin/submissions/${row.id}`}><Button className="h-9 px-3" variant="outline">Review <span aria-hidden="true">→</span></Button></Link><Button className="h-9 px-3" variant="ghost" onClick={() => remove(row.id)} aria-label={`Delete submission by ${row.student?.full_name || 'unknown student'}`}>Delete</Button></div></div>
            </div>)}
          </div>
        </Card>
      })}
    </div> : <Card className="px-5 py-16 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-xl text-blue-700">↥</div><div className="mt-3 font-semibold text-slate-800">{rows.length ? 'No matching submissions' : 'No submissions yet'}</div><p className="mt-1 text-sm text-slate-500">{rows.length ? 'Try another search or filter.' : 'Student work will appear here, grouped by task.'}</p>{(query || filter !== 'all') && <Button className="mt-4" variant="outline" onClick={() => { setQuery(''); setFilter('all') }}>Clear filters</Button>}</Card>}
  </>
}
