import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, Evaluation } from '../../lib/api'
import Report from '../../components/Report'
import { Badge, Button, Card, PageHeader, statusTone } from '../../components/ui'

export default function Review() {
  const { id } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [s, setS] = useState<any>(null)
  const [ev, setEv] = useState<Evaluation | null>(null)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [editing, setEditing] = useState(false)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const data = await api.get('/submissions/' + id)
      setS(data.submission)
      setEv(data.evaluation)
    } catch (error: any) { setLoadError(error.message) }
    finally { setLoading(false) }
  }
  useEffect(() => { void load() }, [id])
  useEffect(() => {
    if (ev && searchParams.get('publish') === '1' && ev.status !== 'published') setEditing(true)
  }, [ev, searchParams])

  const run = async () => {
    setBusy('ai'); setErr('')
    try { await api.post(`/submissions/${id}/evaluate`); await load() }
    catch (error: any) { setErr(error.message) }
    finally { setBusy('') }
  }
  const save = async (publish: boolean) => {
    if (!ev) return
    setBusy('save')
    try {
      await api.put(`/submissions/${id}/evaluation`, { ...ev, publish })
      setEditing(false)
      if (publish && searchParams.has('publish')) setSearchParams({}, { replace: true })
      await load()
    } catch (error: any) { alert(error.message) }
    finally { setBusy('') }
  }
  const cancelEdit = async () => {
    setEditing(false)
    if (searchParams.has('publish')) setSearchParams({}, { replace: true })
    await load()
  }
  const remove = async () => {
    if (!confirm('Permanently delete this submission, its evaluation, and uploaded files? This cannot be undone.')) return
    try { await api.del(`/submissions/${id}`); window.location.href = '/admin/submissions' }
    catch (error: any) { alert(error.message) }
  }

  if (loading && !s) return <Card className="py-16 text-center text-sm text-slate-500">Loading submission…</Card>
  if (loadError && !s) return <Card className="py-12 text-center"><p className="font-semibold text-slate-800">Couldn’t load this submission</p><p className="mt-1 text-sm text-slate-500">{loadError}</p><div className="mt-4 flex justify-center gap-2"><Link to="/admin/submissions"><Button variant="outline">Back to submissions</Button></Link><Button onClick={() => void load()}>Try again</Button></div></Card>
  if (!s) return null

  const assessment = s.assessment || {}
  const submitted = new Date(s.created_at)
  const hasProject = s.zip_path || s.file_id || s.cloudinary_url || s.github_url
  const published = ev?.status === 'published' || s.status === 'published'
  return <>
    <div className="mb-4"><Link to="/admin/submissions" className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 transition hover:text-slate-900"><span aria-hidden="true">←</span> Back to submissions</Link></div>
    <PageHeader title={assessment.title || 'Submission review'} sub="Review the submitted project, inspect the rubric feedback, and publish the result." action={<Badge tone={statusTone[s.status] || 'gray'}>{String(s.status || 'pending').replaceAll('_', ' ')}</Badge>} />

    <section aria-label="Submission and assessment details" className="mb-5 grid gap-4 lg:grid-cols-3">
      <Card className="p-5"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Student</p><div className="mt-4 flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-50 text-sm font-bold text-indigo-700">{(s.student?.full_name || '?').split(/\s+/).slice(0, 2).map((part: string) => part[0]).join('').toUpperCase()}</div><div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-900">{s.student?.full_name || 'Unknown student'}</p><p className="mt-0.5 truncate text-xs text-slate-500">{s.student?.email || 'No email'}</p>{s.student?.batch && <p className="mt-1 text-xs text-slate-400">{s.student.batch}</p>}</div></div></Card>
      <Card className="p-5"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Assessment</p><p className="mt-4 text-sm font-semibold text-slate-900">{assessment.title || 'Untitled assessment'}</p><p className="mt-1 text-xs text-slate-500">{[assessment.difficulty, assessment.language].filter(Boolean).join(' · ') || 'Level not set'}{assessment.max_marks != null ? ` · ${assessment.max_marks} marks` : ''}</p>{assessment.description && <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-500">{assessment.description}</p>}</Card>
      <Card className="p-5"><p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Submission</p><p className="mt-4 text-sm font-semibold text-slate-900">{submitted.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</p><p className="mt-1 text-xs text-slate-500">{submitted.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })} · Version {s.version || 1}</p><div className="mt-3 flex items-center gap-2"><Badge tone={published ? 'green' : ev ? 'violet' : 'amber'}>{published ? 'Published' : ev ? 'Evaluated draft' : 'Awaiting evaluation'}</Badge>{ev && <span className="text-xs text-slate-500">{ev.total} / {ev.max} marks</span>}</div></Card>
    </section>

    <section aria-label="Submitted project and admin actions" className="mb-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto]">
      <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"><div><h2 className="text-sm font-semibold text-slate-900">Submitted project</h2><p className="mt-1 text-xs text-slate-500">Download the submitted archive or open the linked repository.</p></div><div className="flex flex-wrap gap-2">
        {(s.zip_path || s.file_id || s.cloudinary_url) && <Button variant="outline" onClick={() => api.download(`/submissions/${id}/download`, 'submission.zip')}>↓ Download project</Button>}
        {s.github_url && <a className="inline-flex h-10 items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50" href={s.github_url} target="_blank" rel="noreferrer">Open GitHub ↗</a>}
        {!hasProject && <span className="text-sm text-slate-500">No project file or repository attached.</span>}
      </div></Card>
      <Card className="flex flex-wrap items-center gap-2 p-3 sm:justify-end"><Button variant="ghost" onClick={remove} disabled={!!busy || editing}>Delete submission</Button><Button variant="outline" onClick={run} disabled={!!busy || editing}>{busy === 'ai' ? 'Evaluating…' : ev ? 'Re-run AI evaluation' : 'Run AI evaluation'}</Button>
        {ev && !editing && <Button variant="outline" onClick={() => setEditing(true)} disabled={!!busy}>Admin review</Button>}
        {ev && editing && <><Button variant="outline" onClick={() => void cancelEdit()} disabled={!!busy}>Cancel</Button><Button variant="outline" onClick={() => void save(false)} disabled={!!busy}>Save draft</Button><Button onClick={() => void save(true)} disabled={!!busy}>{busy === 'save' ? 'Saving…' : 'Approve & publish'}</Button></>}
      </Card>
    </section>

    {err && <Card className="mb-4 border-red-200 bg-red-50 text-sm text-red-700">{err}</Card>}
    {ev ? <Report ev={ev} editable={editing} onChange={setEv} /> : <Card className="px-6 py-12 text-center"><div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-lg text-amber-700">◷</div><h2 className="mt-3 font-semibold text-slate-900">Evaluation is not ready yet</h2><p className="mx-auto mt-1 max-w-md text-sm leading-6 text-slate-500">Run the AI evaluation to create a rubric based review. You can then edit the feedback before publishing.</p><Button className="mt-5" onClick={run} disabled={!!busy}>{busy === 'ai' ? 'Evaluating…' : 'Run AI evaluation'}</Button></Card>}
  </>
}
