import { createContext, useCallback, useContext, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'

export const ToastContext = createContext(() => {})
const icons = { success: CheckCircle2, error: AlertCircle, info: Info }
export function ToastProvider({ children }) {
  const [items, setItems] = useState([])
  const toast = useCallback((message, type = 'info') => {
    const id = crypto.randomUUID()
    setItems((all) => [...all, { id, message, type }])
    window.setTimeout(() => setItems((all) => all.filter((item) => item.id !== id)), 4200)
  }, [])
  return <ToastContext.Provider value={toast}>{children}<div className="toast-stack" aria-live="polite">{items.map((item) => { const Icon = icons[item.type] || Info; return <motion.div key={item.id} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className={`toast toast-${item.type}`}><Icon size={18}/><span>{item.message}</span><button aria-label="Dismiss notification" onClick={() => setItems((all) => all.filter((x) => x.id !== item.id))}><X size={15}/></button></motion.div> })}</div></ToastContext.Provider>
}
export function useToast() { return useContext(ToastContext) }
