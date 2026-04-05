import { useState, useEffect } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { useTheme } from '../ThemeContext'

const DEFAULT_SUBJECTS = ['AAM', 'BDA', 'MAN', 'NMA', 'MAD', 'CPE']

function Field({ label, children }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  return (
    <div style={{ marginBottom: '20px' }}>
      <label style={{
        display: 'block', fontSize: '12px', fontWeight: '600',
        color: isDark ? '#4a6080' : '#605e5c',
        textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '8px',
      }}>{label}</label>
      {children}
    </div>
  )
}

function Section({ children, style }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  return (
    <div style={{
      background: isDark ? '#16213e' : '#ffffff',
      border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
      borderRadius: '4px',
      padding: '24px',
      ...style,
    }}>
      {children}
    </div>
  )
}

export default function CreateLecture({ api }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  const [subject, setSubject] = useState('')
  const [duration, setDuration] = useState(30)
  const [radius, setRadius] = useState(15)
  const [lecture, setLecture] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const [subjectError, setSubjectError] = useState(false)
  const [recentSessions, setRecentSessions] = useState([])
  const [tunnelUrl, setTunnelUrl] = useState('http://localhost:8000')
  const [isScheduled, setIsScheduled] = useState(false)
  const [scheduledDate, setScheduledDate] = useState('')
  const [scheduledTime, setScheduledTime] = useState('')
  const [subjects, setSubjects] = useState(() => {
    const saved = localStorage.getItem('kalsekar-subjects')
    return saved ? JSON.parse(saved) : DEFAULT_SUBJECTS
  })
  const [newSubject, setNewSubject] = useState('')
  const [showSubjectManager, setShowSubjectManager] = useState(false)

  useEffect(() => {
    fetchRecentSessions()
    detectTunnel()
  }, [])

  async function detectTunnel() {
    try {
      const currentHost = window.location.hostname
      if (currentHost.includes('ngrok') || currentHost.includes('cloudflare')) {
        setTunnelUrl(`${window.location.protocol}//${currentHost}`)
        return
      }
      const res = await fetch('http://localhost:4040/api/tunnels')
      const data = await res.json()
      const https = data.tunnels?.find(t => t.proto === 'https')
      if (https) setTunnelUrl(https.public_url)
    } catch { }
  }

  async function fetchRecentSessions() {
    try {
      const res = await api.get('/teacher/lectures/recent')
      setRecentSessions(res.data)
    } catch { }
  }

  async function createLecture() {
    if (!subject) {
      setSubjectError(true)
      setTimeout(() => setSubjectError(false), 2000)
      return
    }
    if (isScheduled && (!scheduledDate || !scheduledTime)) {
      setError('Please select both a date and time for the scheduled session.')
      return
    }
    if (isScheduled) {
      const scheduled = new Date(`${scheduledDate}T${scheduledTime}`)
      if (scheduled <= new Date()) {
        setError('Scheduled time must be in the future.')
        return
      }
    }
    setLoading(true)
    setError('')
    try {
      const body = {
        subject,
        duration_minutes: duration,
        geofence_radius: radius,
        scheduled_for: isScheduled
          ? new Date(`${scheduledDate}T${scheduledTime}`).toISOString()
          : null
      }
      const res = await api.post('/teacher/lecture', body)
      setLecture({
        ...res.data,
        is_scheduled: isScheduled,
        scheduled_for: isScheduled ? `${scheduledDate}T${scheduledTime}` : null
      })
      fetchRecentSessions()
    } catch {
      setError('Failed to create lecture. Make sure the server is running.')
    } finally {
      setLoading(false)
    }
  }

  function addSubject() {
    if (!newSubject.trim()) return
    const updated = [...subjects, newSubject.trim()]
    setSubjects(updated)
    localStorage.setItem('kalsekar-subjects', JSON.stringify(updated))
    setNewSubject('')
  }

  function removeSubject(s) {
    const updated = subjects.filter(x => x !== s)
    setSubjects(updated)
    localStorage.setItem('kalsekar-subjects', JSON.stringify(updated))
    if (subject === s) setSubject('')
  }

  function copyLink() {
    navigator.clipboard.writeText(portalUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  function reset() {
    setLecture(null)
    setSubject('')
    setDuration(30)
    setRadius(15)
    setIsScheduled(false)
    setScheduledDate('')
    setScheduledTime('')
    setError('')
  }

  const portalUrl = lecture ? `${tunnelUrl}/portal/${lecture.token}` : ''

  const inputStyle = {
    width: '100%',
    padding: '8px 12px',
    background: isDark ? '#0f1923' : '#f3f2f1',
    border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
    borderRadius: '4px',
    color: isDark ? '#e8edf5' : '#1a1a2e',
    fontSize: '13px',
    fontFamily: "'Segoe UI', system-ui, sans-serif",
    outline: 'none',
    boxSizing: 'border-box',
  }

  const radiusColor = radius <= 10 ? '#10b981' : radius <= 50 ? '#f59e0b' : '#ef4444'
  const radiusLabel = radius <= 10 ? 'Strict' : radius <= 50 ? 'Standard' : 'Wide'

  return (
    <div>
      {/* Page header */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700', color: isDark ? '#e8edf5' : '#1a1a2e', marginBottom: '4px' }}>
          Create Lecture Session
        </h1>
        <p style={{ fontSize: '13px', color: isDark ? '#4a6080' : '#a19f9d' }}>
          Configure and launch a new attendance session.
        </p>
      </div>

      {!lecture ? (
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'flex-start' }}>

          {/* Main form */}
          <Section style={{ flex: 1, minWidth: '340px' }}>

            {/* Subject selector */}
            <Field label="Subject">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '10px' }}>
                <span style={{ fontSize: '12px', color: isDark ? '#4a6080' : '#a19f9d' }}>
                  {subject ? `Selected: ${subject}` : 'Select a subject below'}
                </span>
                <button
                  onClick={() => setShowSubjectManager(!showSubjectManager)}
                  style={{
                    fontSize: '12px', fontWeight: '600',
                    color: '#2563eb', background: 'none', border: 'none',
                    cursor: 'pointer', padding: 0,
                    fontFamily: "'Segoe UI', system-ui, sans-serif",
                  }}
                >
                  {showSubjectManager ? 'Done' : 'Manage'}
                </button>
              </div>

              {/* Subject manager */}
              {showSubjectManager && (
                <div style={{
                  background: isDark ? '#0f1923' : '#f3f2f1',
                  border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
                  borderRadius: '4px', padding: '14px', marginBottom: '12px',
                }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                    {subjects.map(s => (
                      <div key={s} style={{
                        display: 'flex', alignItems: 'center', gap: '4px',
                        padding: '3px 10px',
                        background: isDark ? '#16213e' : '#ffffff',
                        border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
                        borderRadius: '4px',
                      }}>
                        <span style={{ fontSize: '12px', fontWeight: '600', color: isDark ? '#c8d8e8' : '#1a1a2e' }}>{s}</span>
                        <button
                          onClick={() => removeSubject(s)}
                          style={{
                            background: 'none', border: 'none', cursor: 'pointer',
                            color: isDark ? '#4a6080' : '#a19f9d', fontSize: '14px',
                            lineHeight: 1, padding: '0 2px',
                            fontFamily: "'Segoe UI', system-ui, sans-serif",
                          }}
                        >×</button>
                      </div>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      placeholder="New subject code..."
                      value={newSubject}
                      onChange={e => setNewSubject(e.target.value.toUpperCase())}
                      onKeyDown={e => { if (e.key === 'Enter') addSubject() }}
                      style={{ ...inputStyle, flex: 1, fontFamily: 'monospace' }}
                    />
                    <button
                      onClick={addSubject}
                      style={{
                        padding: '8px 16px',
                        background: '#2563eb', border: 'none',
                        borderRadius: '4px', color: '#fff',
                        fontSize: '12px', fontWeight: '600', cursor: 'pointer',
                        fontFamily: "'Segoe UI', system-ui, sans-serif",
                      }}
                    >Add</button>
                  </div>
                </div>
              )}

              {/* Subject pills */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {subjects.map(s => (
                  <button
                    key={s}
                    onClick={() => setSubject(s)}
                    style={{
                      padding: '6px 16px',
                      border: subject === s
                        ? '2px solid #2563eb'
                        : isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
                      borderRadius: '4px',
                      background: subject === s
                        ? (isDark ? '#0f3460' : '#e8f0fe')
                        : (isDark ? '#0f1923' : '#f3f2f1'),
                      color: subject === s ? '#2563eb' : isDark ? '#6b8aad' : '#605e5c',
                      fontSize: '13px', fontWeight: subject === s ? '700' : '500',
                      cursor: 'pointer',
                      fontFamily: "'Segoe UI', system-ui, sans-serif",
                      transition: 'all 0.15s',
                    }}
                  >{s}</button>
                ))}
              </div>
              {subjectError && (
                <div style={{ color: '#ef4444', fontSize: '12px', marginTop: '6px' }}>
                  Please select a subject before launching.
                </div>
              )}
            </Field>

            {/* Duration */}
            <Field label={`Session Duration — ${duration} min`}>
              <input type="range" min="5" max="120" step="5"
                value={duration} onChange={e => setDuration(Number(e.target.value))}
                style={{ width: '100%', accentColor: '#2563eb', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: isDark ? '#2a3f5f' : '#c8c6c4', marginTop: '4px' }}>
                <span>5 min</span><span>120 min</span>
              </div>
            </Field>

            {/* Radius */}
            <Field label={`Geofence Radius — ${radius}m (${radiusLabel})`}>
              <input type="range" min="5" max="100" step="5"
                value={radius} onChange={e => setRadius(Number(e.target.value))}
                style={{ width: '100%', accentColor: radiusColor, cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: isDark ? '#2a3f5f' : '#c8c6c4', marginTop: '4px' }}>
                <span>5m (classroom)</span><span>100m (campus)</span>
              </div>
            </Field>

            {/* Schedule toggle */}
            <Field label="Schedule in Advance">
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: isScheduled ? '12px' : 0 }}>
                <div
                  onClick={() => { setIsScheduled(!isScheduled); setError('') }}
                  style={{
                    width: '36px', height: '20px',
                    background: isScheduled ? '#2563eb' : (isDark ? '#1e2d4a' : '#e1dfdd'),
                    borderRadius: '10px', position: 'relative', cursor: 'pointer',
                    transition: 'background 0.2s', flexShrink: 0,
                  }}
                >
                  <div style={{
                    position: 'absolute', top: '3px',
                    left: isScheduled ? '19px' : '3px',
                    width: '14px', height: '14px',
                    background: '#fff', borderRadius: '50%',
                    transition: 'left 0.2s',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
                  }} />
                </div>
                <span style={{ fontSize: '13px', color: isDark ? '#6b8aad' : '#605e5c' }}>
                  {isScheduled ? 'Enabled' : 'Launch immediately when created'}
                </span>
              </div>

              {isScheduled && (
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ flex: 1, minWidth: '140px' }}>
                    <div style={{ fontSize: '11px', color: isDark ? '#4a6080' : '#a19f9d', marginBottom: '4px' }}>DATE</div>
                    <input type="date" value={scheduledDate}
                      min={new Date().toISOString().split('T')[0]}
                      onChange={e => setScheduledDate(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: '140px' }}>
                    <div style={{ fontSize: '11px', color: isDark ? '#4a6080' : '#a19f9d', marginBottom: '4px' }}>TIME</div>
                    <input type="time" value={scheduledTime}
                      onChange={e => setScheduledTime(e.target.value)}
                      style={inputStyle}
                    />
                  </div>
                </div>
              )}
            </Field>

            {/* Summary strip */}
            <div style={{
              display: 'flex', gap: '8px', flexWrap: 'wrap',
              padding: '12px 14px',
              background: isDark ? '#0f1923' : '#f3f2f1',
              border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
              borderRadius: '4px', marginBottom: '20px',
            }}>
              {[
                { label: subject || 'No subject', color: '#8b5cf6' },
                { label: `${duration} min`, color: '#2563eb' },
                { label: `${radius}m — ${radiusLabel}`, color: radiusColor },
              ].map(b => (
                <span key={b.label} style={{
                  padding: '3px 10px', borderRadius: '12px',
                  fontSize: '12px', fontWeight: '600',
                  background: isDark ? b.color + '20' : b.color + '18',
                  color: b.color,
                  border: `1px solid ${b.color}30`,
                }}>{b.label}</span>
              ))}
            </div>

            {error && (
              <div style={{
                padding: '10px 14px', borderRadius: '4px', marginBottom: '16px',
                background: isDark ? 'rgba(239,68,68,0.1)' : '#fef2f2',
                border: isDark ? '1px solid rgba(239,68,68,0.25)' : '1px solid #fecaca',
                borderLeft: '3px solid #ef4444',
                color: isDark ? '#fca5a5' : '#dc2626', fontSize: '13px',
              }}>{error}</div>
            )}

            <button
              onClick={createLecture} disabled={loading}
              style={{
                width: '100%', padding: '10px',
                background: loading ? (isDark ? '#1e3a6e' : '#93c5fd') : '#2563eb',
                border: 'none', borderRadius: '4px', color: '#fff',
                fontSize: '14px', fontWeight: '600', cursor: loading ? 'not-allowed' : 'pointer',
                fontFamily: "'Segoe UI', system-ui, sans-serif",
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => { if (!loading) e.currentTarget.style.background = '#1d4ed8' }}
              onMouseLeave={e => { if (!loading) e.currentTarget.style.background = '#2563eb' }}
            >
              {loading ? 'Launching...' : isScheduled ? 'Schedule Session' : 'Launch Session'}
            </button>
          </Section>

          {/* Recent sessions */}
          {recentSessions.length > 0 && (
            <Section style={{ minWidth: '240px', flex: '0 0 260px' }}>
              <div style={{ fontSize: '12px', fontWeight: '700', color: isDark ? '#4a6080' : '#a19f9d', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '14px' }}>
                Recent Sessions
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {recentSessions.map(s => (
                  <div key={s.id} style={{
                    padding: '10px 12px',
                    background: isDark ? '#0f1923' : '#f3f2f1',
                    border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
                    borderRadius: '4px',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '3px' }}>
                      <span style={{ fontWeight: '600', color: isDark ? '#e8edf5' : '#1a1a2e', fontSize: '13px' }}>{s.subject}</span>
                      <span style={{
                        fontSize: '11px', fontWeight: '600', padding: '2px 8px', borderRadius: '10px',
                        background: s.is_active ? (isDark ? '#0d3320' : '#dcfce7') : (isDark ? '#1a1a2e' : '#f3f2f1'),
                        color: s.is_active ? '#10b981' : (isDark ? '#4a6080' : '#a19f9d'),
                      }}>
                        {s.is_active ? 'Live' : 'Ended'}
                      </span>
                    </div>
                    <div style={{ fontSize: '11px', color: isDark ? '#4a6080' : '#a19f9d' }}>
                      {new Date(s.created_at + 'Z').toLocaleTimeString('en-IN')} · {s.geofence_radius}m
                    </div>
                  </div>
                ))}
              </div>
            </Section>
          )}
        </div>

      ) : (
        /* Session created view */
        <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', alignItems: 'flex-start' }}>

          {/* QR code panel */}
          <Section style={{ textAlign: 'center', minWidth: '280px', flex: '0 0 300px' }}>
            <div style={{
              display: 'inline-block', padding: '16px', background: '#ffffff',
              borderRadius: '4px', border: '1px solid #e1dfdd',
              marginBottom: '16px',
            }}>
              <QRCodeSVG value={portalUrl} size={200} />
            </div>

            <div style={{
              padding: '8px 14px', borderRadius: '4px', marginBottom: '16px',
              background: lecture.is_scheduled
                ? (isDark ? '#1a0f3a' : '#f3f0ff')
                : (isDark ? '#0d2818' : '#f0fdf4'),
              border: lecture.is_scheduled
                ? (isDark ? '1px solid #3b2a6e' : '1px solid #c4b5fd')
                : (isDark ? '1px solid #1a4a2e' : '1px solid #86efac'),
              color: lecture.is_scheduled ? '#8b5cf6' : '#10b981',
              fontSize: '13px', fontWeight: '600',
            }}>
              {lecture.is_scheduled
                ? `Scheduled — ${lecture.subject} — starts ${new Date(lecture.scheduled_for).toLocaleTimeString('en-IN')}`
                : `Session Live — ${lecture.subject}`}
            </div>

            <div style={{ display: 'flex', gap: '6px', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '12px' }}>
              {[
                { label: `${duration} min`, color: '#2563eb' },
                { label: `${lecture.geofence_radius}m`, color: '#10b981' },
                {
                  label: lecture.is_scheduled
                    ? `Starts ${new Date(lecture.scheduled_for).toLocaleTimeString('en-IN')}`
                    : new Date(lecture.expires_at + 'Z').toLocaleTimeString('en-IN'),
                  color: lecture.is_scheduled ? '#8b5cf6' : '#f59e0b',
                },
              ].map(b => (
                <span key={b.label} style={{
                  padding: '3px 10px', borderRadius: '12px', fontSize: '12px', fontWeight: '600',
                  background: b.color + '18', border: `1px solid ${b.color}30`, color: b.color,
                }}>{b.label}</span>
              ))}
            </div>

            <div style={{ fontSize: '12px', color: isDark ? '#4a6080' : '#a19f9d' }}>
              {lecture.is_scheduled
                ? 'Share this QR now — students will see a waiting room until the session starts'
                : 'Students scan this with their phone camera to mark attendance'}
            </div>
          </Section>

          {/* Link + actions */}
          <div style={{ flex: 1, minWidth: '280px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <Section>
              <div style={{ fontSize: '12px', fontWeight: '700', color: isDark ? '#4a6080' : '#a19f9d', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '10px' }}>
                Student Portal Link
              </div>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
                <input readOnly value={portalUrl} style={{
                  ...inputStyle, flex: 1, fontFamily: 'monospace', fontSize: '11px',
                }} />
                <button onClick={copyLink} style={{
                  padding: '8px 16px', flexShrink: 0,
                  background: copied ? '#10b981' : '#2563eb',
                  border: 'none', borderRadius: '4px', color: '#fff',
                  fontSize: '12px', fontWeight: '600', cursor: 'pointer',
                  fontFamily: "'Segoe UI', system-ui, sans-serif",
                  transition: 'background 0.15s',
                }}>
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <div style={{ fontSize: '11px', color: isDark ? '#2a3f5f' : '#c8c6c4' }}>
                {tunnelUrl.includes('ngrok') || tunnelUrl.includes('cloudflare')
                  ? 'Tunnel active — this link works on student phones.'
                  : 'No tunnel detected. Start Ngrok for mobile access.'}
              </div>
            </Section>

            <button onClick={reset} style={{
              padding: '10px',
              background: 'transparent',
              border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
              borderRadius: '4px', color: isDark ? '#6b8aad' : '#605e5c',
              fontSize: '13px', fontWeight: '600', cursor: 'pointer',
              fontFamily: "'Segoe UI', system-ui, sans-serif",
              transition: 'all 0.15s',
            }}
              onMouseEnter={e => {
                e.currentTarget.style.background = isDark ? '#0f1923' : '#f3f2f1'
                e.currentTarget.style.color = isDark ? '#e8edf5' : '#1a1a2e'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = 'transparent'
                e.currentTarget.style.color = isDark ? '#6b8aad' : '#605e5c'
              }}
            >
              Create Another Session
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
