import { useState, useEffect } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../ThemeContext'

function api_get(url, params = {}) {
  const token = localStorage.getItem('token')
  return axios.get(url, {
    headers: { Authorization: `Bearer ${token}` },
    params,
  })
}

export default function HodDashboard() {
  const { theme, toggle } = useTheme()
  const navigate = useNavigate()
  const [tab, setTab] = useState('overview')
  const [overview, setOverview] = useState([])
  const [students, setStudents] = useState([])
  const [sessions, setSessions] = useState([])
  const [selectedTeacher, setSelectedTeacher] = useState(null)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')

  useEffect(() => { fetchAll() }, [])
  useEffect(() => {
    if (tab === 'students') fetchStudents()
    if (tab === 'sessions') fetchSessions()
  }, [tab, selectedTeacher])

  async function fetchAll() {
    setLoading(true)
    try {
      const res = await api_get('/api/hod/overview')
      setOverview(res.data)
    } finally {
      setLoading(false)
    }
  }

  async function fetchStudents() {
    setLoading(true)
    try {
      const params = selectedTeacher ? { teacher_id: selectedTeacher } : {}
      const res = await api_get('/api/hod/students', params)
      setStudents(res.data)
    } finally {
      setLoading(false)
    }
  }

  async function fetchSessions() {
    setLoading(true)
    try {
      const res = await api_get('/api/hod/sessions')
      setSessions(res.data)
    } finally {
      setLoading(false)
    }
  }

  function signOut() {
    localStorage.removeItem('token')
    localStorage.removeItem('is_hod')
    localStorage.removeItem('teacher_name')
    navigate('/login')
  }

  function pctColor(p) {
    if (p >= 75) return '#10B981'
    if (p >= 60) return '#F59E0B'
    return '#EF4444'
  }

  const glass = {
    background: theme.card,
    backdropFilter: 'blur(20px)',
    border: `1px solid ${theme.border}`,
    borderRadius: '16px',
    transition: 'background 0.4s ease',
  }

  const navItems = [
    { id: 'overview', label: 'Overview' },
    { id: 'students', label: 'All Students' },
    { id: 'sessions', label: 'All Sessions' },
  ]

  const filteredStudents = students.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.enrollment_no.toLowerCase().includes(search.toLowerCase()) ||
    s.teacher_name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div style={{
      minHeight: '100vh', display: 'flex',
      background: theme.bg, fontFamily: 'Segoe UI, sans-serif',
      transition: 'background 0.4s ease',
    }}>

      {/* Sidebar */}
      <div style={{
        width: '240px', flexShrink: 0, position: 'fixed',
        top: 0, left: 0, height: '100vh',
        background: theme.sidebar,
        borderRight: `1px solid ${theme.border}`,
        backdropFilter: 'blur(20px)',
        display: 'flex', flexDirection: 'column',
        transition: 'background 0.4s ease',
        zIndex: 100,
      }}>
        {/* Logo */}
        <div style={{
          padding: '24px 20px', borderBottom: `1px solid ${theme.border}`,
          display: 'flex', alignItems: 'center', gap: '12px',
        }}>
          <div style={{
            width: '42px', height: '42px', borderRadius: '12px',
            overflow: 'hidden', boxShadow: '0 0 20px rgba(37,99,235,0.4)', flexShrink: 0,
          }}>
            <img src="/kalsekar_logo.png" alt="Kalsekar"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <div>
            <div style={{ fontWeight: '800', fontSize: '14px', color: theme.text, letterSpacing: '-0.3px' }}>
              Kalsekar
            </div>
            <div style={{ fontSize: '11px', color: '#8B5CF6', fontWeight: '600' }}>HOD Portal</div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '16px 12px' }}>
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              style={{
                width: '100%', padding: '11px 14px', marginBottom: '4px',
                background: tab === item.id ? theme.navActive : 'transparent',
                border: tab === item.id ? `1px solid ${theme.navActiveBorder}` : '1px solid transparent',
                borderRadius: '10px', color: tab === item.id ? '#fff' : theme.textMuted,
                fontSize: '14px', fontWeight: tab === item.id ? '600' : '400',
                cursor: 'pointer', textAlign: 'left', transition: 'all 0.2s ease',
                display: 'flex', alignItems: 'center', gap: '10px',
              }}
              onMouseEnter={e => { if (tab !== item.id) e.currentTarget.style.background = theme.cardHover }}
              onMouseLeave={e => { if (tab !== item.id) e.currentTarget.style.background = 'transparent' }}
            >
              {tab === item.id && (
                <div style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#60A5FA', boxShadow: '0 0 6px #60A5FA' }} />
              )}
              {item.label}
            </button>
          ))}
        </nav>

        {/* Bottom */}
        <div style={{ padding: '16px 12px', borderTop: `1px solid ${theme.border}` }}>
          <div style={{
            padding: '10px 14px', borderRadius: '10px',
            background: theme.userBg, border: `1px solid ${theme.border}`,
            marginBottom: '10px',
          }}>
            <div style={{ fontSize: '12px', color: theme.textMuted, marginBottom: '2px' }}>Signed in as</div>
            <div style={{ fontSize: '13px', fontWeight: '600', color: theme.text }}>
              {localStorage.getItem('teacher_name') || 'HOD'}
            </div>
            <div style={{ fontSize: '11px', color: '#8B5CF6', fontWeight: '600', marginTop: '2px' }}>Head of Department</div>
          </div>

          {/* Theme toggle */}
<div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 14px', marginBottom: '16px' }}>
<span style={{ fontSize: '13px', color: theme.textMuted }}>
  {theme.dark ? 'Dark Mode' : 'Light Mode'}
</span>
<div onClick={toggle} style={{
  width: '44px', height: '24px',
  background: 'linear-gradient(135deg, #2563EB, #7C3AED)',
  borderRadius: '12px', position: 'relative', cursor: 'pointer',
  transition: 'all 0.3s ease',
}}>
  <div style={{
    position: 'absolute', top: '3px',
    left: theme.dark ? '23px' : '3px',
    width: '18px', height: '18px',
    background: '#fff', borderRadius: '50%',
    boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
    transition: 'left 0.3s ease',
  }} />
</div>
</div>

          <button onClick={signOut} style={{
            width: '100%', padding: '10px 14px',
            background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: '10px', color: '#FCA5A5',
            fontSize: '13px', fontWeight: '600', cursor: 'pointer',
            transition: 'all 0.2s ease',
          }}
            onMouseEnter={e => e.currentTarget.style.background = 'rgba(239,68,68,0.2)'}
            onMouseLeave={e => e.currentTarget.style.background = 'rgba(239,68,68,0.1)'}
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Main content */}
      <div style={{ marginLeft: '240px', flex: 1, padding: '40px', minHeight: '100vh' }}>

        {/* Overview tab */}
        {tab === 'overview' && (
          <div>
            <div style={{ marginBottom: '32px' }}>
              <h1 style={{ fontSize: '26px', fontWeight: '800', color: theme.text, marginBottom: '6px', letterSpacing: '-0.5px' }}>
                HOD Overview
              </h1>
              <p style={{ color: theme.textMuted, fontSize: '14px' }}>
                Live snapshot of all teachers, students and sessions.
              </p>
            </div>

            {/* Summary pills */}
            <div style={{ display: 'flex', gap: '14px', marginBottom: '28px', flexWrap: 'wrap' }}>
              {[
                { label: 'Teachers', value: overview.length, color: '#3B82F6' },
                { label: 'Total Students', value: overview.reduce((a, t) => a + t.student_count, 0), color: '#8B5CF6' },
                { label: 'Total Sessions', value: overview.reduce((a, t) => a + t.total_sessions, 0), color: '#10B981' },
                { label: 'Active Now', value: overview.reduce((a, t) => a + t.active_sessions, 0), color: '#F59E0B' },
              ].map(c => (
                <div key={c.label} style={{
                  ...glass, padding: '18px 24px', flex: 1, minWidth: '120px',
                  borderTop: `3px solid ${c.color}`,
                }}>
                  <div style={{ fontSize: '26px', fontWeight: '800', color: theme.text, marginBottom: '4px' }}>{c.value}</div>
                  <div style={{ fontSize: '12px', color: theme.textMuted, fontWeight: '500' }}>{c.label}</div>
                </div>
              ))}
            </div>

            {/* Teacher cards */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {overview.map(t => (
                <div key={t.id} style={{
                  ...glass, padding: '20px 24px',
                  display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap',
                }}>
                  <div style={{
                    width: '44px', height: '44px', borderRadius: '12px', flexShrink: 0,
                    background: 'linear-gradient(135deg, #2563EB, #7C3AED)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: '16px', fontWeight: '800', color: '#fff',
                  }}>
                    {t.name.charAt(0)}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '700', color: theme.text, fontSize: '15px', marginBottom: '2px' }}>{t.name}</div>
                    <div style={{ fontSize: '12px', color: theme.textMuted }}>{t.username}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                    {[
                      { label: `${t.student_count} students`, color: '#3B82F6' },
                      { label: `${t.total_sessions} sessions`, color: '#8B5CF6' },
                      { label: t.active_sessions > 0 ? `${t.active_sessions} live` : 'No active sessions', color: t.active_sessions > 0 ? '#10B981' : '#64748B' },
                    ].map(p => (
                      <span key={p.label} style={{
                        padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600',
                        background: p.color + '15', border: `1px solid ${p.color}30`, color: p.color,
                      }}>{p.label}</span>
                    ))}
                  </div>
                  <button
                    onClick={() => { setSelectedTeacher(t.id); setTab('students') }}
                    style={{
                      padding: '8px 16px',
                      background: 'rgba(59,130,246,0.15)', border: '1px solid rgba(59,130,246,0.3)',
                      borderRadius: '8px', color: '#93C5FD',
                      fontSize: '12px', fontWeight: '600', cursor: 'pointer',
                      transition: 'all 0.2s ease',
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.25)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'rgba(59,130,246,0.15)'}
                  >
                    View Students
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Students tab */}
        {tab === 'students' && (
          <div>
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '32px', flexWrap: 'wrap', gap: '16px' }}>
              <div>
                <h1 style={{ fontSize: '26px', fontWeight: '800', color: theme.text, marginBottom: '6px', letterSpacing: '-0.5px' }}>All Students</h1>
                <p style={{ color: theme.textMuted, fontSize: '14px' }}>Attendance records across all teachers.</p>
              </div>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <select
                  value={selectedTeacher || ''}
                  onChange={e => setSelectedTeacher(e.target.value ? Number(e.target.value) : null)}
                  style={{
                    padding: '10px 16px', background: theme.input, border: `1px solid ${theme.inputBorder}`,
                    borderRadius: '10px', color: theme.text, fontSize: '14px', cursor: 'pointer', outline: 'none',
                  }}
                >
                  <option value="" style={{ background: theme.optionBg }}>All Teachers</option>
                  {overview.map(t => (
                    <option key={t.id} value={t.id} style={{ background: theme.optionBg }}>{t.name}</option>
                  ))}
                </select>
                <input
                  placeholder="Search students..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                  style={{
                    padding: '10px 16px', background: theme.input, border: `1px solid ${theme.inputBorder}`,
                    borderRadius: '10px', color: theme.text, fontSize: '14px', outline: 'none', minWidth: '200px',
                  }}
                />
              </div>
            </div>

            <div style={{ ...glass, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ borderBottom: `1px solid ${theme.border}` }}>
                    {['Enrollment No', 'Name', 'Teacher', 'Attended', 'Percentage', 'Status'].map(h => (
                      <th key={h} style={{
                        padding: '14px 18px', textAlign: 'left',
                        fontSize: '11px', fontWeight: '600', color: theme.textMuted,
                        textTransform: 'uppercase', letterSpacing: '0.8px',
                        background: theme.stripBg,
                      }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredStudents.map((s, i) => (
                    <tr key={s.student_id} style={{
                      borderBottom: `1px solid ${theme.border}`,
                      background: i % 2 === 0 ? 'transparent' : theme.rowAlt,
                      transition: 'background 0.15s ease',
                    }}
                      onMouseEnter={e => e.currentTarget.style.background = theme.rowHover}
                      onMouseLeave={e => e.currentTarget.style.background = i % 2 === 0 ? 'transparent' : theme.rowAlt}
                    >
                      <td style={{ padding: '14px 18px', fontSize: '13px', fontWeight: '600', color: theme.textSub, fontFamily: 'monospace' }}>{s.enrollment_no}</td>
                      <td style={{ padding: '14px 18px', fontSize: '14px', fontWeight: '500', color: theme.text }}>{s.name}</td>
                      <td style={{ padding: '14px 18px', fontSize: '13px', color: theme.textMuted }}>{s.teacher_name}</td>
                      <td style={{ padding: '14px 18px', fontSize: '13px', color: theme.textMuted }}>{s.attended} / {s.total_classes}</td>
                      <td style={{ padding: '14px 18px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ flex: 1, background: theme.border, borderRadius: '4px', height: '5px', minWidth: '60px' }}>
                            <div style={{
                              width: `${Math.min(s.percentage, 100)}%`, height: '100%',
                              background: pctColor(s.percentage), borderRadius: '4px',
                              boxShadow: `0 0 6px ${pctColor(s.percentage)}88`,
                            }} />
                          </div>
                          <span style={{ fontSize: '13px', fontWeight: '700', color: pctColor(s.percentage), minWidth: '40px' }}>
                            {s.percentage}%
                          </span>
                        </div>
                      </td>
                      <td style={{ padding: '14px 18px' }}>
                        <span style={{
                          padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600',
                          background: s.risk_status === 'Safe' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
                          border: `1px solid ${s.risk_status === 'Safe' ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                          color: s.risk_status === 'Safe' ? '#34D399' : '#FCA5A5',
                        }}>{s.risk_status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredStudents.length === 0 && (
                <div style={{ padding: '48px', textAlign: 'center', color: theme.textFaint, fontSize: '14px' }}>
                  No students found.
                </div>
              )}
            </div>
          </div>
        )}

        {/* Sessions tab */}
        {tab === 'sessions' && (
          <div>
            <div style={{ marginBottom: '32px' }}>
              <h1 style={{ fontSize: '26px', fontWeight: '800', color: theme.text, marginBottom: '6px', letterSpacing: '-0.5px' }}>All Sessions</h1>
              <p style={{ color: theme.textMuted, fontSize: '14px' }}>Every lecture session across all teachers.</p>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {sessions.map(s => (
                <div key={s.id} style={{
                  ...glass, padding: '16px 20px',
                  display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap',
                  borderLeft: `3px solid ${s.is_active ? '#10B981' : '#334155'}`,
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: '700', color: theme.text, fontSize: '15px', marginBottom: '2px' }}>{s.subject}</div>
                    <div style={{ fontSize: '12px', color: theme.textMuted }}>
                      {s.teacher_name} · {new Date(s.created_at + 'Z').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} · {new Date(s.created_at + 'Z').toLocaleTimeString('en-IN')} · {s.geofence_radius}m
                    </div>
                  </div>
                  <span style={{
                    padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600',
                    background: s.attendance_count > 0 ? 'rgba(59,130,246,0.15)' : 'rgba(100,116,139,0.15)',
                    border: `1px solid ${s.attendance_count > 0 ? 'rgba(59,130,246,0.3)' : 'rgba(100,116,139,0.2)'}`,
                    color: s.attendance_count > 0 ? '#93C5FD' : '#64748B',
                  }}>{s.attendance_count} attended</span>
                  <span style={{
                    padding: '4px 12px', borderRadius: '20px', fontSize: '12px', fontWeight: '600',
                    background: s.is_active ? 'rgba(16,185,129,0.15)' : 'rgba(100,116,139,0.15)',
                    border: `1px solid ${s.is_active ? 'rgba(16,185,129,0.3)' : 'rgba(100,116,139,0.2)'}`,
                    color: s.is_active ? '#34D399' : '#64748B',
                  }}>{s.is_active ? 'Live' : 'Ended'}</span>
                </div>
              ))}
              {sessions.length === 0 && (
                <div style={{ ...glass, padding: '48px', textAlign: 'center', color: theme.textFaint, fontSize: '14px' }}>
                  No sessions found.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}