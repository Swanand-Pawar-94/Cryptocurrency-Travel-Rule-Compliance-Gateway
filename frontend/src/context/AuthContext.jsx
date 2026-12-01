import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { endpoints } from '../services/api'

export const AuthContext = createContext(null)
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [ready, setReady] = useState(false)
  const [sessionExpired, setSessionExpired] = useState(false)

  const logout = useCallback(() => {
    sessionStorage.removeItem('gateway_token')
    setUser(null)
  }, [])

  const refreshUser = useCallback(async () => {
    if (!sessionStorage.getItem('gateway_token')) { setReady(true); return null }
    try { const { data } = await endpoints.me(); setUser(data); return data }
    catch { logout(); return null }
    finally { setReady(true) }
  }, [logout])

  const login = useCallback(async (email, password) => {
    const { data } = await endpoints.login({ email, password })
    sessionStorage.setItem('gateway_token', data.access_token)
    setSessionExpired(false)
    return refreshUser()
  }, [refreshUser])

  useEffect(() => {
    refreshUser()
    const onExpired = () => { logout(); setSessionExpired(true) }
    window.addEventListener('gateway:session-expired', onExpired)
    return () => window.removeEventListener('gateway:session-expired', onExpired)
  }, [refreshUser, logout])

  return <AuthContext.Provider value={{ user, ready, login, logout, sessionExpired, clearSessionExpired: () => setSessionExpired(false), refreshUser }}>{children}</AuthContext.Provider>
}
export function useAuth() { return useContext(AuthContext) }
