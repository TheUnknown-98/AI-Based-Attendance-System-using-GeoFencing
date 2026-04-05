import { useEffect, useState } from 'react'
import * as XLSX from 'xlsx'
import { useTheme } from '../ThemeContext'

export default function Students({ api }) {
  const { theme } = useTheme()
  const [students, setStudents] = useState([])
  const [loading, setLoading] = useState(true)
  const [subject, setSubject] = useState('')
  const [search, setSearch] = useState('')
  const [resetting, setResetting] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [showAddForm, setShowAddForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [newEnrollment, setNewEnrollment] = useState('')
  const [addError, setAddError] = useState('')
  const [adding, setAdding] = useState(false)

  useEffect(() => { fetchStudents() }, [subject])

  async function fetchStudents() {
    setLoading(true)
    try {
      const params = subject ? { subject } : {}
      const res = await api.get('/teacher/students', { params })
      setStudents(res.data)
    } finally {
      setLoading(false)
    }
  }

  async function resetDevice(studentId, name) {
    if (!confirm(`Reset device binding for ${name}?`)) return
    setResetting(studentId)
    try {
      await api.post(`/teacher/students/${studentId}/reset-device`)
      fetchStudents()
    } catch {
      alert('Failed to reset device.')
    } finally {
      setResetting(null)
    }
  }

  async function deleteStudent(studentId, name) {
    if (!confirm(`Permanently remove ${name} and all their attendance records?`)) return
    setDeleting(studentId)
    try {
      await api.delete(`/teacher/students/${studentId}`)
      fetchStudents()
    } catch {
      alert('Failed to remove student.')
    } finally {
      setDeleting(null)
    }
  }

  async function addStudent() {
    setAddError('')
    if (!newName.trim()) { setAddError('Please enter a name.'); return }
    if (!newEnrollment.trim()) { setAddError('Please enter an enrollment number.'); return }
    if (!/^KP\d{7}$/.test(newEnrollment.trim())) {
      setAddError('Enrollment number must follow the format KP2024001.')
      return
    }
    setAdding(true)
    try {
      await api.post('/teacher/students', {
        name: newName.trim(),
        enrollment_no: newEnrollment.trim(),
      })
      setNewName('')
      setNewEnrollment('')
      setShowAddForm(false)
      fetchStudents()
    } catch (e) {
      setAddError(e.response?.data?.detail || 'Failed to add student. Enrollment number may already exist.')
    } finally {
      setAdding(false)
    }
  }

  function exportToExcel() {
    const rows = filtered.map(s => ({
      'Enrollment No': s.enrollment_no,
      'Name': s.name,
      'Total Classes': s.total_classes,
      'Attended': s.attended,
      'Attendance %': s.percentage + '%',
      'Status': s.risk_status,
      'Flagged Records': s.flagged_count,
    }))
    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Attendance')
    ws['!cols'] = [
      { wch: 16 }, { wch: 24 }, { wch: 14 },
      { wch: 10 }, { wch: 14 }, { wch: 16 }, { wch: 16 }
    ]
    XLSX.writeFile(wb, `Kalsekar_Attendance_${subject || 'All'}_${new Date().toLocaleDateString('en-GB').replace(/\//g, '-')}.xlsx`)
  }

  const filtered = students.filter(s =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.enrollment_no.toLowerCase().includes(search.toLowerCase())
  )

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

  const inputStyle = {
    padding: '11px 16px',
    background: theme.input,
    border: `1px solid ${theme.inputBorder}`,
    borderRadius: '10px',
    color: theme.text,
    fontSize: '14px',
    outline: 'none',
    transition: 'all 0.2s ease',
  }

  const labelStyle = {
    display: 'block', fontSize: '12px', fontWeight: '600',
    color: theme.textMuted, marginBottom: '8px',
    textTransform: 'uppercase', letterSpacing: '0.8px'
  }

  return (
    <div>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'flex-start',
        justifyContent: 'space-between', marginBottom: '32px',
        flexWrap: 'wrap', gap: '16px'
      }}>
        <div>
          <h1 style={{
            fontSize: '26px', fontWeight: '800', color: theme.text,
            marginBottom: '6px', letterSpacing: '-0.5px'
          }}>Students</h1>
          <p style={{ color: theme.textMuted, fontSize: '14px' }}>
            Attendance records, risk status and device management.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            onClick={() => { setShowAddForm(!showAddForm); setAddError('') }}
            style={{
              padding: '11px 20px',
              background: showAddForm ? 'rgba(59,130,246,0.25)' : 'rgba(59,130,246,0.15)',
              border: '1px solid rgba(59,130,246,0.3)',
              borderRadius: '10px', color: '#93C5FD',
              fontSize: '13px', fontWeight: '600', cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'rgba(59,130,246,0.25)'
              e.currentTarget.style.boxShadow = '0 0 20px rgba(59,130,246,0.2)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = showAddForm ? 'rgba(59,130,246,0.25)' : 'rgba(59,130,246,0.15)'
              e.currentTarget.style.boxShadow = 'none'
            }}
          >
            {showAddForm ? 'Cancel' : 'Add Student'}
          </button>
          <button
            onClick={exportToExcel}
            style={{
              padding: '11px 20px',
              background: 'rgba(16,185,129,0.15)',
              border: '1px solid rgba(16,185,129,0.3)',
              borderRadius: '10px', color: '#34D399',
              fontSize: '13px', fontWeight: '600', cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            onMouseEnter={e => {
              e.currentTarget.style.background = 'rgba(16,185,129,0.25)'
              e.currentTarget.style.boxShadow = '0 0 20px rgba(16,185,129,0.2)'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'rgba(16,185,129,0.15)'
              e.currentTarget.style.boxShadow = 'none'
            }}
          >
            Export to Excel
          </button>
        </div>
      </div>

      {/* Add Student Form */}
      {showAddForm && (
        <div style={{
          ...glass, padding: '28px', marginBottom: '24px',
          animation: 'fadeSlideIn 0.3s ease forwards',
          borderTop: '3px solid #3B82F6',
        }}>
          <h2 style={{
            fontSize: '14px', fontWeight: '700', color: theme.text,
            marginBottom: '20px'
          }}>Add New Student</h2>
          <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ flex: 1, minWidth: '200px' }}>
              <label style={labelStyle}>Full Name</label>
              <input
                placeholder="e.g. Mohammed Hassan"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                style={{ ...inputStyle, width: '100%' }}
              />
            </div>
            <div style={{ flex: 1, minWidth: '200px' }}>
              <label style={labelStyle}>Enrollment Number</label>
              <input
                placeholder="e.g. KP2024011"
                value={newEnrollment}
                onChange={e => setNewEnrollment(e.target.value.toUpperCase())}
                style={{ ...inputStyle, width: '100%', fontFamily: 'monospace' }}
              />
            </div>
            <button
              onClick={addStudent}
              disabled={adding}
              style={{
                padding: '11px 24px', flexShrink: 0,
                background: adding ? 'rgba(59,130,246,0.3)' : 'linear-gradient(135deg, #2563EB, #7C3AED)',
                border: 'none', borderRadius: '10px', color: '#fff',
                fontSize: '14px', fontWeight: '600',
                cursor: adding ? 'not-allowed' : 'pointer',
                boxShadow: adding ? 'none' : '0 0 20px rgba(37,99,235,0.3)',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={e => { if (!adding) e.currentTarget.style.boxShadow = '0 0 28px rgba(37,99,235,0.5)' }}
              onMouseLeave={e => { if (!adding) e.currentTarget.style.boxShadow = '0 0 20px rgba(37,99,235,0.3)' }}
            >
              {adding ? 'Adding...' : 'Add Student'}
            </button>
          </div>
          {addError && (
            <div style={{
              marginTop: '12px', padding: '10px 14px',
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
              borderRadius: '8px', color: '#FCA5A5', fontSize: '13px'
            }}>{addError}</div>
          )}
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: '12px', marginBottom: '20px', flexWrap: 'wrap' }}>
        <input
          placeholder="Search by name or enrollment number..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ ...inputStyle, flex: 1, minWidth: '200px' }}
        />
        <select
          value={subject}
          onChange={e => setSubject(e.target.value)}
          style={{ ...inputStyle, cursor: 'pointer' }}
        >
          <option value="" style={{ background: theme.optionBg }}>All Subjects</option>
          {['AAM', 'BDA', 'DBMS', 'CN', 'OS'].map(s => (
            <option key={s} value={s} style={{ background: theme.optionBg }}>{s}</option>
          ))}
        </select>
      </div>

      {/* Summary pills */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '24px', flexWrap: 'wrap' }}>
        {[
          { label: `Total: ${filtered.length}`,                                         color: '#3B82F6' },
          { label: `Safe: ${filtered.filter(s => s.risk_status === 'Safe').length}`,    color: '#10B981' },
          { label: `At Risk: ${filtered.filter(s => s.risk_status !== 'Safe').length}`, color: '#EF4444' },
          { label: `Flagged: ${filtered.filter(s => s.flagged_count > 0).length}`,      color: '#F59E0B' },
        ].map(p => (
          <span key={p.label} style={{
            padding: '5px 14px', borderRadius: '20px', fontSize: '12px', fontWeight: '600',
            background: p.color + '15', border: `1px solid ${p.color}30`, color: p.color,
          }}>{p.label}</span>
        ))}
      </div>

      {/* Table */}
      {loading ? (
        <div style={{
          ...glass, padding: '60px', textAlign: 'center',
          color: theme.textMuted, fontSize: '14px',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '12px'
        }}>
          <div style={{
            width: '18px', height: '18px',
            border: `2px solid ${theme.border}`, borderTop: '2px solid #3B82F6',
            borderRadius: '50%', animation: 'spin 0.8s linear infinite'
          }} />
          Loading students...
          <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
        </div>
      ) : (
        <div style={{ ...glass, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ borderBottom: `1px solid ${theme.border}` }}>
                {['Enrollment No', 'Name', 'Attended', 'Percentage', 'Status', 'Flagged', 'Reset Device', 'Remove'].map(h => (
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
              {filtered.map((s, i) => (
                <tr
                  key={s.student_id}
                  style={{
                    borderBottom: `1px solid ${theme.border}`,
                    background: s.risk_status !== 'Safe'
                      ? 'rgba(239,68,68,0.04)'
                      : i % 2 === 0 ? 'transparent' : theme.rowAlt,
                    transition: 'background 0.15s ease',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = theme.rowHover}
                  onMouseLeave={e => e.currentTarget.style.background = s.risk_status !== 'Safe'
                    ? 'rgba(239,68,68,0.04)'
                    : i % 2 === 0 ? 'transparent' : theme.rowAlt}
                >
                  <td style={{
                    padding: '14px 18px', fontSize: '13px',
                    fontWeight: '600', color: theme.textSub, fontFamily: 'monospace'
                  }}>
                    {s.enrollment_no}
                  </td>
                  <td style={{ padding: '14px 18px', fontSize: '14px', fontWeight: '500', color: theme.text }}>
                    {s.name}
                  </td>
                  <td style={{ padding: '14px 18px', fontSize: '13px', color: theme.textMuted }}>
                    {s.attended} / {s.total_classes}
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <div style={{
                        flex: 1, background: theme.border,
                        borderRadius: '4px', height: '5px', minWidth: '60px'
                      }}>
                        <div style={{
                          width: `${Math.min(s.percentage, 100)}%`, height: '100%',
                          background: pctColor(s.percentage), borderRadius: '4px',
                          boxShadow: `0 0 6px ${pctColor(s.percentage)}88`,
                          transition: 'width 0.4s ease',
                        }} />
                      </div>
                      <span style={{
                        fontSize: '13px', fontWeight: '700',
                        color: pctColor(s.percentage), minWidth: '40px'
                      }}>
                        {s.percentage}%
                      </span>
                    </div>
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <span style={{
                      padding: '4px 12px', borderRadius: '20px',
                      fontSize: '12px', fontWeight: '600',
                      background: s.risk_status === 'Safe'
                        ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
                      border: `1px solid ${s.risk_status === 'Safe'
                        ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'}`,
                      color: s.risk_status === 'Safe' ? '#34D399' : '#FCA5A5',
                    }}>
                      {s.risk_status === 'Safe' ? 'Safe' : 'At Risk'}
                    </span>
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    {s.flagged_count > 0 ? (
                      <span style={{
                        padding: '4px 12px', borderRadius: '20px',
                        fontSize: '12px', fontWeight: '600',
                        background: 'rgba(245,158,11,0.15)',
                        border: '1px solid rgba(245,158,11,0.3)',
                        color: '#FCD34D',
                      }}>
                        {s.flagged_count} flagged
                      </span>
                    ) : (
                      <span style={{ fontSize: '12px', color: theme.textFaint }}>—</span>
                    )}
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <button
                      onClick={() => resetDevice(s.student_id, s.name)}
                      disabled={resetting === s.student_id}
                      style={{
                        padding: '6px 14px',
                        background: 'rgba(239,68,68,0.1)',
                        border: '1px solid rgba(239,68,68,0.25)',
                        borderRadius: '8px', color: '#FCA5A5',
                        fontSize: '12px', fontWeight: '600', cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.background = 'rgba(239,68,68,0.2)'
                        e.currentTarget.style.boxShadow = '0 0 12px rgba(239,68,68,0.2)'
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.background = 'rgba(239,68,68,0.1)'
                        e.currentTarget.style.boxShadow = 'none'
                      }}
                    >
                      {resetting === s.student_id ? '...' : 'Reset Device'}
                    </button>
                  </td>
                  <td style={{ padding: '14px 18px' }}>
                    <button
                      onClick={() => deleteStudent(s.student_id, s.name)}
                      disabled={deleting === s.student_id}
                      style={{
                        padding: '6px 14px',
                        background: 'rgba(100,116,139,0.1)',
                        border: '1px solid rgba(100,116,139,0.25)',
                        borderRadius: '8px', color: '#94A3B8',
                        fontSize: '12px', fontWeight: '600', cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.background = 'rgba(239,68,68,0.15)'
                        e.currentTarget.style.border = '1px solid rgba(239,68,68,0.3)'
                        e.currentTarget.style.color = '#FCA5A5'
                        e.currentTarget.style.boxShadow = '0 0 12px rgba(239,68,68,0.15)'
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.background = 'rgba(100,116,139,0.1)'
                        e.currentTarget.style.border = '1px solid rgba(100,116,139,0.25)'
                        e.currentTarget.style.color = '#94A3B8'
                        e.currentTarget.style.boxShadow = 'none'
                      }}
                    >
                      {deleting === s.student_id ? '...' : 'Remove'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filtered.length === 0 && (
            <div style={{ padding: '48px', textAlign: 'center', color: theme.textFaint, fontSize: '14px' }}>
              No students found matching your search.
            </div>
          )}
        </div>
      )}
    </div>
  )
}