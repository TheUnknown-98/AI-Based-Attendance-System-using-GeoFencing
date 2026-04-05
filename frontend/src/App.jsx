import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider } from './ThemeContext'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import HodDashboard from './pages/HodDashboard'

function PrivateRoute({ children }) {
  return localStorage.getItem('token') ? children : <Navigate to="/login" />
}

function HodRoute({ children }) {
  if (!localStorage.getItem('token')) return <Navigate to="/login" />
  if (localStorage.getItem('is_hod') !== 'true') return <Navigate to="/dashboard" />
  return children
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
          <Route path="/hod" element={<HodRoute><HodDashboard /></HodRoute>} />
          <Route path="*" element={<Navigate to="/dashboard" />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  )
}