import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Navbar() {
  const { user, isAdmin, logout } = useAuth();
  const toast    = useToast();
  const navigate = useNavigate();

  const handleLogout = () => {
    toast.info(`${user?.firstName} ${user?.lastName} has been logged out.`);
    setTimeout(() => { logout(); navigate('/login'); }, 800);
  };

  return (
    <nav className="bg-blue-900 text-white px-6 py-4 flex items-center justify-between shadow-lg">
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 bg-blue-600 rounded-xl flex items-center justify-center font-bold text-base select-none">
          P
        </div>
        <div>
          <span className="text-lg font-bold tracking-tight">ParkMS</span>
          <span className="hidden sm:inline text-blue-300 text-xs ml-2">Parking Management System</span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="hidden sm:flex flex-col items-end">
          <span className="text-sm font-medium">
            {user?.firstName} {user?.lastName}
          </span>
          <span className={`text-xs px-2 py-0.5 rounded-full font-medium mt-0.5 ${
            isAdmin ? 'bg-purple-700 text-purple-100' : 'bg-green-700 text-green-100'
          }`}>
            {user?.role}
          </span>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 bg-blue-700 hover:bg-blue-600 px-4 py-2 rounded-xl text-sm font-medium transition"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          Sign Out
        </button>
      </div>
    </nav>
  );
}
