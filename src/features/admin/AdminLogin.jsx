import { useState } from 'react';
import { LockKeyhole, LogIn } from 'lucide-react';
import { authenticateAdmin } from './adminAuth.js';

export default function AdminLogin({ onLogin }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!authenticateAdmin(username, password)) {
      setError('Tên đăng nhập hoặc mật khẩu không đúng.');
      return;
    }
    setError('');
    onLogin();
  };

  return (
    <section className="w-full max-w-md self-center mx-4 my-8 bg-white rounded-2xl shadow-xl border border-stone-200 overflow-hidden">
      <div className="bg-[#114B38] px-6 py-7 text-white">
        <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center mb-4">
          <LockKeyhole className="w-6 h-6" />
        </div>
        <h1 className="text-xl font-bold">Đăng nhập Admin</h1>
        <p className="text-sm text-emerald-100 mt-1">Trung tâm điều hành Smart E-Mobility</p>
      </div>

      <form onSubmit={handleSubmit} className="p-6 space-y-4">
        <div>
          <label htmlFor="admin-username" className="block text-xs font-semibold text-stone-700 mb-1.5">
            Tên đăng nhập
          </label>
          <input
            id="admin-username"
            autoComplete="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            required
          />
        </div>

        <div>
          <label htmlFor="admin-password" className="block text-xs font-semibold text-stone-700 mb-1.5">
            Mật khẩu
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full px-3 py-2.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-emerald-700"
            required
          />
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#114B38] hover:bg-[#0D3B2C] text-white font-semibold transition"
        >
          <LogIn className="w-4 h-4" />
          Đăng nhập
        </button>
      </form>
    </section>
  );
}
