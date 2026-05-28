import React, { createContext, useContext, useState, useCallback } from 'react';

const ToastContext = createContext(null);

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message, type = 'success', duration = 4000) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), duration);
  }, []);

  const remove = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = {
    success: (msg, duration)  => addToast(msg, 'success', duration),
    error:   (msg, duration)  => addToast(msg, 'error',   duration),
    info:    (msg, duration)  => addToast(msg, 'info',    duration),
    warning: (msg, duration)  => addToast(msg, 'warning', duration),
  };

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <ToastContainer toasts={toasts} onRemove={remove} />
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);

// ─── Toast UI ─────────────────────────────────────────────────────────────────
const STYLES = {
  success: { bar: 'bg-green-500',  icon: '✓', bg: 'bg-white border-l-4 border-green-500', text: 'text-gray-800' },
  error:   { bar: 'bg-red-500',    icon: '✕', bg: 'bg-white border-l-4 border-red-500',   text: 'text-gray-800' },
  info:    { bar: 'bg-blue-500',   icon: 'ℹ', bg: 'bg-white border-l-4 border-blue-500',  text: 'text-gray-800' },
  warning: { bar: 'bg-amber-500',  icon: '⚠', bg: 'bg-white border-l-4 border-amber-500', text: 'text-gray-800' },
};

const ICON_COLORS = {
  success: 'text-green-500', error: 'text-red-500', info: 'text-blue-500', warning: 'text-amber-500',
};

function ToastContainer({ toasts, onRemove }) {
  if (!toasts.length) return null;
  return (
    <div className="fixed top-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full">
      {toasts.map((t) => {
        const s = STYLES[t.type] || STYLES.info;
        return (
          <div key={t.id}
            className={`${s.bg} rounded-xl shadow-lg px-4 py-3 flex items-start gap-3 animate-slide-in`}
            style={{ animation: 'slideIn 0.3s ease' }}>
            <span className={`text-lg font-bold flex-shrink-0 mt-0.5 ${ICON_COLORS[t.type]}`}>{s.icon}</span>
            <p className={`text-sm flex-1 leading-snug ${s.text}`}>{t.message}</p>
            <button onClick={() => onRemove(t.id)} className="text-gray-400 hover:text-gray-600 flex-shrink-0 ml-1 text-lg leading-none">×</button>
          </div>
        );
      })}
      <style>{`
        @keyframes slideIn {
          from { opacity: 0; transform: translateX(100%); }
          to   { opacity: 1; transform: translateX(0); }
        }
      `}</style>
    </div>
  );
}
