import type { FC } from 'react';
import type { StockItem, DispatchOrder } from '../services/api';

interface DashboardProps {
  stock: StockItem[];
  dispatches: DispatchOrder[];
  setActiveTab: (tab: string) => void;
}

export const Dashboard: FC<DashboardProps> = ({ stock, dispatches, setActiveTab }) => {
  // 1. Calculations
  const totalStockValue = stock.reduce((acc, item) => acc + (item.quantity * item.price_per_unit), 0);
  const totalStockItems = stock.reduce((acc, item) => acc + item.quantity, 0);
  
  const lowStockItems = stock.filter(item => item.quantity <= item.reorder_level);
  
  const activeDispatches = dispatches.filter(d => d.status === 'Pending' || d.status === 'Dispatched');

  // Formatting currency in Indian Style (INR)
  const formatIndianCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(value);
  };

  // Group stock value by Godown
  const godownStats = stock.reduce((acc: { [key: string]: number }, item) => {
    const value = item.quantity * item.price_per_unit;
    acc[item.godown] = (acc[item.godown] || 0) + value;
    return acc;
  }, {});

  const maxGodownValue = Math.max(...Object.values(godownStats), 1);

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1>Facility Dashboard</h1>
          <p>Real-time overview of stocks, godowns, and active dispatch orders</p>
        </div>
      </div>

      {lowStockItems.length > 0 && (
        <div className="alert-banner">
          <div className="alert-banner-text">
            <strong>⚠️ Low Stock Alert:</strong> There are {lowStockItems.length} items currently running below their reorder level. Please check and restock.
          </div>
          <button className="alert-banner-btn" onClick={() => setActiveTab('stock')}>
            View Low Stock
          </button>
        </div>
      )}

      {/* Metrics Grid */}
      <div className="metrics-grid">
        <div className="metric-card info">
          <div className="metric-title">Total Stock Value</div>
          <div className="metric-value">{formatIndianCurrency(totalStockValue)}</div>
          <div className="metric-desc">Value based on current godown inventory</div>
        </div>

        <div className="metric-card success">
          <div className="metric-title">Total Stock Quantity</div>
          <div className="metric-value">{totalStockItems.toLocaleString()}</div>
          <div className="metric-desc">Total units of all stock items in godowns</div>
        </div>

        <div className="metric-card warning">
          <div className="metric-title">Active Dispatches</div>
          <div className="metric-value">{activeDispatches.length}</div>
          <div className="metric-desc">Orders pending or currently in transit</div>
        </div>

        <div className="metric-card danger">
          <div className="metric-title">Low Stock Items</div>
          <div className="metric-value">{lowStockItems.length}</div>
          <div className="metric-desc">Items at or below set reorder level</div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '24px' }}>
        {/* Left Side: Recent Dispatches */}
        <div className="card">
          <h3 className="card-title">
            <span>Recent Dispatch Orders</span>
            <button className="btn btn-secondary btn-sm" onClick={() => setActiveTab('dispatch')}>
              View All
            </button>
          </h3>
          {dispatches.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '30px' }}>
              No dispatch orders found. Create one from the Dispatch tab.
            </p>
          ) : (
            <div className="table-wrapper">
              <table className="app-table">
                <thead>
                  <tr>
                    <th>Challan No.</th>
                    <th>Customer Name</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {dispatches.slice(0, 5).map(dispatch => (
                    <tr key={dispatch.id}>
                      <td>
                        <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{dispatch.challan_number}</span>
                      </td>
                      <td>{dispatch.customer_name}</td>
                      <td>{dispatch.date}</td>
                      <td>
                        <span className={`pill ${
                          dispatch.status === 'Delivered' ? 'pill-success' :
                          dispatch.status === 'Dispatched' ? 'pill-info' :
                          dispatch.status === 'Cancelled' ? 'pill-danger' : 'pill-warning'
                        }`}>
                          {dispatch.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Side: Godown Stock Distribution (Custom CSS Bar Graph) */}
        <div className="card">
          <h3 className="card-title">Godown Valuation</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '13px', marginBottom: '20px' }}>
            Distribution of stock values across Indian Godown facilities:
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {Object.keys(godownStats).length === 0 ? (
              <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '20px' }}>
                No inventory in godowns.
              </p>
            ) : (
              Object.entries(godownStats).map(([godown, value]) => {
                const percentage = (value / maxGodownValue) * 100;
                return (
                  <div key={godown}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', marginBottom: '6px' }}>
                      <span style={{ fontWeight: 600 }}>{godown}</span>
                      <span style={{ color: 'var(--color-primary)' }}>{formatIndianCurrency(value)}</span>
                    </div>
                    <div style={{ width: '100%', height: '8px', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ 
                        width: `${percentage}%`, 
                        height: '100%', 
                        background: 'linear-gradient(90deg, var(--color-primary), #f59e0b)',
                        borderRadius: '4px',
                        transition: 'width 0.8s ease-out'
                      }}></div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Row: Low Stock List Detail */}
      {lowStockItems.length > 0 && (
        <div className="card" style={{ marginTop: '24px' }}>
          <h3 className="card-title">Low Stock Alert List</h3>
          <div className="table-wrapper">
            <table className="app-table">
              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>SKU</th>
                  <th>Godown Location</th>
                  <th>Available Quantity</th>
                  <th>Reorder Level</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {lowStockItems.map(item => (
                  <tr key={item.id}>
                    <td>
                      <div className="item-thumb-container">
                        {item.image_path ? (
                          <img src={item.image_path} alt={item.name} className="item-thumb" />
                        ) : (
                          <div className="item-thumb-placeholder">No Image</div>
                        )}
                        <span style={{ fontWeight: 600 }}>{item.name}</span>
                      </div>
                    </td>
                    <td><span style={{ fontFamily: 'monospace' }}>{item.sku}</span></td>
                    <td>{item.godown}</td>
                    <td style={{ color: 'var(--color-danger)', fontWeight: 600 }}>
                      {item.quantity} {item.unit}
                    </td>
                    <td>{item.reorder_level} {item.unit}</td>
                    <td>
                      <span className="pill pill-danger">
                        {item.quantity === 0 ? 'Out of Stock' : 'Low Stock'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
