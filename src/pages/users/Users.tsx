import { useEffect, useState, type ReactNode, type SyntheticEvent } from 'react'
import { getToken, API_BASE } from '../../lib/auth'
import { cacheGet, cacheSet, cacheDel } from '../../lib/cache'

const ADMIN_API = `${API_BASE}/api/v1/admin`

type UserStatus = 'active' | 'inactive' | 'on_hold'
type Company = 'skycable' | 'globe' | 'meralco' | 'telcovantage'

type UserRecord = {
  id: number
  company: Company
  role: string
  first_name: string
  last_name: string
  full_name: string
  email: string
  cellphone?: string | null
  status: UserStatus
  last_login?: string | null
  subcontractor_id?: number | null
  subcontractor_name?: string | null
  team_id?: number | null
  team_name?: string | null
}

type CreateForm = {
  company: Company | ''
  role: string
  first_name: string
  last_name: string
  email: string
  cellphone: string
  address: string
  status: UserStatus
}

type EditForm = CreateForm & { id: number }

const emptyForm = (): CreateForm => ({
  company: '', role: '', first_name: '', last_name: '',
  email: '', cellphone: '', address: '', status: 'active',
})

const ROLES = [
  'admin', 'executive', 'project_manager', 'supervisor',
  'encoder', 'viewer', 'field_staff', 'warehouse_incharge',
  'subcontractor_admin', 'lineman', 'technician',
]

const companyCfg: Record<Company, { label: string; badge: string; dot: string }> = {
  skycable:     { label: 'Skycable',     badge: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200',           dot: 'bg-sky-500' },
  globe:        { label: 'Globe',        badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', dot: 'bg-emerald-500' },
  meralco:      { label: 'Meralco',      badge: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',      dot: 'bg-amber-500' },
  telcovantage: { label: 'TelcoVantage', badge: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200',   dot: 'bg-violet-500' },
}

const statusCfg: Record<UserStatus, { label: string; badge: string; dot: string }> = {
  active:   { label: 'Active',   badge: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200', dot: 'bg-emerald-500' },
  inactive: { label: 'Inactive', badge: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200',      dot: 'bg-slate-400' },
  on_hold:  { label: 'On Hold',  badge: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200',       dot: 'bg-amber-400' },
}

const AVATAR_COLORS = [
  'from-blue-500 to-indigo-600', 'from-violet-500 to-purple-600',
  'from-emerald-500 to-teal-600', 'from-orange-500 to-amber-600',
  'from-pink-500 to-rose-600', 'from-cyan-500 to-sky-600',
]

const iCls = 'h-10 w-full rounded-xl border border-[#d8e6f8] bg-[#f7fbff] px-3 text-sm text-slate-800 outline-none transition focus:border-[#1683ff] focus:bg-white focus:ring-4 focus:ring-[#1683ff]/10 dark:border-[#29456e] dark:bg-[#11203a]/70 dark:text-slate-100'
const lCls = 'mb-1 block text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400'
const primaryBtn = 'h-10 rounded-2xl bg-sky-600 px-5 text-sm font-semibold text-white shadow-md shadow-sky-500/30 transition hover:bg-sky-700 disabled:opacity-60'
const secondaryBtn = 'h-10 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-600 transition hover:bg-slate-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'

function authHeaders() {
  return { Authorization: `Bearer ${getToken()}`, Accept: 'application/json', 'Content-Type': 'application/json' }
}

function exportCSV(users: UserRecord[]) {
  const header = ['ID', 'Full Name', 'Email', 'Company', 'Role', 'Status', 'Phone', 'Subcontractor', 'Team']
  const lines = users.map(u => [
    u.id, u.full_name, u.email, u.company, u.role, u.status,
    u.cellphone ?? '', u.subcontractor_name ?? '', u.team_name ?? '',
  ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
  const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a'); a.href = url; a.download = 'users.csv'; a.click()
  URL.revokeObjectURL(url)
}

function F({ label, children }: { label: string; children: ReactNode }) {
  return <div><label className={lCls}>{label}</label>{children}</div>
}

function avatarInitials(u: UserRecord) {
  return `${u.first_name?.[0] ?? ''}${u.last_name?.[0] ?? ''}`.toUpperCase() || '?'
}

function TempPassBanner({ name, password, onClose }: { name: string; password: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-sm overflow-hidden rounded-[28px] border border-emerald-200 bg-white shadow-2xl dark:border-emerald-800 dark:bg-zinc-900">
        <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/30 bg-white/20"><i className="bx bx-check text-white text-xl" /></div>
            <div><p className="text-sm font-bold text-white">Account Created</p><p className="text-xs text-white/80">{name}</p></div>
          </div>
        </div>
        <div className="p-6">
          <p className="text-xs text-slate-500 mb-2">Share this temporary password with the user. They'll be prompted to change it on first login.</p>
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-800 dark:bg-emerald-900/20">
            <i className="bx bx-key text-emerald-600 text-lg" />
            <span className="flex-1 font-mono text-base font-bold tracking-widest text-emerald-700 dark:text-emerald-400">{password}</span>
            <button onClick={() => navigator.clipboard?.writeText(password)}
              className="rounded-lg border border-emerald-300 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-600 hover:bg-emerald-50">
              Copy
            </button>
          </div>
          <button onClick={onClose} className={`${primaryBtn} mt-4 w-full`}>Done</button>
        </div>
      </div>
    </div>
  )
}

/* ── User Form Modal (shared for Add & Edit) ─────────────────────────────── */
function UserFormModal({
  title, subtitle, icon,
  form, onChange, onSubmit, onClose,
  error, saving, isEdit,
}: {
  title: string; subtitle: string; icon: string
  form: CreateForm
  onChange: (patch: Partial<CreateForm>) => void
  onSubmit: (e: SyntheticEvent<HTMLFormElement>) => void
  onClose: () => void
  error: string | null; saving: boolean; isEdit: boolean
}) {
  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[6px]" onClick={onClose} />
      <div className="relative w-full max-w-lg rounded-[30px] border border-[#dbe8ff] bg-white shadow-[0_36px_100px_-34px_rgba(6,36,90,0.5)] dark:border-[#27436a] dark:bg-[#0f1728]">
        <div className="pointer-events-none absolute -left-20 top-0 h-40 w-40 rounded-full bg-[#0072ff]/15 blur-3xl" />
        <div className="relative overflow-hidden rounded-t-[30px] border-b border-white/20 bg-gradient-to-r from-[#0057d9] via-[#0072ff] to-[#00a6ff] px-6 py-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] border border-white/30 bg-white/15">
              <i className={`bx ${icon} text-white text-[19px]`} />
            </div>
            <div className="flex-1">
              <h5 className="text-sm font-bold text-white">{title}</h5>
              <p className="mt-0.5 text-xs text-white/80">{subtitle}</p>
            </div>
            <button onClick={onClose} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/10 text-white/80 hover:bg-white/20">
              <i className="bx bx-x text-[21px]" />
            </button>
          </div>
        </div>

        <form onSubmit={onSubmit} className="relative max-h-[75vh] overflow-y-auto p-6 space-y-4 bg-gradient-to-b from-[#f8fbff]/92 to-white dark:from-[#0f1728] dark:to-[#0f1728]">
          <div className="grid grid-cols-2 gap-4">
            <F label="First Name">
              <input required value={form.first_name} onChange={e => onChange({ first_name: e.target.value })}
                placeholder="Juan" className={iCls} />
            </F>
            <F label="Last Name">
              <input required value={form.last_name} onChange={e => onChange({ last_name: e.target.value })}
                placeholder="Dela Cruz" className={iCls} />
            </F>
          </div>
          <F label="Email Address">
            <input required type="email" value={form.email} onChange={e => onChange({ email: e.target.value })}
              placeholder="juan@example.com" className={iCls} />
          </F>
          <div className="grid grid-cols-2 gap-4">
            <F label="Company">
              <div className="relative">
                <select required value={form.company} onChange={e => onChange({ company: e.target.value as Company })}
                  className={`${iCls} appearance-none pr-8 cursor-pointer`}>
                  <option value="">Select company</option>
                  <option value="skycable">Skycable</option>
                  <option value="globe">Globe</option>
                  <option value="meralco">Meralco</option>
                  <option value="telcovantage">TelcoVantage</option>
                </select>
                <i className="bx bx-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
            </F>
            <F label="Role">
              <div className="relative">
                <select required value={form.role} onChange={e => onChange({ role: e.target.value })}
                  className={`${iCls} appearance-none pr-8 cursor-pointer`}>
                  <option value="">Select role</option>
                  {ROLES.map(r => <option key={r} value={r}>{r.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>)}
                </select>
                <i className="bx bx-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
            </F>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <F label="Cellphone">
              <input value={form.cellphone} onChange={e => onChange({ cellphone: e.target.value })}
                placeholder="09XXXXXXXXX" className={iCls} />
            </F>
            <F label="Status">
              <div className="relative">
                <select value={form.status} onChange={e => onChange({ status: e.target.value as UserStatus })}
                  className={`${iCls} appearance-none pr-8 cursor-pointer`}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="on_hold">On Hold</option>
                </select>
                <i className="bx bx-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
            </F>
          </div>
          {!isEdit && (
            <F label="Address (optional)">
              <input value={form.address} onChange={e => onChange({ address: e.target.value })}
                placeholder="Street, City" className={iCls} />
            </F>
          )}

          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600">{error}</div>}

          <div className="flex gap-2 border-t border-[#e4eefb] pt-4">
            <button type="button" onClick={onClose} className={`${secondaryBtn} flex-1`}>Cancel</button>
            <button type="submit" disabled={saving} className={`${primaryBtn} flex-1`}>
              {saving
                ? <span className="flex items-center justify-center gap-2"><i className="bx bx-loader-alt animate-spin" /> {isEdit ? 'Saving…' : 'Creating…'}</span>
                : isEdit ? 'Save Changes' : 'Create Account'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ── Delete Confirm ──────────────────────────────────────────────────────── */
function DeleteConfirm({ user, loading, error, onConfirm, onCancel }: {
  user: UserRecord; loading: boolean; error: string | null
  onConfirm: () => void; onCancel: () => void
}) {
  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-slate-950/55 backdrop-blur-[6px]" onClick={onCancel} />
      <div className="relative w-full max-w-sm rounded-[24px] border border-red-200 bg-white shadow-2xl dark:border-red-900 dark:bg-zinc-900">
        <div className="p-6 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-red-50 dark:bg-red-900/30">
            <i className="bx bx-trash text-2xl text-red-500" />
          </div>
          <h5 className="text-base font-bold text-slate-800 dark:text-slate-100">Delete Account?</h5>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            This will permanently remove <span className="font-semibold text-slate-700 dark:text-slate-200">{user.full_name}</span> from the system.
          </p>
          {error && <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-600">{error}</p>}
          <div className="mt-5 flex gap-2">
            <button onClick={onCancel} className={`${secondaryBtn} flex-1`}>Cancel</button>
            <button onClick={onConfirm} disabled={loading}
              className="flex-1 h-10 rounded-2xl bg-red-500 px-5 text-sm font-semibold text-white transition hover:bg-red-600 disabled:opacity-60">
              {loading ? <span className="flex items-center justify-center gap-2"><i className="bx bx-loader-alt animate-spin" />Deleting…</span> : 'Delete'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ═══════════════════════════════════════════════════════════════════════════ */
export default function Users() {
  const [users, setUsers]     = useState<UserRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)

  const [search, setSearch]               = useState('')
  const [companyFilter, setCompanyFilter] = useState<Company | 'all'>('all')
  const [statusFilter, setStatusFilter]   = useState<UserStatus | 'all'>('all')

  // Add
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [addForm, setAddForm]     = useState<CreateForm>(emptyForm())
  const [addError, setAddError]   = useState<string | null>(null)
  const [addSaving, setAddSaving] = useState(false)

  // Edit
  const [editUser, setEditUser]   = useState<EditForm | null>(null)
  const [editError, setEditError] = useState<string | null>(null)
  const [editSaving, setEditSaving] = useState(false)

  // Delete
  const [deleteTarget, setDeleteTarget] = useState<UserRecord | null>(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const [tempPass, setTempPass]       = useState<{ name: string; password: string } | null>(null)
  const [resettingId, setResettingId] = useState<number | null>(null)

  function invalidateCache() {
    ['all', 'skycable', 'globe', 'meralco', 'telcovantage'].forEach(c =>
      ['all', 'active', 'inactive', 'on_hold'].forEach(s =>
        cacheDel(`users_${c}_${s}`)
      )
    )
  }

  function load() {
    const cacheKey = `users_${companyFilter}_${statusFilter}`
    const hit = cacheGet<UserRecord[]>(cacheKey)
    if (hit) { setUsers(hit); setLoading(false) } else setLoading(true)
    setError(null)
    const p = new URLSearchParams({ per_page: '100' })
    if (companyFilter !== 'all') p.set('company', companyFilter)
    if (statusFilter !== 'all')  p.set('status', statusFilter)
    fetch(`${ADMIN_API}/users?${p}`, { headers: authHeaders() })
      .then(r => r.json())
      .then(d => { const list = Array.isArray(d) ? d : (d.data ?? []); setUsers(list); cacheSet(cacheKey, list) })
      .catch(err => setError(err?.message ?? 'Failed to load'))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [companyFilter, statusFilter])

  const filtered = users.filter(u => {
    const q = search.toLowerCase()
    return !q || u.full_name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)
      || u.role?.toLowerCase().includes(q)
      || (u.subcontractor_name ?? '').toLowerCase().includes(q)
      || (u.team_name ?? '').toLowerCase().includes(q)
  })

  const counts = {
    total:    users.length,
    active:   users.filter(u => u.status === 'active').length,
    inactive: users.filter(u => u.status !== 'active').length,
  }

  async function handleAdd(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault(); setAddSaving(true); setAddError(null)
    try {
      const payload: Record<string, unknown> = {
        company: addForm.company, role: addForm.role,
        first_name: addForm.first_name, last_name: addForm.last_name,
        email: addForm.email, status: addForm.status,
      }
      if (addForm.cellphone) payload.cellphone = addForm.cellphone
      if (addForm.address)   payload.address   = addForm.address

      const res  = await fetch(`${ADMIN_API}/users`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(payload) })
      const data = await res.json()
      if (!res.ok) {
        const msg = data.message ?? (Object.values(data.errors ?? {}) as string[][])?.[0]?.[0] ?? 'Failed'
        throw new Error(msg)
      }
      setIsAddOpen(false); setAddForm(emptyForm())
      setTempPass({ name: data.user.full_name, password: data.temp_password })
      invalidateCache(); load()
    } catch (err) { setAddError(err instanceof Error ? err.message : 'Something went wrong') }
    finally { setAddSaving(false) }
  }

  async function handleEdit(e: SyntheticEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!editUser) return
    setEditSaving(true); setEditError(null)
    try {
      const payload: Record<string, unknown> = {
        company: editUser.company, role: editUser.role,
        first_name: editUser.first_name, last_name: editUser.last_name,
        email: editUser.email, status: editUser.status,
      }
      if (editUser.cellphone) payload.cellphone = editUser.cellphone

      const res  = await fetch(`${ADMIN_API}/users/${editUser.id}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify(payload) })
      const data = await res.json()
      if (!res.ok) {
        const msg = data.message ?? (Object.values(data.errors ?? {}) as string[][])?.[0]?.[0] ?? 'Failed'
        throw new Error(msg)
      }
      setEditUser(null)
      invalidateCache(); load()
    } catch (err) { setEditError(err instanceof Error ? err.message : 'Something went wrong') }
    finally { setEditSaving(false) }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    setDeleteLoading(true); setDeleteError(null)
    try {
      const res = await fetch(`${ADMIN_API}/users/${deleteTarget.id}`, { method: 'DELETE', headers: authHeaders() })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.message ?? 'Delete failed')
      setDeleteTarget(null)
      invalidateCache(); load()
    } catch (err) { setDeleteError(err instanceof Error ? err.message : 'Something went wrong') }
    finally { setDeleteLoading(false) }
  }

  async function handleStatusToggle(u: UserRecord) {
    const next: UserStatus = u.status === 'active' ? 'inactive' : 'active'
    const res = await fetch(`${ADMIN_API}/users/${u.id}/status`, {
      method: 'PUT', headers: authHeaders(), body: JSON.stringify({ status: next }),
    })
    if (res.ok) setUsers(prev => prev.map(x => x.id === u.id ? { ...x, status: next } : x))
  }

  async function handleResetPassword(u: UserRecord) {
    setResettingId(u.id)
    const res  = await fetch(`${ADMIN_API}/users/${u.id}/reset-password`, { method: 'POST', headers: authHeaders() })
    const data = await res.json()
    setResettingId(null)
    if (res.ok) setTempPass({ name: u.full_name, password: data.temp_password })
  }

  function openEdit(u: UserRecord) {
    setEditUser({
      id: u.id, company: u.company, role: u.role,
      first_name: u.first_name, last_name: u.last_name,
      email: u.email, cellphone: u.cellphone ?? '',
      address: '', status: u.status,
    })
    setEditError(null)
  }

  return (
    <div className="flex flex-col gap-5 pb-10">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h4 className="text-[18px] font-bold text-slate-900 dark:text-slate-100">User Accounts</h4>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Internal staff across all companies</p>
        </div>
        <div className="flex items-center gap-2">
          {filtered.length > 0 && (
            <button onClick={() => exportCSV(filtered)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
              <i className="bx bx-download text-base" /> Export
            </button>
          )}
          <button onClick={() => { setAddForm(emptyForm()); setAddError(null); setIsAddOpen(true) }}
            className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-sky-500/30 hover:bg-sky-700 transition">
            <i className="bx bx-plus text-base" /> Create Account
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Accounts', value: counts.total,    accent: 'from-[#0072ff] to-[#00a6ff]' },
          { label: 'Active',         value: counts.active,   accent: 'from-emerald-500 to-teal-500' },
          { label: 'Inactive / Hold',value: counts.inactive, accent: 'from-slate-400 to-slate-500'  },
        ].map(c => (
          <div key={c.label} className="relative overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 dark:bg-zinc-800 dark:ring-zinc-700">
            <div className={`h-1 w-full bg-gradient-to-r ${c.accent}`} />
            <div className="p-4">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-gray-400">{c.label}</p>
              <p className="mt-2 text-[28px] font-extrabold leading-none text-gray-800 dark:text-gray-100">{c.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Table card */}
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-gray-100 dark:bg-zinc-900 dark:ring-zinc-700">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center gap-3 border-b border-gray-100 px-5 py-3 dark:border-zinc-700">
          <div className="relative flex-1 min-w-[200px]">
            <i className="bx bx-search absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email, role, subcon…"
              className="h-9 w-full rounded-full border border-[#d8e6f8] bg-white pl-9 pr-4 text-xs text-slate-600 outline-none focus:border-[#1683ff] focus:ring-2 focus:ring-[#1683ff]/10" />
          </div>
          <div className="relative">
            <select value={companyFilter} onChange={e => setCompanyFilter(e.target.value as typeof companyFilter)}
              className="h-9 appearance-none rounded-full border border-[#d8e6f8] bg-white pl-3 pr-8 text-xs text-slate-600 outline-none">
              <option value="all">All Companies</option>
              <option value="skycable">Skycable</option>
              <option value="globe">Globe</option>
              <option value="meralco">Meralco</option>
              <option value="telcovantage">TelcoVantage</option>
            </select>
            <i className="bx bx-chevron-down pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
          </div>
          <div className="relative">
            <select value={statusFilter} onChange={e => setStatusFilter(e.target.value as typeof statusFilter)}
              className="h-9 appearance-none rounded-full border border-[#d8e6f8] bg-white pl-3 pr-8 text-xs text-slate-600 outline-none">
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="on_hold">On Hold</option>
            </select>
            <i className="bx bx-chevron-down pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400" />
          </div>
          <button onClick={load} className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 text-slate-400 hover:bg-slate-50">
            <i className="bx bx-refresh text-base" />
          </button>
          <span className="text-xs text-slate-400">{filtered.length} users</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#e8f0fb] bg-[#f4f8ff] dark:border-[#1e3352] dark:bg-[#111d30]">
                {['#', 'User', 'Email', 'Company / Subcon', 'Role', 'Status', 'Last Login', 'Actions'].map(h => (
                  <th key={h} className="whitespace-nowrap px-4 py-2.5 text-left text-[11px] font-bold uppercase tracking-widest text-[#8aa8d4]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="py-16 text-center">
                  <i className="bx bx-loader-alt animate-spin text-2xl text-sky-500" />
                  <p className="mt-2 text-sm text-slate-400">Loading…</p>
                </td></tr>
              ) : error ? (
                <tr><td colSpan={8} className="py-12 text-center text-sm text-red-500">
                  <i className="bx bx-error-circle text-2xl" /><br />{error}
                </td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={8} className="py-16 text-center">
                  <i className="bx bx-user text-3xl text-slate-300" />
                  <p className="mt-2 text-sm text-slate-400">No users found</p>
                </td></tr>
              ) : filtered.map((u, idx) => {
                const sc = statusCfg[u.status] ?? statusCfg.inactive
                const cc = companyCfg[u.company] ?? { label: u.company, badge: 'bg-slate-100 text-slate-600', dot: 'bg-slate-400' }
                const avColor = AVATAR_COLORS[u.id % AVATAR_COLORS.length]
                return (
                  <tr key={u.id} className="border-b border-[#f0f5ff] last:border-0 hover:bg-[#f5f9ff] dark:border-[#19304d]/60 dark:hover:bg-[#0f1e33]/60 transition">
                    <td className="px-4 py-3 text-[11px] font-bold tabular-nums text-[#b0c8e8]">{idx + 1}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${avColor} text-[11px] font-black text-white`}>
                          {avatarInitials(u)}
                        </div>
                        <div>
                          <p className="text-[13px] font-bold text-slate-800 dark:text-slate-100 leading-tight">{u.first_name}</p>
                          <p className="text-[11px] text-slate-400 dark:text-slate-500 leading-tight">{u.last_name}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">{u.email}</td>
                    <td className="px-4 py-3">
                      {u.subcontractor_name ? (
                        <div>
                          <p className="text-[12px] font-semibold text-violet-600 dark:text-violet-400 leading-tight">{u.subcontractor_name}</p>
                          {u.team_name && <p className="text-[10px] text-slate-400 leading-tight">{u.team_name}</p>}
                        </div>
                      ) : (
                        <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${cc.badge}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${cc.dot}`} />{cc.label}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-zinc-700 dark:text-zinc-300">{u.role}</span>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${sc.badge}`}>
                        <span className={`h-1.5 w-1.5 rounded-full ${sc.dot}`} />{sc.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-400 dark:text-slate-500">
                      {u.last_login ? new Date(u.last_login).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        {/* Edit */}
                        <button onClick={() => openEdit(u)} title="Edit user"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-sky-50 hover:text-sky-600">
                          <i className="bx bx-edit-alt text-sm" />
                        </button>
                        {/* Toggle status */}
                        <button onClick={() => handleStatusToggle(u)} title={u.status === 'active' ? 'Deactivate' : 'Activate'}
                          className={`flex h-7 w-7 items-center justify-center rounded-lg transition hover:scale-110 ${u.status === 'active' ? 'text-emerald-500 hover:bg-emerald-50' : 'text-slate-400 hover:bg-slate-100'}`}>
                          <i className={`bx ${u.status === 'active' ? 'bx-toggle-right' : 'bx-toggle-left'} text-xl`} />
                        </button>
                        {/* Reset password */}
                        <button onClick={() => handleResetPassword(u)} disabled={resettingId === u.id} title="Reset password"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-amber-50 hover:text-amber-600">
                          {resettingId === u.id
                            ? <i className="bx bx-loader-alt animate-spin text-sm" />
                            : <i className="bx bx-key text-sm" />}
                        </button>
                        {/* Delete */}
                        <button onClick={() => setDeleteTarget(u)} title="Delete user"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-500">
                          <i className="bx bx-trash text-sm" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Temp password banner */}
      {tempPass && <TempPassBanner name={tempPass.name} password={tempPass.password} onClose={() => setTempPass(null)} />}

      {/* Add modal */}
      {isAddOpen && (
        <UserFormModal
          title="Create Account" subtitle="A temporary password will be generated" icon="bx-user-plus"
          form={addForm} onChange={patch => setAddForm(p => ({ ...p, ...patch }))}
          onSubmit={handleAdd} onClose={() => setIsAddOpen(false)}
          error={addError} saving={addSaving} isEdit={false}
        />
      )}

      {/* Edit modal */}
      {editUser && (
        <UserFormModal
          title="Edit Account" subtitle={`Editing ${editUser.first_name} ${editUser.last_name}`} icon="bx-edit"
          form={editUser} onChange={patch => setEditUser(p => p ? { ...p, ...patch } : p)}
          onSubmit={handleEdit} onClose={() => setEditUser(null)}
          error={editError} saving={editSaving} isEdit={true}
        />
      )}

      {/* Delete confirm */}
      {deleteTarget && (
        <DeleteConfirm
          user={deleteTarget} loading={deleteLoading} error={deleteError}
          onConfirm={handleDelete} onCancel={() => { setDeleteTarget(null); setDeleteError(null) }}
        />
      )}
    </div>
  )
}
