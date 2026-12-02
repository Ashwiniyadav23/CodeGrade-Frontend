import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../lib/api'
import { Button } from '../../components/ui'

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
const dateLabel = (date: string) => new Date(date).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
const timeLabel = (date: string) => new Date(date).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const statusLabel = (row: Row) => ({ pending: 'Pending', in_review: 'In Review', evaluated: 'Evaluated', published: 'Published' }[groupFor(row)])
const statusStyle = (row: Row) => ({
  pending: 'bg-amber-50 text-amber-700', in_review: 'bg-blue-50 text-blue-700',
  evaluated: 'bg-violet-50 text-violet-700', published: 'bg-emerald-50 text-emerald-700',
}[groupFor(row)])

export default function Submissions() {
  const [rows, setRows] = useState<Row[]>([])
  const [tab, setTab] = useState<Tab>('all')
  const [studentQuery, setStudentQuery] = useState('')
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
  const filtered = useMemo(() => {
    const query = studentQuery.trim().toLowerCase()
    return rows.filter(row => {
      const matchesTab = tab === 'all' || groupFor(row) === tab
      const studentText = `${row.student?.full_name ?? ''} ${row.student?.email ?? ''}`.toLowerCase()
      return matchesTab && (!query || studentText.includes(query))
    })
  }, [rows, tab, studentQuery])
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const selectTab = (next: Tab) => { setTab(next); setPage(1) }
  useEffect(() => { if (page > pageCount) setPage(pageCount) }, [page, pageCount])

  const remove = async (id: string) => {
    if (!confirm('Permanently delete this submission, its evaluation, and uploaded files? This cannot be undone.')) return
    try { await api.del(`/submissions/${id}`); await load() } catch (error: any) { alert(error.message) }
  }

  const summaries = [
    { label: 'All', value: rows.length }, { label: 'Pending', value: counts.pending },
    { label: 'In Review', value: counts.in_review }, { label: 'Evaluated', value: counts.evaluated + counts.published },
  ]

  return <div className="min-h-screen border border-slate-200 bg-white px-5 py-7 text-slate-900 sm:rounded-[30px] sm:px-7 sm:py-8 lg:px-10 lg:py-8">
    <header className="flex flex-col gap-5 border-b border-slate-200 pb-7 sm:flex-row sm:items-center sm:justify-between">
      <div><h1 className="text-[32px] font-semibold leading-tight tracking-tight sm:text-[40px]">Submissions</h1><p className="mt-2 text-base text-slate-500 sm:text-xl">Manage and evaluate student work</p></div>
      <div className="w-fit rounded-full bg-blue-50 px-4 py-2 text-sm font-medium tracking-wide text-blue-700 sm:text-base">{loading ? '—' : rows.length} Submissions</div>
    </header>

    <div className="border-b border-slate-200 py-5">
      <label className="relative block w-full sm:max-w-md"><span className="sr-only">Search students by name or email</span><span aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-lg text-slate-400">⌕</span><input value={studentQuery} onChange={event => { setStudentQuery(event.target.value); setPage(1) }} placeholder="Search students by name or email" className="!h-12 !rounded-2xl !border-slate-300 !bg-white !pl-11 !text-slate-900 !shadow-sm placeholder:!text-slate-400 focus:!border-blue-500 focus:!ring-blue-500/20" /></label>
    </div>

    <section aria-label="Submission summary" className="grid grid-cols-2 border-b border-slate-200 py-6 sm:grid-cols-4 sm:py-8">
      {summaries.map((summary, index) => <div key={summary.label} className={`px-2 py-3 sm:px-4 sm:py-2 ${index > 0 ? 'sm:border-l sm:border-slate-200' : ''}`}>
        <p className="text-[28px] font-semibold leading-none tracking-tight sm:text-[40px]">{loading ? '—' : summary.value}</p><p className="mt-3 text-sm text-slate-500 sm:mt-5 sm:text-lg">{summary.label}</p>
      </div>)}
    </section>

    <nav className="flex gap-2 overflow-x-auto border-b border-slate-200 py-5" role="tablist" aria-label="Filter submissions by status">
      {tabs.map(item => <button key={item.id} role="tab" aria-selected={tab === item.id} onClick={() => selectTab(item.id)} className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium transition sm:px-4 sm:text-base ${tab === item.id ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}`}>
        {item.label}
      </button>)}
    </nav>

    <section className="pt-7">
      <div className="mb-5 flex items-center justify-between"><h2 className="text-xl font-semibold tracking-tight sm:text-2xl">Submission list</h2>{tab !== 'all' && <span className="text-sm text-slate-500">{filtered.length} results</span>}</div>

      {loading ? <div className="rounded-[22px] border border-slate-200 px-5 py-16 text-center text-sm text-slate-500">Loading submissions…</div> : loadError ? <div className="rounded-[22px] border border-slate-200 px-5 py-16 text-center"><p className="font-semibold">Couldn’t load submissions</p><p className="mt-1 text-sm text-slate-500">{loadError}</p><Button className="mt-4" onClick={() => void load()}>Try again</Button></div> : pageRows.length ? <div className="space-y-4">
        {pageRows.map(row => {
          const group = groupFor(row)
          return <article key={row.id} className="rounded-[22px] border border-slate-200 bg-white px-5 py-5 shadow-sm shadow-slate-200/40 transition-colors hover:border-slate-300 hover:bg-slate-50/40 sm:px-6 sm:py-6">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0"><h3 className="truncate text-lg font-semibold sm:text-2xl">{row.student?.full_name || 'Unknown student'}</h3><p className="mt-2 break-all text-sm text-slate-500 sm:text-base">{row.student?.email || 'No email'}</p></div>
              <span className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-medium sm:text-base ${statusStyle(row)}`}>{statusLabel(row)}</span>
            </div>
            <div className="my-5 border-t border-slate-200 sm:my-6" />
            <dl className="space-y-3.5 sm:space-y-4">
              <div className="flex items-start justify-between gap-5"><dt className="text-sm text-slate-500 sm:text-base">Assessment</dt><dd className="max-w-[68%] text-right text-base font-semibold sm:text-xl">{row.assessment?.title || 'Untitled assessment'}{row.assessment?.difficulty && <span className="mt-1 block text-xs font-normal text-slate-500 sm:text-sm">{row.assessment.difficulty}{row.assessment.language ? ` · ${row.assessment.language}` : ''}</span>}</dd></div>
              <div className="flex items-start justify-between gap-5"><dt className="text-sm text-slate-500 sm:text-base">Submitted</dt><dd className="text-right text-base font-semibold sm:text-xl">{dateLabel(row.created_at)} · {timeLabel(row.created_at)}</dd></div>
              <div className="flex items-start justify-between gap-5"><dt className="text-sm text-slate-500 sm:text-base">Score</dt><dd className="text-right text-base font-semibold sm:text-xl">{row.total != null ? `${row.total} / ${row.assessment?.max_marks ?? '—'}` : <span className="font-normal text-slate-500">Not evaluated</span>}</dd></div>
            </dl>
            <div className="my-5 border-t border-slate-200 sm:my-6" />
            <div className="flex flex-wrap justify-end gap-2">
              {(group === 'pending' || group === 'in_review') && <Link to={`/admin/submissions/${row.id}`}><Button className="h-10 rounded-full bg-blue-50 px-4 text-blue-700 shadow-none hover:bg-blue-100">Review Submission <span aria-hidden="true">→</span></Button></Link>}
              {(group === 'evaluated' || group === 'published') && <Link to={`/admin/submissions/${row.id}`}><Button className="h-10 rounded-full bg-blue-50 px-4 text-blue-700 shadow-none hover:bg-blue-100">View Evaluation <span aria-hidden="true">→</span></Button></Link>}
              {group === 'evaluated' && <Link to={`/admin/submissions/${row.id}?publish=1`}><Button className="h-10 rounded-full border border-slate-300 bg-white px-4 text-slate-700 shadow-none hover:bg-slate-50">Publish Result</Button></Link>}
              <Button className="h-10 rounded-full px-4 text-slate-500" variant="ghost" onClick={() => void remove(row.id)} aria-label={`Delete submission by ${row.student?.full_name || 'unknown student'}`}>Delete</Button>
            </div>
          </article>
        })}
        <footer className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500">Showing <span className="text-slate-800">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, filtered.length)}</span> of <span className="text-slate-800">{filtered.length}</span> submissions</p>
          <div className="flex items-center gap-2"><Button variant="outline" className="h-9 border-slate-300 bg-white text-slate-700 hover:bg-slate-50" disabled={page <= 1} onClick={() => setPage(current => Math.max(1, current - 1))}>← Previous</Button><span className="px-2 text-sm text-slate-500">Page {page} of {pageCount}</span><Button variant="outline" className="h-9 border-slate-300 bg-white text-slate-700 hover:bg-slate-50" disabled={page >= pageCount} onClick={() => setPage(current => Math.min(pageCount, current + 1))}>Next →</Button></div>
        </footer>
      </div> : <div className="rounded-[22px] border border-slate-200 px-5 py-16 text-center"><p className="font-semibold">{studentQuery ? 'No matching students' : rows.length ? 'No submissions in this status' : 'No submissions yet'}</p><p className="mt-1 text-sm text-slate-500">{studentQuery ? 'Try a different student name or email.' : rows.length ? 'Choose another tab to view submissions.' : 'Student submissions will appear here.'}</p></div>}
    </section>
  </div>
}
