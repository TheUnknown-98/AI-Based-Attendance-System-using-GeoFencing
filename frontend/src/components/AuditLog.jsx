import { useEffect, useState } from 'react'
import { useTheme } from '../ThemeContext'

const EVENT_META = {
  FINGERPRINT_MISMATCH:    { color: '#ef4444', level: 'Critical' },
  GPS_ACCURACY_SUSPICIOUS: { color: '#ef4444', level: 'Critical' },
  IP_GPS_MISMATCH:         { color: '#ef4444', level: 'Critical' },
  PROXY_ATTEMPT:           { color: '#ef4444', level: 'Critical' },
  DUPLICATE_ATTEMPT:       { color: '#f59e0b', level: 'Warning'  },
  OUTSIDE_GEOFENCE:        { color: '#f59e0b', level: 'Warning'  },
  RATE_LIMIT_HIT:          { color: '#f59e0b', level: 'Warning'  },
  ELEVATION_MISMATCH:      { color: '#f59e0b', level: 'Warning'  },
  SESSION_EXPIRED:         { color: '#2563eb', level: 'Info'     },
  GPS_COARSE:              { color: '#2563eb', level: 'Info'     },
  DEVICE_RESET:            { color: '#10b981', level: 'Info'     },
}

function getMeta(eventType) {
  for (const [key, meta] of Object.entries(EVENT_META)) {
    if (eventType.startsWith(key)) return meta
  }
  return { color: '#6b8aad', level: 'Info' }
}

export default function AuditLog({ api }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  const [logs, setLogs] = useState([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState('')
  const [expandedId, setExpandedId] = useState(null)

  useEffect(() => { fetchLogs() }, [filter])

  async function fetchLogs() {
    setLoading(true)
    try {
      const params = { limit: 100 }
      if (filter) params.event_type = filter
      const res = await api.get('/teacher/audit-log', { params })
      setLogs(res.data)
    } finally {
      setLoading(false)
    }
  }

  function formatTime(iso) {
    const d = new Date(iso + 'Z')
    return {
      date: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
      time: d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    }
  }

  const critical = logs.filter(l => getMeta(l.event_type).level === 'Critical').length
  const warnings = logs.filter(l => getMeta(l.event_type).level === 'Warning').length
  const info     = logs.length - critical - warnings

  const inputStyle = {
    padding: '8px 12px',
    background: isDark ? '#0f1923' : '#f3f2f1',
    border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
    borderRadius: '4px',
    color: isDark ? '#e8edf5' : '#1a1a2e',
    fontSize: '13px',
    fontFamily: "'Segoe UI', system-ui, sans-serif",
    outline: 'none',
  }

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700', color: isDark ? '#e8edf5' : '#1a1a2e', marginBottom: '4px' }}>
          Security Audit Log
        </h1>
        <p style={{ fontSize: '13px', color: isDark ? '#4a6080' : '#a19f9d' }}>
          All security events — fraud attempts, device mismatches, GPS anomalies.
        </p>
      </div>

      {/* Summary cards */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        {[
          { label: 'Total Events', value: logs.length, color: '#2563eb' },
          { label: 'Critical',     value: critical,    color: '#ef4444' },
          { label: 'Warnings',     value: warnings,    color: '#f59e0b' },
          { label: 'Info',         value: info,        color: '#10b981' },
        ].map(c => (
          <div key={c.label} style={{
            flex: '1 1 120px',
            background: isDark ? '#16213e' : '#ffffff',
            border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
            borderTop: `3px solid ${c.color}`,
            borderRadius: '4px',
            padding: '16px 20px',
            transition: 'box-shadow 0.15s',
          }}
            onMouseEnter={e => e.currentTarget.style.boxShadow = isDark ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 8px rgba(0,0,0,0.08)'}
            onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
          >
            <div style={{ fontSize: '24px', fontWeight: '700', color: isDark ? '#e8edf5' : '#1a1a2e', marginBottom: '4px' }}>{c.value}</div>
            <div style={{ fontSize: '12px', color: isDark ? '#4a6080' : '#a19f9d' }}>{c.label}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' }}>
        <select
          value={filter}
          onChange={e => setFilter(e.target.value)}
          style={{ ...inputStyle, flex: 1, minWidth: '200px', cursor: 'pointer' }}
        >
          <option value="">All Events</option>
          <option value="FINGERPRINT_MISMATCH">Fingerprint Mismatch</option>
          <option value="GPS_ACCURACY_SUSPICIOUS">GPS Spoof</option>
          <option value="IP_GPS_MISMATCH">IP / GPS Mismatch</option>
          <option value="PROXY_ATTEMPT">Proxy Attempt</option>
          <option value="DUPLICATE_ATTEMPT">Duplicate Attempt</option>
          <option value="OUTSIDE_GEOFENCE">Outside Geofence</option>
          <option value="ELEVATION_MISMATCH">Elevation Mismatch</option>
          <option value="SESSION_EXPIRED">Session Expired</option>
          <option value="DEVICE_RESET">Device Reset</option>
          <option value="RATE_LIMIT_HIT">Rate Limit Hit</option>
        </select>
        <button
          onClick={fetchLogs}
          style={{
            padding: '8px 16px',
            background: 'transparent',
            border: isDark ? '1px solid #1e3a6e' : '1px solid #bfdbfe',
            borderRadius: '4px', color: '#2563eb',
            fontSize: '13px', fontWeight: '600', cursor: 'pointer',
            fontFamily: "'Segoe UI', system-ui, sans-serif",
            transition: 'background 0.15s',
          }}
          onMouseEnter={e => e.currentTarget.style.background = isDark ? '#0f1923' : '#eff6ff'}
          onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
        >
          Refresh
        </button>
      </div>

      {/* Log entries */}
      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '60px', color: isDark ? '#4a6080' : '#a19f9d', fontSize: '13px' }}>
          <div style={{ width: '16px', height: '16px', border: '2px solid currentColor', borderTopColor: '#2563eb', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          Loading audit log...
          <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
        </div>

      ) : logs.length === 0 ? (
        <div style={{
          background: isDark ? '#16213e' : '#ffffff',
          border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
          borderRadius: '4px', padding: '48px', textAlign: 'center',
        }}>
          <div style={{ width: '40px', height: '40px', borderRadius: '4px', margin: '0 auto 12px', background: isDark ? '#0d2818' : '#f0fdf4', border: isDark ? '1px solid #1a4a2e' : '1px solid #bbf7d0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          </div>
          <div style={{ fontWeight: '600', color: isDark ? '#e8edf5' : '#1a1a2e', fontSize: '14px', marginBottom: '4px' }}>
            No security events found
          </div>
          <div style={{ fontSize: '12px', color: isDark ? '#4a6080' : '#a19f9d' }}>
            The system is clean — no suspicious activity detected.
          </div>
        </div>

      ) : (
        <div style={{
          background: isDark ? '#16213e' : '#ffffff',
          border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
          borderRadius: '4px', overflow: 'hidden',
        }}>
          {logs.map((log, i) => {
            const meta = getMeta(log.event_type)
            const t = formatTime(log.created_at)
            const isExpanded = expandedId === log.id

            return (
              <div
                key={log.id}
                onClick={() => setExpandedId(isExpanded ? null : log.id)}
                style={{
                  borderBottom: i < logs.length - 1
                    ? (isDark ? '1px solid #1a2844' : '1px solid #f0efee')
                    : 'none',
                  borderLeft: `3px solid ${meta.color}`,
                  cursor: 'pointer',
                  transition: 'background 0.1s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = isDark ? '#1a2844' : '#faf9f8'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                {/* Main row */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '12px 16px', flexWrap: 'wrap' }}>
                  {/* Level badge */}
                  <span style={{
                    padding: '2px 8px', borderRadius: '10px', fontSize: '10px', fontWeight: '700',
                    background: isDark ? meta.color + '20' : meta.color + '15',
                    color: meta.color, flexShrink: 0, letterSpacing: '0.3px',
                    textTransform: 'uppercase',
                  }}>
                    {meta.level}
                  </span>

                  {/* Event type */}
                  <span style={{
                    fontSize: '12px', fontWeight: '600',
                    color: isDark ? '#c8d8e8' : '#1a1a2e',
                    fontFamily: 'monospace', flexShrink: 0,
                  }}>
                    {log.event_type}
                  </span>

                  {/* Detail */}
                  <span style={{ flex: 1, fontSize: '12px', color: isDark ? '#4a6080' : '#a19f9d', minWidth: '100px' }}>
                    {log.detail || '—'}
                  </span>

                  {/* Student ID */}
                  {log.student_id && (
                    <span style={{
                      fontSize: '11px', color: isDark ? '#4a6080' : '#a19f9d',
                      fontFamily: 'monospace', flexShrink: 0,
                      background: isDark ? '#0f1923' : '#f3f2f1',
                      border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
                      borderRadius: '3px', padding: '2px 6px',
                    }}>
                      #{log.student_id}
                    </span>
                  )}

                  {/* IP */}
                  {log.ip_address && (
                    <span style={{ fontSize: '11px', color: isDark ? '#2a3f5f' : '#c8c6c4', fontFamily: 'monospace', flexShrink: 0 }}>
                      {log.ip_address}
                    </span>
                  )}

                  {/* Time */}
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: '12px', fontWeight: '600', color: isDark ? '#6b8aad' : '#605e5c' }}>{t.time}</div>
                    <div style={{ fontSize: '11px', color: isDark ? '#2a3f5f' : '#c8c6c4' }}>{t.date}</div>
                  </div>

                  {/* Expand chevron */}
                  <svg
                    width="14" height="14" viewBox="0 0 24 24" fill="none"
                    stroke={isDark ? '#2a3f5f' : '#c8c6c4'} strokeWidth="2"
                    strokeLinecap="round" strokeLinejoin="round"
                    style={{ flexShrink: 0, transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
                  >
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </div>

                {/* Expanded detail */}
                {isExpanded && (
                  <div style={{
                    padding: '12px 16px 16px 19px',
                    borderTop: isDark ? '1px solid #1a2844' : '1px solid #f0efee',
                    background: isDark ? '#0f1923' : '#faf9f8',
                    display: 'flex', gap: '32px', flexWrap: 'wrap',
                  }}>
                    {[
                      { label: 'Event ID',   value: log.id },
                      { label: 'Student ID', value: log.student_id || '—' },
                      { label: 'Lecture ID', value: log.lecture_id || '—' },
                      { label: 'IP Address', value: log.ip_address || '—' },
                      { label: 'Detail',     value: log.detail || '—' },
                    ].map(f => (
                      <div key={f.label}>
                        <div style={{ fontSize: '10px', color: isDark ? '#2a3f5f' : '#c8c6c4', fontWeight: '700', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '3px' }}>
                          {f.label}
                        </div>
                        <div style={{ fontSize: '12px', color: isDark ? '#6b8aad' : '#605e5c', fontFamily: 'monospace' }}>
                          {f.value}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
