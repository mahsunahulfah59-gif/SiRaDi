
import React from 'react';
import { User, UserRole } from '../types';
import { Icons, SCHOOL_NAME } from '../constants';

interface LayoutProps {
  user: User;
  onLogout: () => void;
  children: React.ReactNode;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

const Layout: React.FC<LayoutProps> = ({ user, onLogout, children, activeTab, setActiveTab }) => {
  const menuItems = {
    [UserRole.ADMIN]: [
      { id: 'dashboard', label: 'Dashboard', icon: <Icons.Dashboard /> },
      { id: 'teachers', label: 'Data Guru', icon: <Icons.Users /> },
      { id: 'students', label: 'Data Siswa', icon: <Icons.Users /> },
      { id: 'subjects', label: 'Data Mapel/Ekskul', icon: <Icons.Book /> },
      { id: 'learnings', label: 'Data Pembelajaran', icon: <Icons.Settings /> },
      { id: 'reports', label: 'Cetak Rapor', icon: <Icons.FileText /> },
    ],
    [UserRole.TEACHER]: [
      { id: 'dashboard', label: 'Input Nilai', icon: <Icons.Upload /> },
      { id: 'preview', label: 'Preview Data', icon: <Icons.FileText /> },
    ],
    [UserRole.HOMEROOM]: [
      { id: 'dashboard', label: 'Dashboard', icon: <Icons.Dashboard /> },
      { id: 'attendance', label: 'Absensi', icon: <Icons.FileText /> },
      { id: 'academic', label: 'Nilai Siswa', icon: <Icons.Book /> },
      { id: 'extracurricular', label: 'Ekstrakurikuler', icon: <Icons.Book /> },
      { id: 'notes', label: 'Catatan Wali', icon: <Icons.Settings /> },
      { id: 'reports', label: 'Cetak Rapor', icon: <Icons.FileText /> },
    ],
    [UserRole.STUDENT]: [
      { id: 'dashboard', label: 'Nilai Saya', icon: <Icons.Dashboard /> },
      { id: 'assignments', label: 'Tugas', icon: <Icons.Book /> },
    ]
  };

  const currentMenu = menuItems[user.role] || [];

  return (
    <div className="flex h-screen bg-slate-50 overflow-hidden">
      <aside className="w-64 bg-white border-r border-slate-200 hidden md:flex flex-col">
        <div className="p-6 border-b border-slate-100">
          <h1 className="text-xl font-bold text-indigo-600 truncate">{SCHOOL_NAME}</h1>
          <p className="text-xs text-slate-400 mt-1">Sistem Rapor Digital</p>
        </div>
        
        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {currentMenu.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center space-x-3 px-4 py-2.5 rounded-lg transition-colors ${
                activeTab === item.id 
                  ? (user.role === UserRole.HOMEROOM ? 'bg-emerald-50 text-emerald-700 font-medium' : 'bg-indigo-50 text-indigo-700 font-medium') 
                  : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 border-t border-slate-100">
          <div className="bg-slate-50 rounded-xl p-3 mb-4">
            <p className="text-sm font-semibold text-slate-700 truncate">{user.name}</p>
            <p className="text-xs text-slate-500 uppercase tracking-wider">{user.role}</p>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center space-x-3 px-4 py-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
          >
            <Icons.LogOut />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-auto">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 sticky top-0 z-10 md:hidden">
          <h1 className="text-lg font-bold text-indigo-600">SiRaDi</h1>
          <button onClick={onLogout} className="text-rose-600">
            <Icons.LogOut />
          </button>
        </header>
        <div className="p-4 md:p-8 max-w-7xl mx-auto w-full">
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
