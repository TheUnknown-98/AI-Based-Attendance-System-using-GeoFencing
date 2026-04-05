import { useEffect, useState } from 'react'
import { useTheme } from '../ThemeContext'

function StatCard({ label, value, color, svgPath }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  return (
    <div style={{
      flex: '1 1 160px',
      background: isDark ? '#16213e' : '#ffffff',
      border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
      borderTop: `3px solid ${color}`,
      borderRadius: '4px',
      padding: '20px',
      transition: 'box-shadow 0.15s',
    }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = isDark ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.08)'}
      onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
        <span style={{ fontSize: '12px', fontWeight: '600', color: isDark ? '#4a6080' : '#a19f9d', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{label}</span>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={svgPath} />
        </svg>
      </div>
      <div style={{ fontSize: '28px', fontWeight: '700', color: isDark ? '#e8edf5' : '#1a1a2e', lineHeight: 1 }}>{value}</div>
    </div>
  )
}

function SessionRow({ session, onEnd }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  const [ending, setEnding] = useState(false)
  const [remaining, setRemaining] = useState(0)

  useEffect(() => {
    function calc() {
      const expires = new Date(session.expires_at + 'Z')
      setRemaining(Math.max(0, Math.floor((expires - new Date()) / 1000)))
    }
    calc()
    const t = setInterval(calc, 1000)
    return () => clearInterval(t)
  }, [session.expires_at])

  const mins = Math.floor(remaining / 60)
  const secs = remaining % 60
  const urgent = remaining < 300

  async function handleEnd() {
    if (!confirm(`End session for ${session.subject}?`)) return
    setEnding(true)
    await onEnd(session.id)
    setEnding(false)
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '16px',
      padding: '12px 16px',
      background: isDark ? '#0f1923' : '#f3f2f1',
      border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
      borderLeft: '3px solid #10B981',
      borderRadius: '4px',
      marginBottom: '8px',
    }}>
      <div style={{
        width: '8px', height: '8px', borderRadius: '50%',
        background: '#10B981', flexShrink: 0,
        boxShadow: '0 0 6px #10B981',
      }} />
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '14px', fontWeight: '600', color: isDark ? '#e8edf5' : '#1a1a2e' }}>
          {session.subject}
        </div>
        <div style={{ fontSize: '12px', color: isDark ? '#4a6080' : '#a19f9d', marginTop: '2px' }}>
          Started {new Date(session.created_at + 'Z').toLocaleTimeString('en-IN')} · {session.geofence_radius}m radius
        </div>
      </div>
      <div style={{
        fontSize: '16px', fontWeight: '700', fontVariantNumeric: 'tabular-nums',
        color: urgent ? '#ef4444' : '#10B981', flexShrink: 0,
      }}>
        {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
      </div>
      <button
        onClick={handleEnd}
        disabled={ending}
        style={{
          padding: '6px 14px',
          background: 'transparent',
          border: isDark ? '1px solid #3a1f1f' : '1px solid #f4c7c3',
          borderRadius: '4px',
          color: isDark ? '#e57373' : '#d32f2f',
          fontSize: '12px', fontWeight: '600',
          fontFamily: "'Segoe UI', system-ui, sans-serif",
          cursor: 'pointer', flexShrink: 0,
        }}
        onMouseEnter={e => e.currentTarget.style.background = isDark ? 'rgba(211,47,47,0.12)' : '#fde8e8'}
        onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
      >
        {ending ? '...' : 'End'}
      </button>
    </div>
  )
}

function UpcomingRow({ session }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: '16px',
      padding: '12px 16px',
      background: isDark ? '#0f1923' : '#f3f2f1',
      border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
      borderLeft: '3px solid #2563eb',
      borderRadius: '4px',
      marginBottom: '8px',
    }}>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '14px', fontWeight: '600', color: isDark ? '#e8edf5' : '#1a1a2e' }}>
          {session.subject}
        </div>
        <div style={{ fontSize: '12px', color: isDark ? '#4a6080' : '#a19f9d', marginTop: '2px' }}>
          {new Date(session.scheduled_for + 'Z').toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {session.geofence_radius}m radius
        </div>
      </div>
      <span style={{
        fontSize: '11px', fontWeight: '600', padding: '3px 10px',
        background: isDark ? '#0f3460' : '#e8f0fe',
        color: '#2563eb', borderRadius: '12px',
      }}>Scheduled</span>
    </div>
  )
}

function Section({ title, children, action }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  return (
    <div style={{
      background: isDark ? '#16213e' : '#ffffff',
      border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
      borderRadius: '4px',
      marginBottom: '20px',
    }}>
      <div style={{
        padding: '14px 20px',
        borderBottom: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: '13px', fontWeight: '600', color: isDark ? '#c8d8e8' : '#1a1a2e' }}>{title}</span>
        {action}
      </div>
      <div style={{ padding: '16px 20px' }}>{children}</div>
    </div>
  )
}

function QuickAction({ label, desc, color, onClick, svgPath }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  return (
    <button onClick={onClick} style={{
      flex: '1 1 180px',
      padding: '16px',
      background: isDark ? '#0f1923' : '#f3f2f1',
      border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
      borderTop: `3px solid ${color}`,
      borderRadius: '4px',
      cursor: 'pointer', textAlign: 'left',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      transition: 'box-shadow 0.15s',
    }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = isDark ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 12px rgba(0,0,0,0.08)'}
      onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
        stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        style={{ marginBottom: '10px' }}>
        <path d={svgPath} />
      </svg>
      <div style={{ fontSize: '13px', fontWeight: '600', color: isDark ? '#e8edf5' : '#1a1a2e', marginBottom: '4px' }}>{label}</div>
      <div style={{ fontSize: '12px', color: isDark ? '#4a6080' : '#a19f9d' }}>{desc}</div>
    </button>
  )
}

function AlertBanner({ color, svgPath, title, subtitle, onClick }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  return (
    <div onClick={onClick} style={{
      display: 'flex', alignItems: 'center', gap: '14px',
      padding: '14px 18px',
      background: isDark ? '#16213e' : '#ffffff',
      border: isDark ? `1px solid ${color}44` : `1px solid ${color}66`,
      borderLeft: `4px solid ${color}`,
      borderRadius: '4px',
      cursor: 'pointer', marginBottom: '10px',
      transition: 'box-shadow 0.15s',
    }}
      onMouseEnter={e => e.currentTarget.style.boxShadow = isDark ? '0 2px 12px rgba(0,0,0,0.3)' : '0 2px 8px rgba(0,0,0,0.08)'}
      onMouseLeave={e => e.currentTarget.style.boxShadow = 'none'}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
        stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
        <path d={svgPath} />
      </svg>
      <div style={{ flex: 1 }}>
        <div style={{ fontSize: '13px', fontWeight: '600', color: isDark ? '#e8edf5' : '#1a1a2e' }}>{title}</div>
        <div style={{ fontSize: '12px', color: isDark ? '#4a6080' : '#a19f9d', marginTop: '2px' }}>{subtitle}</div>
      </div>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
        stroke={isDark ? '#4a6080' : '#a19f9d'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18l6-6-6-6" />
      </svg>
    </div>
  )
}

export default function Overview({ api, setActive }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  const [stats, setStats] = useState(null)
  const [sessions, setSessions] = useState([])
  const [upcoming, setUpcoming] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchAll()
    const interval = setInterval(fetchAll, 30000)
    return () => clearInterval(interval)
  }, [])

  async function fetchAll() {
    try {
      const [statsRes, sessionsRes] = await Promise.all([
        api.get('/teacher/dashboard'),
        api.get('/teacher/lectures/active'),
      ])
      setStats(statsRes.data)
      setSessions(sessionsRes.data.active || [])
      setUpcoming(sessionsRes.data.upcoming || [])
    } finally {
      setLoading(false)
    }
  }

  async function endSession(lectureId) {
    try {
      await api.post(`/teacher/lectures/${lectureId}/end`)
      fetchAll()
    } catch {
      alert('Failed to end session.')
    }
  }

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh', gap: '10px', color: isDark ? '#4a6080' : '#a19f9d', fontSize: '14px' }}>
      <div style={{ width: '16px', height: '16px', border: '2px solid currentColor', borderTopColor: '#2563eb', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
      Loading...
      <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
    </div>
  )

  return (
    <div>
      {/* Page header */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700', color: isDark ? '#e8edf5' : '#1a1a2e', marginBottom: '4px' }}>
          Overview
        </h1>
        <p style={{ fontSize: '13px', color: isDark ? '#4a6080' : '#a19f9d' }}>
          Live attendance intelligence for Kalsekar Polytechnic
        </p>
      </div>

      {/* Stat cards */}
      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginBottom: '20px' }}>
        <StatCard label="Total Students"   value={stats.total_students}  color="#2563eb" svgPath="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
        <StatCard label="Active Sessions"  value={stats.active_lectures} color="#10b981" svgPath="M3 4h18M3 8h18M3 12h18M3 16h10" />
        <StatCard label="Total Subjects"   value={stats.total_subjects}  color="#8b5cf6" svgPath="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        <StatCard label="At Risk Students" value={stats.ai_risk_count}   color="#ef4444" svgPath="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01" />
        <StatCard label="Flagged Today"    value={stats.flagged_today}   color="#f59e0b" svgPath="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7" />
      </div>

      {/* Alerts */}
      {stats.ai_risk_count > 0 && (
        <AlertBanner
          color="#ef4444"
          svgPath="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0zM12 9v4M12 17h.01"
          title={`${stats.ai_risk_count} student${stats.ai_risk_count > 1 ? 's' : ''} below 75% attendance threshold`}
          subtitle="Review attendance records and consider intervention"
          onClick={() => setActive('students')}
        />
      )}
      {stats.flagged_today > 0 && (
        <AlertBanner
          color="#f59e0b"
          svgPath="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7"
          title={`${stats.flagged_today} security event${stats.flagged_today > 1 ? 's' : ''} detected today`}
          subtitle="Suspicious attendance activity — review the audit log"
          onClick={() => setActive('audit')}
        />
      )}

      {/* Active sessions */}
      <Section
        title="Active Sessions"
        action={
          <button onClick={fetchAll} style={{
            padding: '4px 12px', fontSize: '12px', fontWeight: '600',
            background: 'transparent', cursor: 'pointer',
            border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
            borderRadius: '4px', color: isDark ? '#4a6080' : '#a19f9d',
            fontFamily: "'Segoe UI', system-ui, sans-serif",
          }}
            onMouseEnter={e => e.currentTarget.style.color = isDark ? '#e8edf5' : '#1a1a2e'}
            onMouseLeave={e => e.currentTarget.style.color = isDark ? '#4a6080' : '#a19f9d'}
          >Refresh</button>
        }
      >
        {sessions.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 0', fontSize: '13px', color: isDark ? '#2a3f5f' : '#c8c6c4' }}>
            No active sessions
          </div>
        ) : sessions.map(s => <SessionRow key={s.id} session={s} onEnd={endSession} />)}
      </Section>

      {/* Upcoming sessions */}
      {upcoming.length > 0 && (
        <Section title="Upcoming Sessions">
          {upcoming.map(s => <UpcomingRow key={s.id} session={s} />)}
        </Section>
      )}

      {/* Quick actions */}
      <Section title="Quick Actions">
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
          <QuickAction
            label="Create Lecture" desc="Generate session link and QR code"
            color="#2563eb" onClick={() => setActive('lecture')}
            svgPath="M12 5v14M5 12h14"
          />
          <QuickAction
            label="View Students" desc="Attendance records and risk status"
            color="#10b981" onClick={() => setActive('students')}
            svgPath="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 7a4 4 0 1 0 0-8 4 4 0 0 0 0 8z"
          />
          <QuickAction
            label="Audit Log" desc="Security events and fraud attempts"
            color="#ef4444" onClick={() => setActive('audit')}
            svgPath="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2"
          />
        </div>
      </Section>
    </div>
  )
}
