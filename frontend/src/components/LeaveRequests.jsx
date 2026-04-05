import { useState, useEffect } from 'react'
import { useTheme } from '../ThemeContext'

function leaveTypeColor(type, isDark) {
  switch (type) {
    case 'SICK':    return { color: '#2563eb', bg: isDark ? '#0f3460' : '#e8f0fe' }
    case 'URGENT':  return { color: '#f59e0b', bg: isDark ? '#3a2500' : '#fffbeb' }
    case 'WEDDING': return { color: '#8b5cf6', bg: isDark ? '#1a0f3a' : '#f3f0ff' }
    default:        return { color: '#6b8aad', bg: isDark ? '#1e2d4a' : '#f3f2f1' }
  }
}

function statusColor(status, isDark) {
  switch (status) {
    case 'APPROVED': return { color: '#10b981', bg: isDark ? '#0d3320' : '#f0fdf4' }
    case 'REJECTED': return { color: '#ef4444', bg: isDark ? 'rgba(239,68,68,0.15)' : '#fef2f2' }
    default:         return { color: '#f59e0b', bg: isDark ? '#3a2500' : '#fffbeb' }
  }
}

export default function LeaveRequests({ api }) {
  const { theme } = useTheme()
  const isDark = theme.dark
  const [leaves, setLeaves] = useState([])
  const [filter, setFilter] = useState('PENDING')
  const [loading, setLoading] = useState(true)
  const [actionMsg, setActionMsg] = useState({ text: '', ok: true })

  useEffect(() => { fetchLeaves() }, [filter])

  async function fetchLeaves() {
    setLoading(true)
    try {
      const res = await api.get('/teacher/leave-requests', { params: { status: filter || undefined } })
      setLeaves(res.data)
    } finally {
      setLoading(false)
    }
  }

  async function reviewLeave(id, action) {
    try {
      const res = await api.post(`/teacher/leave-requests/${id}/review`, { action })
      setActionMsg({ text: res.data.message, ok: true })
      fetchLeaves()
    } catch {
      setActionMsg({ text: 'Failed to process request.', ok: false })
    }
    setTimeout(() => setActionMsg({ text: '', ok: true }), 3000)
  }

  const pendingCount = leaves.filter(l => l.status === 'PENDING').length

  const btnBase = {
    padding: '6px 14px', borderRadius: '4px', fontSize: '12px', fontWeight: '600',
    cursor: 'pointer', fontFamily: "'Segoe UI', system-ui, sans-serif", transition: 'background 0.15s',
  }

  const filters = ['PENDING', 'APPROVED', 'REJECTED', '']

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '20px', fontWeight: '700', color: isDark ? '#e8edf5' : '#1a1a2e', marginBottom: '4px' }}>
          Leave Requests
        </h1>
        <p style={{ fontSize: '13px', color: isDark ? '#4a6080' : '#a19f9d' }}>
          Review and approve student leave applications.
        </p>
      </div>

      {/* Action message */}
      {actionMsg.text && (
        <div style={{
          padding: '10px 14px', borderRadius: '4px', marginBottom: '16px',
          background: actionMsg.ok ? (isDark ? '#0d3320' : '#f0fdf4') : (isDark ? 'rgba(239,68,68,0.1)' : '#fef2f2'),
          border: actionMsg.ok ? (isDark ? '1px solid #1a4a2e' : '1px solid #bbf7d0') : (isDark ? '1px solid rgba(239,68,68,0.25)' : '1px solid #fecaca'),
          borderLeft: `3px solid ${actionMsg.ok ? '#10b981' : '#ef4444'}`,
          color: actionMsg.ok ? '#10b981' : '#ef4444',
          fontSize: '13px', fontWeight: '600',
        }}>
          {actionMsg.text}
        </div>
      )}

      {/* Info notice */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: '10px',
        padding: '12px 14px', marginBottom: '20px',
        background: isDark ? '#0f1923' : '#f3f2f1',
        border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
        borderLeft: '3px solid #2563eb',
        borderRadius: '4px',
      }}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0, marginTop: '1px' }}>
          <circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
        <p style={{ fontSize: '13px', color: isDark ? '#6b8aad' : '#605e5c', margin: 0 }}>
          Only <strong style={{ color: '#2563eb' }}>SICK</strong> leave approvals automatically mark the student as present. All other leave types are recorded but do not affect attendance.
        </p>
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: '4px', marginBottom: '16px', borderBottom: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd', paddingBottom: '0' }}>
        {filters.map(f => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            style={{
              padding: '8px 16px',
              background: 'transparent',
              border: 'none',
              borderBottom: filter === f ? '2px solid #2563eb' : '2px solid transparent',
              color: filter === f ? '#2563eb' : (isDark ? '#4a6080' : '#a19f9d'),
              fontSize: '13px', fontWeight: filter === f ? '600' : '400',
              cursor: 'pointer', marginBottom: '-1px',
              fontFamily: "'Segoe UI', system-ui, sans-serif",
              transition: 'color 0.15s',
              display: 'flex', alignItems: 'center', gap: '6px',
            }}
          >
            {f || 'All'}
            {f === 'PENDING' && pendingCount > 0 && (
              <span style={{
                background: '#ef4444', color: '#fff',
                borderRadius: '10px', padding: '1px 6px', fontSize: '10px', fontWeight: '700',
              }}>{pendingCount}</span>
            )}
          </button>
        ))}
      </div>

      {/* Leave list */}
      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '48px', color: isDark ? '#4a6080' : '#a19f9d', fontSize: '13px' }}>
          <div style={{ width: '16px', height: '16px', border: '2px solid currentColor', borderTopColor: '#2563eb', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          Loading...
          <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
        </div>

      ) : leaves.length === 0 ? (
        <div style={{
          background: isDark ? '#16213e' : '#ffffff',
          border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
          borderRadius: '4px', padding: '48px', textAlign: 'center',
          fontSize: '13px', color: isDark ? '#2a3f5f' : '#c8c6c4',
        }}>
          No leave requests found.
        </div>

      ) : (
        <div style={{
          background: isDark ? '#16213e' : '#ffffff',
          border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
          borderRadius: '4px', overflow: 'hidden',
        }}>
          {leaves.map((l, i) => {
            const typeStyle   = leaveTypeColor(l.leave_type, isDark)
            const statStyle   = statusColor(l.status, isDark)
            const borderColor = l.status === 'PENDING' ? '#f59e0b' : l.status === 'APPROVED' ? '#10b981' : '#ef4444'

            return (
              <div
                key={l.id}
                style={{
                  display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap',
                  padding: '14px 16px',
                  borderBottom: i < leaves.length - 1
                    ? (isDark ? '1px solid #1a2844' : '1px solid #f0efee')
                    : 'none',
                  borderLeft: `3px solid ${borderColor}`,
                  transition: 'background 0.1s',
                }}
                onMouseEnter={e => e.currentTarget.style.background = isDark ? '#1a2844' : '#faf9f8'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                {/* Student info */}
                <div style={{ flex: 1, minWidth: '180px' }}>
                  <div style={{ fontWeight: '600', color: isDark ? '#e8edf5' : '#1a1a2e', fontSize: '14px', marginBottom: '2px' }}>
                    {l.student_name}
                  </div>
                  <div style={{ fontSize: '11px', color: isDark ? '#4a6080' : '#a19f9d', fontFamily: 'monospace' }}>
                    {l.enrollment_no}
                  </div>
                  {l.lecture_subject && (
                    <div style={{ fontSize: '11px', color: isDark ? '#4a6080' : '#a19f9d', marginTop: '2px' }}>
                      {l.lecture_subject}
                    </div>
                  )}
                  {l.reason && (
                    <div style={{ fontSize: '12px', color: isDark ? '#4a6080' : '#a19f9d', marginTop: '4px', fontStyle: 'italic' }}>
                      "{l.reason}"
                    </div>
                  )}
                </div>

                {/* Badges */}
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                  <span style={{
                    padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: '600',
                    background: typeStyle.bg, color: typeStyle.color,
                  }}>{l.leave_type}</span>

                  <span style={{
                    padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: '600',
                    background: statStyle.bg, color: statStyle.color,
                  }}>{l.status}</span>

                  {l.auto_present === 1 && (
                    <span style={{
                      padding: '3px 10px', borderRadius: '12px', fontSize: '11px', fontWeight: '600',
                      background: isDark ? '#0d3320' : '#f0fdf4', color: '#10b981',
                    }}>Auto Present</span>
                  )}

                  <span style={{ fontSize: '11px', color: isDark ? '#2a3f5f' : '#c8c6c4' }}>
                    {new Date(l.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </span>
                </div>

                {/* Action buttons */}
                {l.status === 'PENDING' && (
                  <div style={{ display: 'flex', gap: '6px', flexShrink: 0 }}>
                    <button
                      onClick={() => reviewLeave(l.id, 'APPROVE')}
                      style={{
                        ...btnBase,
                        background: 'transparent',
                        border: isDark ? '1px solid #1a4a2e' : '1px solid #bbf7d0',
                        color: '#10b981',
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = isDark ? '#0d3320' : '#f0fdf4'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => reviewLeave(l.id, 'REJECT')}
                      style={{
                        ...btnBase,
                        background: 'transparent',
                        border: isDark ? '1px solid #3a1f1f' : '1px solid #fecaca',
                        color: isDark ? '#e57373' : '#dc2626',
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = isDark ? 'rgba(211,47,47,0.12)' : '#fef2f2'}
                      onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
                    >
                      Reject
                    </button>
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
