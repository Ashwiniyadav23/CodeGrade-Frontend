import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { Badge, Button, Card, PageHeader } from '../../components/ui'

type Row = {
  id: string
  status: string
  evaluation_status: 'draft' | 'published' | null
  created_at: string
  total: number | null
  student?: { full_name?: string; email?: string; batch?: string }
  assessment?: { title?: string; max_marks?: number; difficulty?: string; language?: string }
}
type Tab = 'all' | 'pending' | 'in_review' | 'evaluated' | 'published'
const PAGE_SIZE = 10
const tabs: { id: Tab; label: string }[] = [
  { id: 'all', label: 'All Submissions' }, { id: 'pending', label: 'Pending' },
  { id: 'in_review', label: 'In Review' }, { id: 'evaluated', label: 'Evaluated' }, { id: 'published', label: 'Published' },
]
const groupFor = (row: Row): Exclude<Tab, 'all'> => {
  if (row.status === 'published' || row.evaluation_status === 'published') return 'published'
  if (row.status === 'evaluating') return 'in_review'
  if (row.evaluation_status === 'draft' || row.status === 'review') return 'evaluated'
  return 'pending'
}
const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?'
const dateParts = (date: string) => {
  const parsed = new Date(date)
  return { date: parsed.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }), time: parsed.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) }
}
const statusLabel = (row: Row) => ({ pending: 'Pending', in_review: 'In review', evaluated: 'Evaluated', published: 'Published' }[groupFor(row)])
const statusColor = (row: Row) => ({ pending: 'amber', in_review: 'blue', evaluated: 'violet', published: 'green' }[groupFor(row)])

export default function Submissions() {
  const [rows, setRows] = useState<Row[]>([])
  const [tab, setTab] = useState<Tab>('all')
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const load = () => {
    setLoading(true)
    setLoadError('')
    return api.get('/submissions').then(setRows).catch((error: Error) => setLoadError(error.message)).finally(() => setLoading(false))
  }
  useEffect(() => { void load() }, [])

  const counts = useMemo(() => rows.reduce((acc, row) => { acc[groupFor(row)] += 1; return acc }, { pending: 0, in_review: 0, evaluated: 0, published: 0 }), [rows])
  const filtered = useMemo(() => tab === 'all' ? rows : rows.filter(row => groupFor(row) === tab), [rows, tab])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const selectTab = (next: Tab) => { setTab(next); setPage(1) }
  useEffect(() => { if (page > pageCount) setPage(pageCount) }, [page, pageCount])

  const remove = async (id: string) => {
    if (!confirm('Permanently delete this submission, its evaluation, and uploaded files? This cannot be undone.')) return
    try { await api.del(`/submissions/${id}`); await load() } catch (e: any) { alert(e.message) }
  }

  const metrics = [
    { label: 'Total submissions', value: rows.length, icon: '▤', tone: 'slate' },
    { label: 'Pending', value: counts.pending, icon: '◷', tone: 'amber' },
    { label: 'In review', value: counts.in_review, icon: '◌', tone: 'blue' },
    { label: 'Evaluated', value: counts.evaluated, icon: '✓', tone: 'violet' },
    { label: 'Published', value: counts.published, icon: '↗', tone: 'green' },
  ]

  return <>
    <PageHeader title="Submissions" sub="Review student work, track evaluation progress, and publish results." />

    <section aria-label="Submission summary" className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {metrics.map(metric => <Card key={metric.label} className="flex items-center gap-3.5 p-4">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base font-semibold ${metric.tone === 'amber' ? 'bg-amber-50 text-amber-700' : metric.tone === 'blue' ? 'bg-blue-50 text-blue-700' : metric.tone === 'violet' ? 'bg-violet-50 text-violet-700' : metric.tone === 'green' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{metric.icon}</div>
        <div><p className="text-xs font-medium text-slate-500">{metric.label}</p><p className="mt-0.5 text-2xl font-semibold tracking-tight text-slate-950">{loading ? '—' : metric.value}</p></div>
      </Card>)}
    </section>

    <Card className="overflow-hidden p-0">
      <div className="border-b border-slate-200 px-4 pt-2 sm:px-6">
        <div className="flex gap-1 overflow-x-auto" role="tablist" aria-label="Filter submissions by status">
          {tabs.map(item => <button key={item.id} role="tab" aria-selected={tab === item.id} onClick={() => selectTab(item.id)} className={`relative flex shrink-0 items-center gap-2 px-3 py-4 text-sm font-semibold transition ${tab === item.id ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'}`}>
            {item.label}<span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tab === item.id ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}`}>{item.id === 'all' ? rows.length : counts[item.id]}</span>
            {tab === item.id && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-blue-600" />}
          </button>)}
        </div>
      </div>

      {loading ? <div className="px-5 py-16 text-center text-sm text-slate-500">Loading submissions…</div> : loadError ? <div className="px-5 py-16 text-center"><p className="text-sm font-semibold text-slate-800">Couldn’t load submissions</p><p className="mt-1 text-sm text-slate-500">{loadError}</p><Button className="mt-4" variant="outline" onClick={() => void load()}>Try again</Button></div> : pageRows.length ? <>
        <div className="hidden grid-cols-[minmax(190px,1.15fr)_minmax(170px,1fr)_minmax(130px,.8fr)_minmax(110px,.7fr)_minmax(100px,.65fr)_auto] gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-3 text-[10px] font-bold uppercase tracking-[.12em] text-slate-400 lg:grid">
          <span>Student</span><span>Assessment</span><span>Submitted</span><span>Status</span><span>Score</span><span className="text-right">Actions</span>
        </div>
        <div className="divide-y divide-slate-100">
          {pageRows.map(row => {
            const submitted = dateParts(row.created_at)
            const group = groupFor(row)
            return <article key={row.id} className="px-4 py-5 transition hover:bg-slate-50/60 sm:px-6">
              <div className="grid gap-4 lg:grid-cols-[minmax(190px,1.15fr)_minmax(170px,1fr)_minmax(130px,.8fr)_minmax(110px,.7fr)_minmax(100px,.65fr)_auto] lg:items-center lg:gap-4">
                <div className="flex min-w-0 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-xs font-bold text-indigo-700">{initials(row.student?.full_name)}</div><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{row.student?.full_name || 'Unknown student'}</p><p className="truncate text-xs text-slate-500">{row.student?.email || 'No email'}</p></div></div>
                <div className="min-w-0 pl-[52px] lg:pl-0"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 lg:hidden">Assessment</p><p className="truncate text-sm font-semibold text-slate-800">{row.assessment?.title || 'Untitled assessment'}</p><p className="mt-0.5 text-xs text-slate-500">{row.assessment?.difficulty || 'Level not set'}{row.assessment?.language ? ` · ${row.assessment.language}` : ''}</p></div>
                <div className="pl-[52px] text-xs text-slate-600 lg:pl-0"><span className="mr-2 text-[10px] font-bold uppercase tracking-wider text-slate-400 lg:hidden">Submitted</span><span className="font-medium">{submitted.date}</span><span className="ml-2 text-slate-400">{submitted.time}</span></div>
                <div className="pl-[52px] lg:pl-0"><Badge tone={statusColor(row)}>{statusLabel(row)}</Badge></div>
                <div className="pl-[52px] lg:pl-0"><p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 lg:hidden">Score</p><p className="text-sm font-semibold text-slate-800">{row.total != null ? <>{row.total}<span className="font-normal text-slate-400"> / {row.assessment?.max_marks ?? '—'}</span></> : <span className="font-normal text-slate-400">Not evaluated</span>}</p></div>
                <div className="flex flex-wrap gap-2 pl-[52px] lg:justify-end lg:pl-0">
                  {group === 'pending' || group === 'in_review' ? <Link to={`/admin/submissions/${row.id}`}><Button className="h-9 px-3">Review submission <span aria-hidden="true">→</span></Button></Link> : <Link to={`/admin/submissions/${row.id}`}><Button className="h-9 px-3" variant="outline">View evaluation</Button></Link>}
                  {group === 'evaluated' && <Link to={`/admin/submissions/${row.id}?publish=1`}><Button className="h-9 px-3" variant="outline">Publish result</Button></Link>}
                  <Button className="h-9 px-3" variant="ghost" onClick={() => void remove(row.id)} aria-label={`Delete submission by ${row.student?.full_name || 'unknown student'}`}>Delete</Button>
                </div>
              </div>
            </article>
          })}
        </div>
        <footer className="flex flex-col gap-3 border-t border-slate-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-xs text-slate-500">Showing <span className="font-semibold text-slate-700">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)}</span> of <span className="font-semibold text-slate-700">{filtered.length}</span> submissions</p>
          <div className="flex items-center gap-2"><Button variant="outline" className="h-9 px-3" disabled={page <= 1} onClick={() => setPage(current => Math.max(1, current - 1))}>← Previous</Button><span className="px-2 text-xs font-medium text-slate-500">Page {page} of {pageCount}</span><Button variant="outline" className="h-9 px-3" disabled={page >= pageCount} onClick={() => setPage(current => Math.min(pageCount, current + 1))}>Next →</Button></div>
        </footer>
      </> : <div className="px-5 py-16 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-xl text-slate-500">▤</div><p className="mt-3 font-semibold text-slate-800">{rows.length ? 'No submissions in this status' : 'No submissions yet'}</p><p className="mt-1 text-sm text-slate-500">{rows.length ? 'Choose another status tab to see more work.' : 'Student submissions will appear here.'}</p></div>}
    </Card>
  </>
}
