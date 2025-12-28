
import React, { useState, useEffect } from 'react';
import { User, UserRole } from './types';
import Layout from './components/Layout';
import AdminDashboard from './components/AdminDashboard';
import TeacherDashboard from './components/TeacherDashboard';
import StudentDashboard from './components/StudentDashboard';
import HomeroomDashboard from './components/HomeroomDashboard';
import { db } from './services/mockDb';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loginRole, setLoginRole] = useState<UserRole>(UserRole.STUDENT);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    db.init();
    const savedUser = localStorage.getItem('siradi_auth');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    const authenticatedUser = db.authenticate(username, password, loginRole);
    
    if (authenticatedUser) {
      // Map Student type to User type for the session if needed
      const userSession: User = 'nis' in authenticatedUser ? {
        id: authenticatedUser.id,
        username: authenticatedUser.nis,
        name: authenticatedUser.name,
        role: UserRole.STUDENT,
        className: authenticatedUser.className
      } : authenticatedUser;

      setUser(userSession);
      setActiveTab('dashboard');
      localStorage.setItem('siradi_auth', JSON.stringify(userSession));
    } else {
      setError('Username atau Kata Sandi salah!');
    }
  };

  const handleLogout = () => {
    setUser(null);
    setUsername('');
    setPassword('');
    localStorage.removeItem('siradi_auth');
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-4">
        <div className="max-w-md w-full">
          <div className="text-center mb-10">
            <h1 className="text-4xl font-black text-indigo-600 tracking-tight">SiRaDi</h1>
            <p className="text-slate-500 mt-2">Sistem Informasi Rapor Digital</p>
          </div>

          <div className="bg-white rounded-3xl shadow-xl shadow-indigo-100/50 p-8 border border-slate-100">
            <form onSubmit={handleLogin} className="space-y-6">
              <div>
                <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 text-center">Login Sebagai</label>
                <div className="grid grid-cols-2 gap-2">
                  {[UserRole.ADMIN, UserRole.TEACHER, UserRole.HOMEROOM, UserRole.STUDENT].map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        setLoginRole(role);
                        setError('');
                      }}
                      className={`py-2.5 text-xs font-bold rounded-lg transition-all ${
                        loginRole === role 
                          ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
                          : 'bg-slate-50 text-slate-500 hover:bg-slate-100'
                      }`}
                    >
                      {role === UserRole.STUDENT ? 'Siswa/Ortu' : 
                       role === UserRole.TEACHER ? 'Guru Mapel' : 
                       role === UserRole.HOMEROOM ? 'Wali Kelas' : 'Admin'}
                    </button>
                  ))}
                </div>
              </div>

              {error && (
                <div className="p-3 bg-rose-50 border border-rose-100 text-rose-600 text-sm rounded-xl text-center font-medium animate-in fade-in zoom-in-95">
                  {error}
                </div>
              )}

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    {loginRole === UserRole.STUDENT ? 'NIS' : 'Username'}
                  </label>
                  <input
                    type="text"
                    required
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                    placeholder={loginRole === UserRole.STUDENT ? "Masukkan NIS" : "Masukkan username"}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Kata Sandi</label>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all"
                    placeholder="••••••••"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="w-full bg-indigo-600 text-white py-4 rounded-xl font-bold hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
                >
                  Masuk ke Sistem
                </button>
              </div>
            </form>
          </div>
          <p className="text-center text-slate-400 text-sm mt-8">
            &copy; 2023 - Digital Education Solutions
          </p>
        </div>
      </div>
    );
  }

  return (
    <Layout user={user} onLogout={handleLogout} activeTab={activeTab} setActiveTab={setActiveTab}>
      {user.role === UserRole.ADMIN && <AdminDashboard activeTab={activeTab} />}
      {user.role === UserRole.TEACHER && <TeacherDashboard user={user} activeTab={activeTab} />}
      {user.role === UserRole.HOMEROOM && <HomeroomDashboard user={user} activeTab={activeTab} setActiveTab={setActiveTab} />}
      {user.role === UserRole.STUDENT && <StudentDashboard user={user} activeTab={activeTab} />}
    </Layout>
  );
};

export default App;
