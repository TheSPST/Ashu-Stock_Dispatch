import type { FC, FormEvent } from 'react';
import { useState } from 'react';
import type { DispatchOrder, StockItem, User } from '../services/api';
import { api } from '../services/api';

interface DispatchManagerProps {
  dispatches: DispatchOrder[];
  stock: StockItem[];
  user: User;
  refreshData: () => Promise<void>;
  setSelectedChallan: (challan: DispatchOrder | null) => void;
}

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat', 
  'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh', 'Maharashtra', 
  'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 
  'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal', 
  'Delhi', 'Jammu & Kashmir', 'Ladakh', 'Puducherry', 'Chandigarh'
];

const TRANSPORTERS = [
  'Blue Dart Express',
  'DTDC Logistics',
  'Delhivery',
  'India Post (Speed Post)',
  'Professional Couriers',
  'Local Cargo Tempo/Trolley',
  'Self Pickup / Hand Delivery'
];

export const DispatchManager: FC<DispatchManagerProps> = ({
  dispatches,
  stock,
  user,
  refreshData,
  setSelectedChallan
}) => {
  const isAdmin = user.role === 'admin';

  // Search/Filter state
  const [search, setSearch] = useState('');
  
  // Modal state for dispatch creation
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Form fields
  const [customerName, setCustomerName] = useState('');
  const [customerGstin, setCustomerGstin] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [state, setState] = useState('Delhi');
  const [transporterName, setTransporterName] = useState('Blue Dart Express');
  const [lrNumber, setLrNumber] = useState('');

  // Selected items inside the dispatch order
  const [dispatchItems, setDispatchItems] = useState<{ stock_item_id: number; quantity: number }[]>([
    { stock_item_id: 0, quantity: 1 }
  ]);

  const handleOpenAddModal = () => {
    setCustomerName('');
    setCustomerGstin('');
    setDeliveryAddress('');
    setState('Delhi');
    setTransporterName('Blue Dart Express');
    setLrNumber('');
    setDispatchItems([{ stock_item_id: 0, quantity: 1 }]);
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleAddItemRow = () => {
    setDispatchItems([...dispatchItems, { stock_item_id: 0, quantity: 1 }]);
  };

  const handleRemoveItemRow = (index: number) => {
    const list = [...dispatchItems];
    list.splice(index, 1);
    setDispatchItems(list);
  };

  const handleItemChange = (index: number, itemId: number) => {
    const list = [...dispatchItems];
    list[index].stock_item_id = itemId;
    // Set default quantity 1 or verify available
    setDispatchItems(list);
  };

  const handleQuantityChange = (index: number, val: number) => {
    const list = [...dispatchItems];
    list[index].quantity = val;
    setDispatchItems(list);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!customerName || !deliveryAddress || !state || !transporterName) {
      setFormError('Please fill in all required customer & transport details');
      return;
    }

    // Verify item selections
    const itemsToSubmit = [];
    for (let i = 0; i < dispatchItems.length; i++) {
      const row = dispatchItems[i];
      if (row.stock_item_id === 0) {
        setFormError(`Please select a valid product on row ${i + 1}`);
        return;
      }
      if (row.quantity <= 0) {
        setFormError(`Quantity on row ${i + 1} must be greater than 0`);
        return;
      }
      // Check local stock level before hitting backend
      const stockItem = stock.find(s => s.id === row.stock_item_id);
      if (!stockItem) {
        setFormError(`Invalid product on row ${i + 1}`);
        return;
      }
      if (stockItem.quantity < row.quantity) {
        setFormError(`Insufficient stock for "${stockItem.name}" on row ${i + 1}. Available: ${stockItem.quantity} ${stockItem.unit}`);
        return;
      }

      itemsToSubmit.push({
        stock_item_id: row.stock_item_id,
        quantity: row.quantity
      });
    }

    if (itemsToSubmit.length === 0) {
      setFormError('Please add at least one item to dispatch');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    const payload = {
      customer_name: customerName,
      customer_gstin: customerGstin.trim(),
      delivery_address: deliveryAddress,
      state,
      transporter_name: transporterName,
      lr_number: lrNumber.trim(),
      items: itemsToSubmit
    };

    try {
      await api.createDispatch(payload);
      await refreshData();
      setIsModalOpen(false);
    } catch (err: any) {
      setFormError(err.message || 'Failed to create dispatch order');
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (id: number, newStatus: DispatchOrder['status']) => {
    try {
      await api.updateDispatchStatus(id, newStatus);
      await refreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to update dispatch status');
    }
  };

  const filteredDispatches = dispatches.filter(d => {
    const searchLower = search.toLowerCase();
    return (
      d.challan_number.toLowerCase().includes(searchLower) ||
      d.customer_name.toLowerCase().includes(searchLower) ||
      (d.customer_gstin && d.customer_gstin.toLowerCase().includes(searchLower)) ||
      d.state.toLowerCase().includes(searchLower) ||
      d.transporter_name.toLowerCase().includes(searchLower)
    );
  });

  const getStatusPillClass = (status: DispatchOrder['status']) => {
    switch (status) {
      case 'Delivered': return 'pill-success';
      case 'Dispatched': return 'pill-info';
      case 'Cancelled': return 'pill-danger';
      default: return 'pill-warning';
    }
  };

  // Calculations for total value of dispatch order
  const getDispatchValuation = (order: DispatchOrder) => {
    return order.items.reduce((acc, item) => acc + (item.quantity * item.price_per_unit), 0);
  };

  const formatIndianCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(value);
  };

  return (
    <div>
      <div className="page-header">
        <div className="page-title-group">
          <h1>Dispatch Registry</h1>
          <p>Generate GST Delivery Challans, track consignments and lorry receipts</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            📦 New Dispatch Order
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="filters-bar">
        <div className="search-input-wrapper">
          <input
            type="text"
            className="form-input"
            placeholder="Search dispatches by Challan #, customer name, state, transporter..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* List */}
      <div className="card">
        {filteredDispatches.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px' }}>
            No dispatch orders found matching your filters.
          </p>
        ) : (
          <div className="table-wrapper">
            <table className="app-table">
              <thead>
                <tr>
                  <th>Challan Info</th>
                  <th>Customer Details</th>
                  <th>Destination</th>
                  <th>Transporter Details</th>
                  <th>Items (Qty)</th>
                  <th>Invoice Value</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDispatches.map(order => (
                  <tr key={order.id}>
                    <td>
                      <div style={{ fontWeight: 600, fontFamily: 'monospace', fontSize: '14px', color: 'var(--color-primary)' }}>
                        {order.challan_number}
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Date: {order.date}</div>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{order.customer_name}</div>
                      {order.customer_gstin && (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>GSTIN: {order.customer_gstin}</div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontSize: '13px' }}>{order.state}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: '13px', fontWeight: 500 }}>{order.transporter_name}</div>
                      {order.lr_number && (
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>LR No: {order.lr_number}</div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontSize: '13px' }}>
                        {order.items.length} unique item(s)
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                        ({order.items.reduce((acc, i) => acc + i.quantity, 0)} total units)
                      </div>
                    </td>
                    <td style={{ fontWeight: 700 }}>
                      {formatIndianCurrency(getDispatchValuation(order))}
                    </td>
                    <td>
                      {isAdmin ? (
                        <select
                          className={`pill ${getStatusPillClass(order.status)}`}
                          style={{ border: 'none', cursor: 'pointer', padding: '6px 12px', fontSize: '11px' }}
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value as DispatchOrder['status'])}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Dispatched">Dispatched</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      ) : (
                        <span className={`pill ${getStatusPillClass(order.status)}`}>
                          {order.status}
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => setSelectedChallan(order)}
                      >
                        📄 View Challan
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Dispatch Creator Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '750px' }}>
            <div className="modal-header">
              <h3>Create Dispatch Challan</h3>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}>×</button>
            </div>
            
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {formError && (
                  <div className="pill pill-danger" style={{ display: 'block', padding: '10px', borderRadius: '4px', marginBottom: '16px' }}>
                    {formError}
                  </div>
                )}

                {/* Section 1: Customer Details */}
                <h4 style={{ marginBottom: '12px', color: 'var(--color-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px' }}>
                  1. Customer Details
                </h4>
                
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="custName">Customer Name *</label>
                    <input
                      type="text"
                      id="custName"
                      className="form-input"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      required
                      placeholder="e.g. Balaji Enterprises"
                      disabled={submitting}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="custGstin">Customer GSTIN (Optional)</label>
                    <input
                      type="text"
                      id="custGstin"
                      className="form-input"
                      value={customerGstin}
                      onChange={(e) => setCustomerGstin(e.target.value)}
                      placeholder="e.g. 07AAAAA1111A1Z1"
                      disabled={submitting}
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="delAddress">Delivery Site Address *</label>
                    <input
                      type="text"
                      id="delAddress"
                      className="form-input"
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      required
                      placeholder="Street, City details"
                      disabled={submitting}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="state">State (Destination) *</label>
                    <select
                      id="state"
                      className="form-input"
                      value={state}
                      onChange={(e) => setState(e.target.value)}
                      disabled={submitting}
                    >
                      {INDIAN_STATES.map(s => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Section 2: Transporter Details */}
                <h4 style={{ margin: '20px 0 12px', color: 'var(--color-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px' }}>
                  2. Logistics / Transporter details
                </h4>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="transporter">Transporter Name *</label>
                    <select
                      id="transporter"
                      className="form-input"
                      value={transporterName}
                      onChange={(e) => setTransporterName(e.target.value)}
                      disabled={submitting}
                    >
                      {TRANSPORTERS.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="lrNo">LR / Consignment No (Lorry Receipt)</label>
                    <input
                      type="text"
                      id="lrNo"
                      className="form-input"
                      value={lrNumber}
                      onChange={(e) => setLrNumber(e.target.value)}
                      placeholder="e.g. BD-8930492"
                      disabled={submitting}
                    />
                  </div>
                </div>

                {/* Section 3: Select Items */}
                <h4 style={{ margin: '20px 0 12px', color: 'var(--color-primary)', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px' }}>
                  3. Select Items to Dispatch
                </h4>

                <div className="dispatch-builder-items">
                  {dispatchItems.map((item, index) => {
                    const selectedProduct = stock.find(s => s.id === item.stock_item_id);
                    return (
                      <div className="dispatch-builder-row" key={index}>
                        <div>
                          <select
                            className="form-input"
                            value={item.stock_item_id}
                            onChange={(e) => handleItemChange(index, Number(e.target.value))}
                            required
                            disabled={submitting}
                          >
                            <option value={0}>-- Select Product --</option>
                            {stock.map(s => (
                              <option key={s.id} value={s.id} disabled={s.quantity <= 0}>
                                {s.name} (SKU: {s.sku}) - {s.quantity} {s.unit} in {s.godown.split(' ')[0]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <input
                            type="number"
                            className="form-input"
                            placeholder="Qty"
                            min={1}
                            step="any"
                            value={item.quantity}
                            onChange={(e) => handleQuantityChange(index, Number(e.target.value))}
                            required
                            disabled={submitting}
                          />
                        </div>
                        <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                          {selectedProduct ? (
                            <span>
                              Avail: <strong>{selectedProduct.quantity} {selectedProduct.unit}</strong>
                            </span>
                          ) : (
                            <span>Select item</span>
                          )}
                        </div>
                        <div>
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            onClick={() => handleRemoveItemRow(index)}
                            disabled={dispatchItems.length === 1 || submitting}
                            style={{ padding: '8px 12px' }}
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    className="dispatch-builder-add-btn"
                    onClick={handleAddItemRow}
                    disabled={submitting}
                  >
                    ➕ Add Another Item Row
                  </button>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setIsModalOpen(false)}
                  disabled={submitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? 'Processing Dispatch...' : 'Generate Delivery Challan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
