import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import Navbar          from '../components/Navbar';
import RegisterParking from '../components/admin/RegisterParking';
import ManageSpaces    from '../components/admin/ManageSpaces';
import Reports         from '../components/admin/Reports';
import AvailableSpaces from '../components/attendant/AvailableSpaces';
import CarEntry        from '../components/attendant/CarEntry';
import CarExit         from '../components/attendant/CarExit';

const ADMIN_TABS = [
  { id: 'register', label: 'Register Parking', icon: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
    </svg>
  )},
  { id: 'manage', label: 'Manage Spaces', icon: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
    </svg>
  )},
  { id: 'spaces', label: 'Available Spaces', icon: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  )},
  { id: 'entry', label: 'Car Entry', icon: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
    </svg>
  )},
  { id: 'exit', label: 'Car Exit', icon: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
  )},
  { id: 'reports', label: 'Reports', icon: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
  )},
];

const ATTENDANT_TABS = [
  { id: 'spaces', label: 'Available Spaces', icon: (
    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
    </svg>
  )},
];

export default function Dashboard() {
  const { user, isAdmin } = useAuth();
  const tabs = isAdmin ? ADMIN_TABS : ATTENDANT_TABS;
  const [activeTab, setActiveTab] = useState(tabs[0].id);

  const renderContent = () => {
    switch (activeTab) {
      case 'register': return <RegisterParking />;
      case 'manage':   return <ManageSpaces />;
      case 'spaces':   return <AvailableSpaces />;
      case 'entry':    return <CarEntry />;
      case 'exit':     return <CarExit />;
      case 'reports':  return <Reports />;
      default:         return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {/* Welcome Banner */}
        <div className={`rounded-2xl p-5 mb-6 flex items-center gap-4 ${isAdmin ? 'bg-purple-600' : 'bg-green-600'} text-white`}>
          <div className="w-12 h-12 bg-white bg-opacity-20 rounded-xl flex items-center justify-center text-2xl select-none">
            {isAdmin ? '👑' : '🎫'}
          </div>
          <div>
            <h1 className="text-xl font-bold">
              Welcome, {user?.firstName} {user?.lastName}
            </h1>
            <p className="text-sm opacity-80 mt-0.5">
              {isAdmin
                ? 'Administrator — Manage parking spaces, view reports and monitor activity.'
                : 'Attendant — View available parking spaces and their details.'}
            </p>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="bg-white rounded-2xl shadow-sm mb-5 overflow-hidden">
          <div className="flex border-b border-gray-100 overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-4 text-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === tab.id
                    ? `border-b-2 ${isAdmin ? 'border-purple-600 text-purple-700 bg-purple-50' : 'border-green-600 text-green-700 bg-green-50'}`
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Content Panel */}
        <div className="bg-white rounded-2xl shadow-sm p-6 min-h-64">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
