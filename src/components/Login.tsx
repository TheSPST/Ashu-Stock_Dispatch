import type { FC, FormEvent } from 'react';
import { useState } from 'react';
import type { User } from '../services/api';
import { api } from '../services/api';

interface LoginProps {
  onLoginSuccess: (user: User) => void;
}

export const Login: FC<LoginProps> = ({ onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Please fill in both fields');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await api.login(username, password);
      onLoginSuccess(response.user);
    } catch (err: any) {
      setError(err.message || 'Login failed. Please check credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = (role: 'admin' | 'guest') => {
    if (role === 'admin') {
      setUsername('admin');
      setPassword('admin123');
    } else {
      setUsername('guest');
      setPassword('guest123');
    }
  };

  return (
    <div className="login-wrapper">
      <div className="login-card">
        <div className="login-logo">AS</div>
        <h2 className="login-title">Ashu Stock & Dispatch</h2>
        <p className="login-subtitle">Local Inventory & Challan Management Facility</p>

        {error && (
          <div className="pill pill-danger" style={{ display: 'block', padding: '12px', borderRadius: '6px', marginBottom: '20px', textAlign: 'center', fontSize: '13px' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="username">Username</label>
            <input
              type="text"
              id="username"
              className="form-input"
              placeholder="Enter username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={loading}
              autoComplete="username"
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input
              type="password"
              id="password"
              className="form-input"
              placeholder="Enter password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              autoComplete="current-password"
            />
          </div>

          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        <div className="demo-credentials">
          <h5>Quick Demo Logins</h5>
          <p style={{ color: 'var(--text-muted)', marginBottom: '12px', fontSize: '11px' }}>
            Click to autofill local credentials for either role:
          </p>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => handleDemoLogin('admin')}
              className="btn btn-secondary btn-sm"
              style={{ flex: 1, padding: '8px', fontSize: '11px' }}
              disabled={loading}
            >
              Admin (Full Access)
            </button>
            <button
              onClick={() => handleDemoLogin('guest')}
              className="btn btn-secondary btn-sm"
              style={{ flex: 1, padding: '8px', fontSize: '11px' }}
              disabled={loading}
            >
              Guest (Read-Only)
            </button>
          </div>
          <div style={{ marginTop: '10px', fontSize: '10px', color: 'var(--text-muted)', display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div className="demo-credential-row">
              <span>Admin Username: <strong>admin</strong></span>
              <span>Pass: <strong>admin123</strong></span>
            </div>
            <div className="demo-credential-row">
              <span>Guest Username: <strong>guest</strong></span>
              <span>Pass: <strong>guest123</strong></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
