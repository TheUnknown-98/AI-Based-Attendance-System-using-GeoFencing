import { createContext, useContext, useState, useEffect } from 'react'

const ThemeContext = createContext()

export function ThemeProvider({ children }) {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('kalsekar-theme')
    return saved ? saved === 'dark' : true
  })

  function toggle() {
    setDark(d => {
      localStorage.setItem('kalsekar-theme', !d ? 'dark' : 'light')
      return !d
    })
  }

  const theme = dark ? {
    dark: true,
    bg:           'linear-gradient(135deg, #0F172A 0%, #1E293B 50%, #0F172A 100%)',
    bgSolid:      '#0F172A',
    sidebar:      'rgba(255,255,255,0.04)',
    sidebarBorder:'rgba(255,255,255,0.08)',
    card:         'rgba(255,255,255,0.05)',
    cardHover:    'rgba(255,255,255,0.09)',
    border:       'rgba(255,255,255,0.08)',
    borderHover:  'rgba(255,255,255,0.15)',
    text:         '#F1F5F9',
    textSub:      '#94A3B8',
    textMuted:    '#475569',
    textFaint:    '#334155',
    input:        'rgba(255,255,255,0.06)',
    inputBorder:  'rgba(255,255,255,0.1)',
    rowAlt:       'rgba(255,255,255,0.01)',
    rowHover:     'rgba(255,255,255,0.04)',
    optionBg:     '#1E293B',
    navActive:    'linear-gradient(135deg, rgba(37,99,235,0.2), rgba(124,58,237,0.15))',
    navActiveBorder: 'rgba(37,99,235,0.4)',
    clockBg:      'rgba(255,255,255,0.04)',
    userBg:       'rgba(255,255,255,0.04)',
    stripBg:      'rgba(255,255,255,0.03)',
    stripBorder:  'rgba(255,255,255,0.06)',
  } : {
    dark: false,
    bg:           'linear-gradient(135deg, #E2E8F0 0%, #F1F5F9 50%, #E2E8F0 100%)',
    bgSolid:      '#F1F5F9',
    sidebar:      'rgba(255,255,255,0.85)',
    sidebarBorder:'rgba(0,0,0,0.08)',
    card:         'rgba(255,255,255,0.85)',
    cardHover:    'rgba(255,255,255,0.98)',
    border:       'rgba(0,0,0,0.08)',
    borderHover:  'rgba(0,0,0,0.15)',
    text:         '#0F172A',
    textSub:      '#334155',
    textMuted:    '#64748B',
    textFaint:    '#94A3B8',
    input:        'rgba(0,0,0,0.04)',
    inputBorder:  'rgba(0,0,0,0.1)',
    rowAlt:       'rgba(0,0,0,0.01)',
    rowHover:     'rgba(0,0,0,0.03)',
    optionBg:     '#F1F5F9',
    navActive:    'linear-gradient(135deg, rgba(37,99,235,0.12), rgba(124,58,237,0.08))',
    navActiveBorder: 'rgba(37,99,235,0.3)',
    clockBg:      'rgba(0,0,0,0.04)',
    userBg:       'rgba(0,0,0,0.04)',
    stripBg:      'rgba(0,0,0,0.02)',
    stripBorder:  'rgba(0,0,0,0.06)',
  }

  return (
    <ThemeContext.Provider value={{ theme, toggle }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  return useContext(ThemeContext)
}