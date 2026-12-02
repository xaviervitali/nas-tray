import { useState, useEffect } from 'react'
import { useSynology, fmtBytes, fmtUptime } from './hooks/useSynology'

// ─── Barre de progression ─────────────────────────────────────────────────────
function Bar({ pct, color = 'bg-blue-500' }) {
  return (
    <div className="h-1 w-full rounded-full bg-white/5 overflow-hidden">
      <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
    </div>
  )
}

// ─── Ligne stat ───────────────────────────────────────────────────────────────
function StatRow({ label, value, pct, color, sub }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-400">{label}</span>
        <div className="flex items-center gap-2">
          {sub && <span className="text-[10px] text-slate-600 font-mono">{sub}</span>}
          <span className="text-xs font-mono font-medium text-slate-200">{value}</span>
        </div>
      </div>
      {pct != null && <Bar pct={pct} color={color} />}
    </div>
  )
}

// ─── Champ de formulaire ──────────────────────────────────────────────────────
function Field({ label, ...props }) {
  return (
    <div className="space-y-1">
      <label className="text-[10px] text-slate-500 uppercase tracking-wider">{label}</label>
      <input
        {...props}
        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-600 outline-none focus:border-blue-500/50 transition-colors font-mono"
      />
    </div>
  )
}

// ─── Settings ─────────────────────────────────────────────────────────────────
function Settings({ onBack }) {
  const [cfg,   setCfg]   = useState(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    window.synoAPI.getSettings().then(setCfg)
  }, [])

  const save = async (e) => {
    e.preventDefault()
    await window.synoAPI.saveSettings({
      ...cfg,
      nasPort: Number(cfg.nasPort),
    })
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  if (!cfg) return <div className="flex-1 flex items-center justify-center"><span className="text-xs text-slate-600">Chargement…</span></div>

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-white/5">
        <button onClick={onBack} className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 transition-colors">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5">
            <path d="M15 18l-6-6 6-6"/>
          </svg>
        </button>
        <span className="text-sm font-semibold">Paramètres</span>
      </div>

      <form onSubmit={save} className="flex-1 px-4 py-4 space-y-4 overflow-y-auto">

        <div className="space-y-1">
          <p className="text-[10px] text-slate-500 uppercase tracking-wider font-medium">NAS Synology</p>
          <div className="bg-white/3 rounded-xl p-3 space-y-3">
            <Field
              label="Adresse IP / Hostname"
              type="text"
              value={cfg.nasHost}
              onChange={e => setCfg(c => ({ ...c, nasHost: e.target.value }))}
              placeholder="192.168.1.112"
            />
            <div className="grid grid-cols-2 gap-2">
              <Field
                label="Port"
                type="number"
                value={cfg.nasPort}
                onChange={e => setCfg(c => ({ ...c, nasPort: e.target.value }))}
                placeholder="5001"
              />
              <div className="space-y-1">
                <label className="text-[10px] text-slate-500 uppercase tracking-wider">Protocole</label>
                <select
                  value={cfg.nasProtocol}
                  onChange={e => setCfg(c => ({ ...c, nasProtocol: e.target.value }))}
                  className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-xs text-slate-200 outline-none focus:border-blue-500/50 transition-colors font-mono"
                >
                  <option value="https">HTTPS</option>
                  <option value="http">HTTP</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-[10px] text-slate-500 uppercase tracking-wider font-medium">Réseau</p>
          <div className="bg-white/3 rounded-xl p-3">
            <Field
              label="Interface à monitorer"
              type="text"
              value={cfg.netIface}
              onChange={e => setCfg(c => ({ ...c, netIface: e.target.value }))}
              placeholder="eth1"
            />
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-[10px] text-slate-500 uppercase tracking-wider font-medium">Dashboard web</p>
          <div className="bg-white/3 rounded-xl p-3">
            <Field
              label="URL"
              type="text"
              value={cfg.dashboardUrl}
              onChange={e => setCfg(c => ({ ...c, dashboardUrl: e.target.value }))}
              placeholder="http://192.168.1.112:3000"
            />
          </div>
        </div>

        <button
          type="submit"
          className={`w-full rounded-lg py-2 text-sm font-medium transition-colors ${
            saved
              ? 'bg-emerald-600 text-white'
              : 'bg-blue-600 hover:bg-blue-500 text-white'
          }`}
        >
          {saved ? '✓ Enregistré' : 'Enregistrer'}
        </button>
      </form>
    </div>
  )
}

// ─── Login ────────────────────────────────────────────────────────────────────
function LoginForm({ onLogin }) {
  const [user,    setUser]    = useState('')
  const [pass,    setPass]    = useState('')
  const [err,     setErr]     = useState('')
  const [loading, setLoading] = useState(false)
  const [showSettings, setShowSettings] = useState(false)

  if (showSettings) return <Settings onBack={() => setShowSettings(false)} />

  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    setLoading(true)
    try {
      const res = await window.synoAPI.login(user, pass)
      if (res?.data?.sid) {
        await window.synoAPI.setSid(res.data.sid)
        onLogin(res.data.sid)
      } else {
        setErr('Identifiants incorrects')
      }
    } catch {
      setErr('Erreur de connexion au NAS')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-slate-600" />
          <span className="text-sm font-semibold tracking-wide">NAS Dashboard</span>
        </div>
        <button
          onClick={() => setShowSettings(true)}
          className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 text-slate-500 hover:text-slate-300 transition-colors"
          title="Paramètres"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
            <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
            <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
          </svg>
        </button>
      </div>

      <div className="flex-1 flex flex-col items-center justify-center gap-5 px-6">
        <form onSubmit={submit} className="w-full space-y-3">
          <input
            type="text"
            placeholder="Identifiant"
            value={user}
            onChange={e => setUser(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-blue-500/50 transition-colors"
            autoFocus
          />
          <input
            type="password"
            placeholder="Mot de passe"
            value={pass}
            onChange={e => setPass(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-blue-500/50 transition-colors"
          />
          {err && <p className="text-xs text-red-400 text-center">{err}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-500 disabled:opacity-50 rounded-lg py-2 text-sm font-medium text-white transition-colors"
          >
            {loading ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>
      </div>
    </div>
  )
}

// ─── Température ──────────────────────────────────────────────────────────────
function tempColor(t) {
  if (!t) return 'text-slate-500'
  if (t > 70) return 'text-red-400'
  if (t > 55) return 'text-amber-400'
  return 'text-emerald-400'
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
function Dashboard({ sid, onLogout }) {
  const [showSettings, setShowSettings] = useState(false)
  const [settings,     setSettings]     = useState(null)
  const { error, sysInfo, stats, history } = useSynology(sid, settings?.netIface)

  useEffect(() => {
    window.synoAPI.getSettings().then(setSettings)
  }, [])

  // Recharge les settings après fermeture du panneau
  const handleBackFromSettings = () => {
    window.synoAPI.getSettings().then(setSettings)
    setShowSettings(false)
  }

  if (showSettings) return <Settings onBack={handleBackFromSettings} />

  const handleLogout = async () => {
    await window.synoAPI.deleteSid()
    onLogout()
  }

  return (
    <div className="flex flex-col h-full">

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className="relative w-2 h-2 flex-shrink-0">
            <span className="absolute inset-0 rounded-full bg-emerald-500 animate-ping opacity-40" />
            <span className="absolute inset-0 rounded-full bg-emerald-500" />
          </div>
          <span className="text-sm font-semibold tracking-wide">
            {settings?.nasHost ?? 'NAS'}
          </span>
          {sysInfo?.uptime && (
            <span className="text-[10px] text-slate-500 font-mono">↑ {fmtUptime(sysInfo.uptime)}</span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {sysInfo?.cpuTemp && (
            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 ${tempColor(sysInfo.cpuTemp)}`}>
              {sysInfo.cpuTemp}°C
            </span>
          )}
          {sysInfo?.version && (
            <span className="text-[10px] text-slate-600 font-mono px-1.5 py-0.5 rounded bg-white/5">
              {sysInfo.version}
            </span>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="flex-1 px-4 py-4 space-y-4 overflow-y-auto">

        {error && error !== 'SESSION_EXPIRED' && (
          <p className="text-xs text-red-400 text-center">{error}</p>
        )}

        <StatRow
          label="Processeur"
          value={stats ? `${stats.cpu}%` : '—'}
          pct={stats?.cpu}
          color="bg-blue-500"
          sub={stats ? `user ${stats.cpuUser}% · sys ${stats.cpuSys}%` : undefined}
        />

        <StatRow
          label="Mémoire"
          value={stats ? `${stats.ram}%` : '—'}
          pct={stats?.ram}
          color="bg-violet-500"
          sub={stats ? `${stats.ramUsedMB} / ${stats.ramTotal} MB` : undefined}
        />

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">Réseau</span>
            {stats?.netIface && (
              <span className="text-[10px] text-slate-600 font-mono">{stats.netIface}</span>
            )}
          </div>
          <div className="flex gap-3">
            <div className="flex-1 bg-white/5 rounded-lg px-3 py-2 text-center">
              <div className="text-[10px] text-emerald-500 mb-0.5">↓ Download</div>
              <div className="text-xs font-mono text-slate-200">{stats ? fmtBytes(stats.rx) : '—'}</div>
            </div>
            <div className="flex-1 bg-white/5 rounded-lg px-3 py-2 text-center">
              <div className="text-[10px] text-amber-500 mb-0.5">↑ Upload</div>
              <div className="text-xs font-mono text-slate-200">{stats ? fmtBytes(stats.tx) : '—'}</div>
            </div>
          </div>
          {history.rx.length > 1 && (
            <div className="flex items-end gap-px h-6">
              {history.rx.map((v, i) => {
                const max = Math.max(...history.rx, 1)
                return (
                  <div key={i} className="flex-1 bg-emerald-500/40 rounded-sm"
                    style={{ height: `${Math.max(2, (v / max) * 100)}%` }} />
                )
              })}
            </div>
          )}
        </div>

        {sysInfo && (
          <>
            <div className="border-t border-white/5" />
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white/3 rounded-lg px-3 py-2">
                <div className="text-[10px] text-slate-500 mb-0.5">CPU Temp</div>
                <div className={`text-xs font-mono font-medium ${tempColor(sysInfo.cpuTemp)}`}>
                  {sysInfo.cpuTemp ? `${sysInfo.cpuTemp}°C` : '—'}
                </div>
              </div>
              <div className="bg-white/3 rounded-lg px-3 py-2">
                <div className="text-[10px] text-slate-500 mb-0.5">Sys Temp</div>
                <div className={`text-xs font-mono font-medium ${tempColor(sysInfo.systemTemp)}`}>
                  {sysInfo.systemTemp ? `${sysInfo.systemTemp}°C` : '—'}
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-2 px-4 py-3 border-t border-white/5">
        <button
          onClick={() => window.synoAPI.openDashboard()}
          className="flex-1 flex items-center justify-center gap-1.5 bg-white/5 hover:bg-white/10 rounded-lg py-2 text-xs text-slate-300 transition-colors"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-3.5 h-3.5">
            <path d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"/>
          </svg>
          Dashboard complet
        </button>
        <button
          onClick={() => setShowSettings(true)}
          className="w-8 h-8 flex items-center justify-center bg-white/5 hover:bg-white/10 text-slate-500 hover:text-slate-300 rounded-lg transition-colors"
          title="Paramètres"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
            <path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/>
            <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
          </svg>
        </button>
        <button
          onClick={handleLogout}
          className="w-8 h-8 flex items-center justify-center bg-white/5 hover:bg-red-500/15 hover:text-red-400 text-slate-500 rounded-lg transition-colors"
          title="Se déconnecter"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="w-4 h-4">
            <path d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
          </svg>
        </button>
      </div>

    </div>
  )
}

// ─── App root ─────────────────────────────────────────────────────────────────
export default function App() {
  const [sid,   setSid]   = useState(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    window.synoAPI.getSid().then(saved => {
      if (saved) setSid(saved)
      setReady(true)
    })
  }, [])

  if (!ready) return null

  return (
    <div className="h-screen bg-[#0d1117] text-slate-100 rounded-xl overflow-hidden select-none" style={{ WebkitAppRegion: 'no-drag' }}>
      {sid
        ? <Dashboard sid={sid} onLogout={() => setSid(null)} />
        : <LoginForm onLogin={setSid} />
      }
    </div>
  )
}
