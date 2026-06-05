import { useState, useEffect, useCallback } from 'react';
import { api } from './services/api';
import type { StockItem, DispatchOrder, User } from './services/api';
import { Login } from './components/Login';
import { Dashboard } from './components/Dashboard';
import { StockManager } from './components/StockManager';
import { DispatchManager } from './components/DispatchManager';
import { ChallanViewer } from './components/ChallanViewer';

function App() {
  const [user, setUser] = useState<User | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Data States
  const [stock, setStock] = useState<StockItem[]>([]);
  const [dispatches, setDispatches] = useState<DispatchOrder[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [selectedChallan, setSelectedChallan] = useState<DispatchOrder | null>(null);

  // Fetch all stock and dispatches
  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const [stockData, dispatchData] = await Promise.all([
        api.getStock(),
        api.getDispatches()
      ]);
      setStock(stockData);
      setDispatches(dispatchData);
    } catch (err) {
      console.error('Error fetching inventory data:', err);
    } finally {
      setLoadingData(false);
    }
  }, [user]);

  // Auth Initialization: Check for token
  useEffect(() => {
    const initAuth = async () => {
      const token = api.getToken();
      if (token) {
        try {
          const res = await api.getCurrentUser();
          setUser(res.user);
        } catch (err) {
          console.warn('Session expired or invalid token');
          api.removeToken();
        }
      }
      setCheckingAuth(false);
    };
    initAuth();
  }, []);

  // Fetch data when user successfully logs in
  useEffect(() => {
    if (user) {
      fetchData();
      // Set up periodic sync (every 10 seconds for real-time godown coordination)
      const interval = setInterval(fetchData, 10000);
      return () => clearInterval(interval);
    }
  }, [user, fetchData]);

  const handleLoginSuccess = (loggedInUser: User) => {
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    api.removeToken();
    setUser(null);
    setStock([]);
    setDispatches([]);
    setActiveTab('dashboard');
  };

  if (checkingAuth) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--bg-main)', color: 'var(--text-muted)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: '40px', height: '40px', border: '3px solid var(--border-color)', borderTopColor: 'var(--color-primary)', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto 16px' }}></div>
          <p style={{ fontFamily: 'var(--font-heading)', fontWeight: 600 }}>Initializing Facility Software...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Login onLoginSuccess={handleLoginSuccess} />;
  }

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="sidebar-logo-icon">AS</div>
          <span className="sidebar-logo-text">Ashu Stock</span>
        </div>

        <nav style={{ flex: 1 }}>
          <ul className="nav-list">
            <li 
              className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => setActiveTab('dashboard')}
            >
              📊 Dashboard
            </li>
            <li 
              className={`nav-item ${activeTab === 'stock' ? 'active' : ''}`}
              onClick={() => setActiveTab('stock')}
            >
              📋 Stock Inventory
            </li>
            <li 
              className={`nav-item ${activeTab === 'dispatch' ? 'active' : ''}`}
              onClick={() => setActiveTab('dispatch')}
            >
              📦 Dispatch Registry
            </li>
          </ul>
        </nav>

        <div className="sidebar-footer">
          <div className="user-badge">
            <div className="user-avatar">
              {user.username.substring(0, 2).toUpperCase()}
            </div>
            <div className="user-info">
              <span className="user-name">{user.username}</span>
              <span className="user-role">{user.role} Access</span>
            </div>
          </div>
          <button onClick={handleLogout} className="logout-btn">
            🚪 Logout
          </button>
        </div>
      </aside>

      {/* Main Panel Content */}
      <main className="main-content">
        {loadingData && stock.length === 0 && (
          <div style={{ color: 'var(--text-muted)', fontSize: '14px', marginBottom: '16px' }}>
            Syncing data with Godown...
          </div>
        )}
        
        {activeTab === 'dashboard' && (
          <Dashboard 
            stock={stock} 
            dispatches={dispatches} 
            setActiveTab={setActiveTab} 
          />
        )}
        {activeTab === 'stock' && (
          <StockManager 
            stock={stock} 
            user={user} 
            refreshData={fetchData} 
          />
        )}
        {activeTab === 'dispatch' && (
          <DispatchManager 
            dispatches={dispatches} 
            stock={stock} 
            user={user} 
            refreshData={fetchData} 
            setSelectedChallan={setSelectedChallan}
          />
        )}
      </main>

      {/* Printable Delivery Challan Overlay */}
      {selectedChallan && (
        <ChallanViewer 
          order={selectedChallan} 
          onClose={() => setSelectedChallan(null)} 
        />
      )}
    </div>
  );
}

export default App;
