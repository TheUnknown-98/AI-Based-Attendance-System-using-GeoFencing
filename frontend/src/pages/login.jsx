import { useState } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { useTheme } from '../ThemeContext'

export default function Login() {
  const { theme } = useTheme()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [focusedField, setFocusedField] = useState(null)
  const navigate = useNavigate()

  async function handleLogin() {
    setLoading(true)
    setError('')
    try {
      const form = new FormData()
      form.append('username', username)
      form.append('password', password)
      const res = await axios.post('/api/auth/login', form)
      localStorage.setItem('token', res.data.access_token)
      localStorage.setItem('is_hod', res.data.is_hod ? 'true' : 'false')
      localStorage.setItem('teacher_name', res.data.teacher_name)
      if (res.data.is_hod) {
        navigate('/hod')
      } else {
        navigate('/dashboard')
      }
    } catch {
      setError('Invalid username or password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const isDark = theme.dark

  const styles = {
    page: {
      minHeight: '100vh',
      display: 'flex',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      background: isDark ? '#1a1a2e' : '#f3f2f1',
      transition: 'background 0.3s ease',
    },
    leftPanel: {
      width: '45%',
      background: isDark
        ? 'linear-gradient(160deg, #16213e 0%, #0f3460 100%)'
        : 'linear-gradient(160deg, #2563eb 0%, #1d4ed8 100%)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      padding: '48px',
      position: 'relative',
      overflow: 'hidden',
    },
    leftPanelAccent: {
      position: 'absolute',
      top: '-80px',
      right: '-80px',
      width: '320px',
      height: '320px',
      borderRadius: '50%',
      background: 'rgba(255,255,255,0.05)',
      pointerEvents: 'none',
    },
    leftPanelAccent2: {
      position: 'absolute',
      bottom: '-60px',
      left: '-60px',
      width: '240px',
      height: '240px',
      borderRadius: '50%',
      background: 'rgba(255,255,255,0.04)',
      pointerEvents: 'none',
    },
    brandRow: {
      display: 'flex',
      alignItems: 'center',
      gap: '12px',
      zIndex: 1,
    },
    logoBox: {
      width: '40px',
      height: '40px',
      borderRadius: '8px',
      overflow: 'hidden',
      background: 'rgba(255,255,255,0.15)',
      flexShrink: 0,
    },
    brandName: {
      color: '#fff',
      fontSize: '16px',
      fontWeight: '600',
      letterSpacing: '-0.2px',
    },
    heroSection: {
      zIndex: 1,
    },
    heroTitle: {
      color: '#fff',
      fontSize: '32px',
      fontWeight: '700',
      lineHeight: '1.2',
      marginBottom: '16px',
      letterSpacing: '-0.5px',
    },
    heroSubtitle: {
      color: 'rgba(255,255,255,0.65)',
      fontSize: '15px',
      lineHeight: '1.6',
      maxWidth: '320px',
    },
    featureList: {
      zIndex: 1,
    },
    featureItem: {
      display: 'flex',
      alignItems: 'center',
      gap: '10px',
      marginBottom: '12px',
    },
    featureDot: {
      width: '6px',
      height: '6px',
      borderRadius: '50%',
      background: 'rgba(255,255,255,0.5)',
      flexShrink: 0,
    },
    featureText: {
      color: 'rgba(255,255,255,0.6)',
      fontSize: '13px',
    },
    rightPanel: {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '48px',
    },
    formContainer: {
      width: '100%',
      maxWidth: '380px',
    },
    formHeader: {
      marginBottom: '32px',
    },
    formTitle: {
      fontSize: '24px',
      fontWeight: '700',
      color: isDark ? '#ffffff' : '#1a1a2e',
      letterSpacing: '-0.4px',
      marginBottom: '6px',
    },
    formSubtitle: {
      fontSize: '14px',
      color: isDark ? '#8b9ab0' : '#605e5c',
    },
    fieldGroup: {
      marginBottom: '20px',
    },
    label: {
      display: 'block',
      fontSize: '13px',
      fontWeight: '600',
      color: isDark ? '#8b9ab0' : '#605e5c',
      marginBottom: '6px',
      letterSpacing: '0.1px',
    },
    inputWrapper: {
      position: 'relative',
    },
    input: (field) => ({
      width: '100%',
      padding: '10px 14px',
      fontSize: '14px',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      background: isDark ? '#16213e' : '#ffffff',
      border: focusedField === field
        ? '2px solid #2563eb'
        : isDark ? '1px solid #2a3a5c' : '1px solid #e0e0e0',
      borderRadius: '4px',
      color: isDark ? '#e8edf5' : '#1a1a2e',
      outline: 'none',
      boxSizing: 'border-box',
      transition: 'border 0.15s ease',
      paddingLeft: focusedField === field ? '13px' : '14px',
    }),
    errorBox: {
      background: isDark ? 'rgba(239,68,68,0.1)' : '#fef2f2',
      border: isDark ? '1px solid rgba(239,68,68,0.25)' : '1px solid #fecaca',
      borderLeft: '3px solid #ef4444',
      borderRadius: '4px',
      padding: '10px 14px',
      color: isDark ? '#fca5a5' : '#dc2626',
      fontSize: '13px',
      marginBottom: '20px',
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
    },
    submitBtn: {
      width: '100%',
      padding: '11px 20px',
      background: loading ? (isDark ? '#1e3a6e' : '#93c5fd') : '#2563eb',
      border: 'none',
      borderRadius: '4px',
      color: '#fff',
      fontSize: '14px',
      fontWeight: '600',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      cursor: loading ? 'not-allowed' : 'pointer',
      transition: 'background 0.15s ease',
      letterSpacing: '0.1px',
    },
    divider: {
      borderTop: isDark ? '1px solid #1e2d4a' : '1px solid #edebe9',
      margin: '28px 0',
    },
    footer: {
      textAlign: 'center',
      fontSize: '12px',
      color: isDark ? '#3d5070' : '#a19f9d',
      lineHeight: '1.6',
    },
  }

  // Hide left panel on very small screens via a simple check
  return (
    <div style={styles.page}>
      {/* Left branding panel */}
      <div style={styles.leftPanel}>
        <div style={styles.leftPanelAccent} />
        <div style={styles.leftPanelAccent2} />

        {/* Brand */}
        <div style={styles.brandRow}>
          <div style={styles.logoBox}>
            <img src="/kalsekar_logo.png" alt="Kalsekar"
              style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
          </div>
          <span style={styles.brandName}>A.R. Kalsekar Polytechnic</span>
        </div>

        {/* Hero */}
        <div style={styles.heroSection}>
          <div style={styles.heroTitle}>
            AI-Powered<br />Attendance System
          </div>
          <div style={styles.heroSubtitle}>
            Secure, real-time attendance management with multi-factor verification and GPS geofencing.
          </div>
        </div>

        {/* Features */}
        <div style={styles.featureList}>
          {[
            'HMAC-SHA256 device fingerprinting',
            '3-tier GPS geofencing',
            'IP geolocation cross-verification',
            'Real-time audit logging',
          ].map((f, i) => (
            <div key={i} style={styles.featureItem}>
              <div style={styles.featureDot} />
              <span style={styles.featureText}>{f}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Right form panel */}
      <div style={styles.rightPanel}>
        <div style={styles.formContainer}>
          <div style={styles.formHeader}>
            <div style={styles.formTitle}>Sign in</div>
            <div style={styles.formSubtitle}>Use your Kalsekar institutional account</div>
          </div>

          {/* Username */}
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Email address</label>
            <div style={styles.inputWrapper}>
              <input
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="teacher@kalsekar.edu"
                style={styles.input('username')}
                onFocus={() => setFocusedField('username')}
                onBlur={() => setFocusedField(null)}
              />
            </div>
          </div>

          {/* Password */}
          <div style={styles.fieldGroup}>
            <label style={styles.label}>Password</label>
            <div style={styles.inputWrapper}>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Enter your password"
                onKeyDown={e => e.key === 'Enter' && handleLogin()}
                style={styles.input('password')}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <div style={styles.errorBox}>
              <span style={{ fontSize: '15px', lineHeight: 1 }}>!</span>
              {error}
            </div>
          )}

          {/* Submit */}
          <button
            onClick={handleLogin}
            disabled={loading}
            style={styles.submitBtn}
            onMouseEnter={e => { if (!loading) e.currentTarget.style.background = '#1d4ed8' }}
            onMouseLeave={e => { if (!loading) e.currentTarget.style.background = '#2563eb' }}
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>

          <div style={styles.divider} />

          <div style={styles.footer}>
            New Panvel, Maharashtra, India<br />
            Academic Year 2024–25
          </div>
        </div>
      </div>
    </div>
  )
}
