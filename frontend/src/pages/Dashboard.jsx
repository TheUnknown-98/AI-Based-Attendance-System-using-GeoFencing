import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useTheme } from '../ThemeContext'
import Overview from '../components/Overview'
import CreateLecture from '../components/CreateLecture'
import Students from '../components/Students'
import AuditLog from '../components/AuditLog'
import LeaveRequests from '../components/LeaveRequests'

const NAV = [
  { id: 'overview', label: 'Overview',        icon: 'M3 3h7v7H3V3zm0 11h7v7H3v-7zm11-11h7v7h-7V3zm0 11h7v7h-7v-7z' },
  { id: 'lecture',  label: 'Create Lecture',  icon: 'M12 5v14M5 12h14' },
  { id: 'students', label: 'Students',        icon: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm14 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' },
  { id: 'leave',    label: 'Leave Requests',  icon: 'M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4l-8 5-8-5' },
  { id: 'audit',    label: 'Audit Log',       icon: 'M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2' },
]

function NavIcon({ path }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  )
}

export default function Dashboard() {
  const [active, setActive] = useState('overview')
  const [teacher, setTeacher] = useState('')
  const [teacherName, setTeacherName] = useState('')
  const [time, setTime] = useState(new Date())
  const navigate = useNavigate()
  const { theme, toggle } = useTheme()

  const token = localStorage.getItem('token')
  const api = axios.create({
    baseURL: '/api',
    headers: { Authorization: `Bearer ${token}` }
  })

  useEffect(() => {
    const payload = JSON.parse(atob(token.split('.')[1]))
    setTeacher(payload.sub)
    setTeacherName(localStorage.getItem('teacher_name') || payload.sub)
    const timer = setInterval(() => setTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  function logout() {
    localStorage.removeItem('token')
    navigate('/login')
  }

  const isDark = theme.dark

  const s = {
    shell: {
      display: 'flex',
      minHeight: '100vh',
      background: isDark ? '#1a1a2e' : '#f3f2f1',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      transition: 'background 0.3s',
    },
    sidebar: {
      width: '240px',
      flexShrink: 0,
      background: isDark ? '#16213e' : '#ffffff',
      borderRight: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
      display: 'flex',
      flexDirection: 'column',
      position: 'fixed',
      height: '100vh',
      zIndex: 100,
      transition: 'background 0.3s, border-color 0.3s',
    },
    sidebarTop: {
      padding: '16px',
      borderBottom: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
    },
    logoBox: {
      width: '32px',
      height: '32px',
      borderRadius: '6px',
      overflow: 'hidden',
      flexShrink: 0,
    },
    appName: {
      fontSize: '14px',
      fontWeight: '600',
      color: isDark ? '#e8edf5' : '#1a1a2e',
      lineHeight: 1.2,
    },
    appSub: {
      fontSize: '11px',
      color: isDark ? '#4a6080' : '#a19f9d',
    },
    clock: {
      margin: '12px 12px 4px',
      padding: '10px 14px',
      background: isDark ? '#0f1923' : '#f3f2f1',
      borderRadius: '6px',
      border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
    },
    clockTime: {
      fontSize: '18px',
      fontWeight: '700',
      color: isDark ? '#e8edf5' : '#1a1a2e',
      letterSpacing: '1px',
      fontVariantNumeric: 'tabular-nums',
    },
    clockDate: {
      fontSize: '11px',
      color: isDark ? '#4a6080' : '#a19f9d',
      marginTop: '2px',
    },
    navSection: {
      flex: 1,
      padding: '8px',
      overflowY: 'auto',
    },
    navLabel: {
      fontSize: '10px',
      fontWeight: '700',
      letterSpacing: '1px',
      color: isDark ? '#2a3f5f' : '#c8c6c4',
      padding: '8px 8px 4px',
      textTransform: 'uppercase',
    },
    navBtn: (isActive) => ({
      width: '100%',
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      padding: '9px 10px',
      borderRadius: '4px',
      border: 'none',
      background: isActive
        ? (isDark ? '#0f3460' : '#e8f0fe')
        : 'transparent',
      color: isActive
        ? '#2563eb'
        : (isDark ? '#6b8aad' : '#605e5c'),
      fontWeight: isActive ? '600' : '400',
      fontSize: '13.5px',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      cursor: 'pointer',
      marginBottom: '2px',
      textAlign: 'left',
      transition: 'all 0.15s ease',
      borderLeft: isActive ? '3px solid #2563eb' : '3px solid transparent',
    }),
    sidebarBottom: {
      padding: '12px',
      borderTop: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
    },
    toggleRow: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '8px 10px',
      borderRadius: '4px',
      marginBottom: '8px',
      cursor: 'pointer',
      background: 'transparent',
      border: 'none',
      width: '100%',
    },
    toggleLabel: {
      fontSize: '13px',
      color: isDark ? '#6b8aad' : '#605e5c',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
    },
    toggleTrack: {
      width: '32px',
      height: '18px',
      background: isDark ? '#2563eb' : '#c8c6c4',
      borderRadius: '9px',
      position: 'relative',
      transition: 'background 0.2s',
      flexShrink: 0,
    },
    toggleThumb: {
      position: 'absolute',
      top: '3px',
      left: isDark ? '17px' : '3px',
      width: '12px',
      height: '12px',
      background: '#fff',
      borderRadius: '50%',
      transition: 'left 0.2s',
      boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
    },
    userBox: {
      padding: '10px',
      borderRadius: '4px',
      background: isDark ? '#0f1923' : '#f3f2f1',
      border: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
      marginBottom: '8px',
    },
    userName: {
      fontSize: '13px',
      fontWeight: '600',
      color: isDark ? '#c8d8e8' : '#1a1a2e',
      marginBottom: '2px',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    userEmail: {
      fontSize: '11px',
      color: isDark ? '#4a6080' : '#a19f9d',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
    },
    signOutBtn: {
      width: '100%',
      padding: '8px 12px',
      background: 'transparent',
      border: isDark ? '1px solid #2a1f1f' : '1px solid #f4c7c3',
      borderRadius: '4px',
      color: isDark ? '#e57373' : '#d32f2f',
      fontSize: '13px',
      fontWeight: '600',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      cursor: 'pointer',
      transition: 'all 0.15s',
    },
    main: {
      marginLeft: '240px',
      flex: 1,
      display: 'flex',
      flexDirection: 'column',
      minHeight: '100vh',
    },
    topBar: {
      height: '48px',
      background: isDark ? '#16213e' : '#ffffff',
      borderBottom: isDark ? '1px solid #1e2d4a' : '1px solid #e1dfdd',
      display: 'flex',
      alignItems: 'center',
      padding: '0 28px',
      gap: '8px',
      position: 'sticky',
      top: 0,
      zIndex: 50,
      transition: 'background 0.3s',
    },
    topBarTitle: {
      fontSize: '15px',
      fontWeight: '600',
      color: isDark ? '#e8edf5' : '#1a1a2e',
    },
    topBarSep: {
      color: isDark ? '#2a3f5f' : '#c8c6c4',
      fontSize: '14px',
    },
    topBarSub: {
      fontSize: '13px',
      color: isDark ? '#4a6080' : '#a19f9d',
    },
    content: {
      flex: 1,
      padding: '28px 32px',
      transition: 'background 0.3s',
    },
  }

  const activeNav = NAV.find(n => n.id === active)

  return (
    <div style={s.shell}>
      {/* Sidebar */}
      <div style={s.sidebar}>
        {/* App header */}
        <div style={s.sidebarTop}>
          <div style={s.logoBox}>
            <img src="/kalsekar_logo.png" alt="Kalsekar"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <div>
            <div style={s.appName}>Kalsekar</div>
            <div style={s.appSub}>Attendance System</div>
          </div>
        </div>

        {/* Clock */}
        <div style={s.clock}>
          <div style={s.clockTime}>
            {time.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </div>
          <div style={s.clockDate}>
            {time.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}
          </div>
        </div>

        {/* Nav */}
        <nav style={s.navSection}>
          <div style={s.navLabel}>Navigation</div>
          {NAV.map(item => (
            <button
              key={item.id}
              onClick={() => setActive(item.id)}
              style={s.navBtn(active === item.id)}
              onMouseEnter={e => {
                if (active !== item.id) {
                  e.currentTarget.style.background = isDark ? '#0f1923' : '#f3f2f1'
                  e.currentTarget.style.color = isDark ? '#c8d8e8' : '#1a1a2e'
                }
              }}
              onMouseLeave={e => {
                if (active !== item.id) {
                  e.currentTarget.style.background = 'transparent'
                  e.currentTarget.style.color = isDark ? '#6b8aad' : '#605e5c'
                }
              }}
            >
              <NavIcon path={item.icon} />
              {item.label}
            </button>
          ))}
        </nav>

        {/* Bottom controls */}
        <div style={s.sidebarBottom}>
          {/* Theme toggle */}
          <button style={s.toggleRow} onClick={toggle}>
            <span style={s.toggleLabel}>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
            <div style={s.toggleTrack}>
              <div style={s.toggleThumb} />
            </div>
          </button>

          {/* User */}
          <div style={s.userBox}>
            <div style={s.userName}>{teacherName}</div>
            <div style={s.userEmail}>{teacher}</div>
          </div>

          {/* Sign out */}
          <button
            style={s.signOutBtn}
            onClick={logout}
            onMouseEnter={e => {
              e.currentTarget.style.background = isDark ? 'rgba(211,47,47,0.12)' : '#fde8e8'
            }}
            onMouseLeave={e => {
              e.currentTarget.style.background = 'transparent'
            }}
          >
            Sign Out
          </button>
        </div>
      </div>

      {/* Main area */}
      <div style={s.main}>
        {/* Top bar */}
        <div style={s.topBar}>
          <span style={s.topBarTitle}>Kalsekar Attendance</span>
          <span style={s.topBarSep}>/</span>
          <span style={s.topBarSub}>{activeNav?.label}</span>
        </div>

        {/* Page content */}
        <div style={s.content}>
          <div key={active}>
            {active === 'overview'  && <Overview api={api} setActive={setActive} />}
            {active === 'lecture'   && <CreateLecture api={api} />}
            {active === 'students'  && <Students api={api} />}
            {active === 'audit'     && <AuditLog api={api} />}
            {active === 'leave'     && <LeaveRequests api={api} />}
          </div>
        </div>
      </div>
    </div>
  )
}
