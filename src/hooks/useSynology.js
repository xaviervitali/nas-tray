// hooks/useSynology.js — version Electron
// Les appels passent par window.synoAPI (IPC → main process → NAS)

import { useState, useEffect, useRef, useCallback } from 'react'

const CONFIG = {
  REFRESH_INTERVAL: 5000,
  SLOW_INTERVAL:    30000,
  NET_IFACE:        'eth1',
}

export function fmtBytes(b) {
  if (!b || b === 0) return '0 B/s'
  const k = 1024
  const u = ['B/s', 'KB/s', 'MB/s', 'GB/s']
  const i = Math.min(Math.floor(Math.log(b) / Math.log(k)), u.length - 1)
  return (b / Math.pow(k, i)).toFixed(1) + ' ' + u[i]
}

export function fmtUptime(seconds) {
  if (!seconds) return '—'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}j ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function pushPoint(arr, val, max = 20) {
  const next = [...arr, val]
  if (next.length > max) next.shift()
  return next
}

export function useSynology(sid, netIface = 'eth1') {
  const [error,   setError]   = useState(null)
  const [sysInfo, setSysInfo] = useState(null)
  const [stats,   setStats]   = useState(null)
  const [history, setHistory] = useState({ cpu: [], ram: [], rx: [], tx: [] })

  const sidRef = useRef(sid)
  useEffect(() => { sidRef.current = sid }, [sid])

  const apiFetch = useCallback(async (params) => {
    if (!sidRef.current) return null
    try {
      const data = await window.synoAPI.fetch(`${params}&_sid=${sidRef.current}`)
      if (data?.error?.code === 119) {
        setError('SESSION_EXPIRED')
        return null
      }
      return data
    } catch (e) {
      setError('Erreur réseau : ' + e.message)
      return null
    }
  }, [])

  const fetchStats = useCallback(async () => {
    const data = await apiFetch('api=SYNO.Core.System.Utilization&method=get&version=1')
    if (!data?.data) return
    const s        = data.data
    const cpu      = +(s.cpu.user_load + s.cpu.system_load + s.cpu.other_load).toFixed(1)
    const ram      = +s.memory.real_usage.toFixed(1)
    const ramUsedMB = Math.round(s.memory.real_usage * s.memory.total / 100)
    const ramFreeMB = s.memory.total - ramUsedMB
    const iface    = s.network?.find(n => n.device === netIface) || s.network?.find(n => n.device === CONFIG.NET_IFACE) || { rx: 0, tx: 0 }
    setStats({
      cpu, cpuUser: s.cpu.user_load, cpuSys: s.cpu.system_load,
      ram, ramUsedMB, ramFreeMB, ramTotal: s.memory.total,
      rx: iface.rx, tx: iface.tx,
      netIface: iface.device || CONFIG.NET_IFACE,
    })
    setHistory(prev => ({
      cpu: pushPoint(prev.cpu, cpu),
      ram: pushPoint(prev.ram, ram),
      rx:  pushPoint(prev.rx,  iface.rx),
      tx:  pushPoint(prev.tx,  iface.tx),
    }))
    setError(null)
  }, [apiFetch])

  const fetchSysInfo = useCallback(async () => {
    const data = await apiFetch('api=SYNO.Core.System&method=info&version=1')
    if (!data?.data) return
    setSysInfo({
      version:    data.data.version_string,
      uptime:     data.data.uptime,
      cpuTemp:    data.data.cpu_temp,
      systemTemp: data.data.sys_temp,
    })
  }, [apiFetch])

  useEffect(() => {
    if (!sid) return
    fetchStats()
    fetchSysInfo()
    const fast = setInterval(fetchStats,   CONFIG.REFRESH_INTERVAL)
    const slow = setInterval(fetchSysInfo, CONFIG.SLOW_INTERVAL)
    return () => { clearInterval(fast); clearInterval(slow) }
  }, [sid]) // eslint-disable-line react-hooks/exhaustive-deps

  return { error, sysInfo, stats, history }
}
