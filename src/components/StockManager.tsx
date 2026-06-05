import type { FC, ChangeEvent, FormEvent } from 'react';
import { useState, useRef } from 'react';
import type { StockItem, User } from '../services/api';
import { api } from '../services/api';

interface StockManagerProps {
  stock: StockItem[];
  user: User;
  refreshData: () => Promise<void>;
}

const INDIAN_STATES_GODOWNS = [
  'Godown A - Delhi NCR',
  'Godown B - Surat Textiles',
  'Godown C - Bengaluru Tech',
  'Godown D - Mumbai Hub',
  'Godown E - Kolkata Depot'
];

const STANDARD_UNITS = ['Pcs', 'Kg', 'Bag', 'Box', 'Metre', 'Litre', 'Roll'];
const GST_RATES = [5, 12, 18, 28];

export const StockManager: FC<StockManagerProps> = ({ stock, user, refreshData }) => {
  const isAdmin = user.role === 'admin';

  // Search & Filter state
  const [search, setSearch] = useState('');
  const [selectedGodown, setSelectedGodown] = useState('All');
  const [selectedStockLevel, setSelectedStockLevel] = useState('All');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<StockItem | null>(null);

  // Form State
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [gstRate, setGstRate] = useState(18);
  const [quantity, setQuantity] = useState(0);
  const [unit, setUnit] = useState('Pcs');
  const [reorderLevel, setReorderLevel] = useState(10);
  const [godown, setGodown] = useState('Godown A - Delhi NCR');
  const [pricePerUnit, setPricePerUnit] = useState(0);
  const [imagePath, setImagePath] = useState<string | null>(null);

  const [uploadingImage, setUploadingImage] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset form helper
  const resetForm = () => {
    setName('');
    setSku('');
    setHsnCode('');
    setGstRate(18);
    setQuantity(0);
    setUnit('Pcs');
    setReorderLevel(10);
    setGodown('Godown A - Delhi NCR');
    setPricePerUnit(0);
    setImagePath(null);
    setFormError(null);
    setEditingItem(null);
  };

  // Open Modal for Add
  const handleOpenAddModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  // Open Modal for Edit
  const handleOpenEditModal = (item: StockItem) => {
    setEditingItem(item);
    setName(item.name);
    setSku(item.sku);
    setHsnCode(item.hsn_code);
    setGstRate(item.gst_rate);
    setQuantity(item.quantity);
    setUnit(item.unit);
    setReorderLevel(item.reorder_level);
    setGodown(item.godown);
    setPricePerUnit(item.price_per_unit);
    setImagePath(item.image_path);
    setFormError(null);
    setIsModalOpen(true);
  };

  // Image Upload handler
  const handleImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    setUploadingImage(true);
    setFormError(null);

    try {
      const response = await api.uploadImage(file);
      setImagePath(response.image_url);
    } catch (err: any) {
      setFormError(err.message || 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  // Submit Handler (Add or Edit)
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name || !sku || !hsnCode || !godown || pricePerUnit === undefined || quantity === undefined) {
      setFormError('Please fill in all required fields');
      return;
    }

    setSubmitting(true);
    setFormError(null);

    const payload = {
      name,
      sku: sku.trim().toUpperCase(),
      hsn_code: hsnCode.trim(),
      gst_rate: Number(gstRate),
      quantity: Number(quantity),
      unit,
      reorder_level: Number(reorderLevel),
      godown,
      price_per_unit: Number(pricePerUnit),
      image_path: imagePath
    };

    try {
      if (editingItem) {
        await api.updateStock(editingItem.id, payload);
      } else {
        await api.createStock(payload);
      }
      await refreshData();
      setIsModalOpen(false);
      resetForm();
    } catch (err: any) {
      setFormError(err.message || 'Failed to save inventory item');
    } finally {
      setSubmitting(false);
    }
  };

  // Delete Handler
  const handleDeleteItem = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this inventory item?')) return;
    try {
      await api.deleteStock(id);
      await refreshData();
    } catch (err: any) {
      alert(err.message || 'Failed to delete stock item');
    }
  };

  // Filtering Logic
  const filteredStock = stock.filter(item => {
    const matchesSearch = 
      item.name.toLowerCase().includes(search.toLowerCase()) || 
      item.sku.toLowerCase().includes(search.toLowerCase()) ||
      item.hsn_code.includes(search) ||
      item.godown.toLowerCase().includes(search.toLowerCase());

    const matchesGodown = selectedGodown === 'All' || item.godown === selectedGodown;

    let matchesStockLevel = true;
    if (selectedStockLevel === 'Low') {
      matchesStockLevel = item.quantity <= item.reorder_level;
    } else if (selectedStockLevel === 'Out') {
      matchesStockLevel = item.quantity === 0;
    }

    return matchesSearch && matchesGodown && matchesStockLevel;
  });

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
          <h1>Stock Inventory</h1>
          <p>Manage raw materials, products, warehouse locations and GST items</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={handleOpenAddModal}>
            ➕ Add Stock Item
          </button>
        )}
      </div>

      {/* Filters Bar */}
      <div className="filters-bar">
        <div className="search-input-wrapper">
          <input
            type="text"
            className="form-input"
            placeholder="Search by name, SKU, HSN code, or godown..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="filter-select"
          value={selectedGodown}
          onChange={(e) => setSelectedGodown(e.target.value)}
        >
          <option value="All">All Godowns</option>
          {INDIAN_STATES_GODOWNS.map(g => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
        <select
          className="filter-select"
          value={selectedStockLevel}
          onChange={(e) => setSelectedStockLevel(e.target.value)}
        >
          <option value="All">All Stock Levels</option>
          <option value="Low">Low Stock Alerts</option>
          <option value="Out">Out of Stock</option>
        </select>
      </div>

      {/* Table */}
      <div className="card">
        {filteredStock.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', textAlign: 'center', padding: '40px' }}>
            No stock items found matching your filters.
          </p>
        ) : (
          <div className="table-wrapper">
            <table className="app-table">
              <thead>
                <tr>
                  <th>Product Details</th>
                  <th>SKU / HSN</th>
                  <th>GST Rate</th>
                  <th>Quantity</th>
                  <th>Unit Rate (INR)</th>
                  <th>Total Valuation</th>
                  <th>Godown Location</th>
                  {isAdmin && <th style={{ textAlign: 'right' }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {filteredStock.map(item => {
                  const isLow = item.quantity <= item.reorder_level;
                  const isOut = item.quantity === 0;
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="item-thumb-container">
                          {item.image_path ? (
                            <img src={item.image_path} alt={item.name} className="item-thumb" />
                          ) : (
                            <div className="item-thumb-placeholder">No Image</div>
                          )}
                          <div>
                            <div style={{ fontWeight: 600 }}>{item.name}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: '13px', fontWeight: 600 }}>SKU: <span style={{ fontFamily: 'monospace', color: 'var(--color-primary)' }}>{item.sku}</span></div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>HSN: {item.hsn_code}</div>
                      </td>
                      <td>{item.gst_rate}%</td>
                      <td>
                        <div style={{ fontWeight: 600, color: isOut ? 'var(--color-danger)' : isLow ? 'var(--color-warning)' : 'var(--text-main)' }}>
                          {item.quantity} {item.unit}
                        </div>
                        {isOut ? (
                          <span className="pill pill-danger" style={{ fontSize: '9px', padding: '2px 6px' }}>Out of Stock</span>
                        ) : isLow ? (
                          <span className="pill pill-warning" style={{ fontSize: '9px', padding: '2px 6px' }}>Low Stock</span>
                        ) : null}
                      </td>
                      <td>{formatIndianCurrency(item.price_per_unit)}</td>
                      <td style={{ fontWeight: 700 }}>{formatIndianCurrency(item.quantity * item.price_per_unit)}</td>
                      <td>
                        <span style={{ fontSize: '13px' }}>{item.godown}</span>
                      </td>
                      {isAdmin && (
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'flex', gap: '8px', justifyContent: 'flex-end' }}>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleOpenEditModal(item)}
                            >
                              ✏️ Edit
                            </button>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={() => handleDeleteItem(item.id)}
                            >
                              🗑️ Delete
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>{editingItem ? 'Edit Inventory Item' : 'Add Stock Item'}</h3>
              <button className="modal-close" onClick={() => setIsModalOpen(false)}>×</button>
            </div>
            
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {formError && (
                  <div className="pill pill-danger" style={{ display: 'block', padding: '10px', borderRadius: '4px', marginBottom: '16px' }}>
                    {formError}
                  </div>
                )}

                {/* Image Upload Box */}
                <div className="form-group">
                  <label className="form-label">Product Image</label>
                  <div className="image-uploader-container">
                    {imagePath ? (
                      <img src={imagePath} alt="Preview" className="image-uploader-preview" />
                    ) : (
                      <div className="image-uploader-placeholder">
                        {uploadingImage ? 'Uploading...' : 'No Image'}
                      </div>
                    )}
                    <div>
                      <input
                        type="file"
                        accept="image/*"
                        style={{ display: 'none' }}
                        ref={fileInputRef}
                        onChange={handleImageUpload}
                        disabled={uploadingImage || submitting}
                      />
                      <button
                        type="button"
                        className="image-uploader-btn"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingImage || submitting}
                      >
                        {uploadingImage ? 'Uploading...' : imagePath ? 'Change Image' : 'Select Product Image'}
                      </button>
                      <p style={{ fontSize: '10px', color: 'var(--text-muted)', marginTop: '6px' }}>
                        Supports JPG, PNG, WEBP (Max 5MB)
                      </p>
                    </div>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" htmlFor="itemName">Product Name *</label>
                  <input
                    type="text"
                    id="itemName"
                    className="form-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    disabled={submitting}
                  />
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="sku">SKU Code (Unique) *</label>
                    <input
                      type="text"
                      id="sku"
                      className="form-input"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      required
                      placeholder="e.g. ELE-LED-9W"
                      disabled={submitting}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="hsn">HSN Code *</label>
                    <input
                      type="text"
                      id="hsn"
                      className="form-input"
                      value={hsnCode}
                      onChange={(e) => setHsnCode(e.target.value)}
                      required
                      placeholder="e.g. 85395000"
                      disabled={submitting}
                    />
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="gst">GST Rate (%) *</label>
                    <select
                      id="gst"
                      className="form-input"
                      value={gstRate}
                      onChange={(e) => setGstRate(Number(e.target.value))}
                      disabled={submitting}
                    >
                      {GST_RATES.map(r => (
                        <option key={r} value={r}>{r}% GST</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="godown">Godown Location *</label>
                    <select
                      id="godown"
                      className="form-input"
                      value={godown}
                      onChange={(e) => setGodown(e.target.value)}
                      disabled={submitting}
                    >
                      {INDIAN_STATES_GODOWNS.map(g => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="quantity">Initial Quantity *</label>
                    <input
                      type="number"
                      id="quantity"
                      className="form-input"
                      min="0"
                      step="any"
                      value={quantity}
                      onChange={(e) => setQuantity(Number(e.target.value))}
                      required
                      disabled={submitting}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="unit">Unit of Measure *</label>
                    <select
                      id="unit"
                      className="form-input"
                      value={unit}
                      onChange={(e) => setUnit(e.target.value)}
                      disabled={submitting}
                    >
                      {STANDARD_UNITS.map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label" htmlFor="rate">Price Per Unit (INR) *</label>
                    <input
                      type="number"
                      id="rate"
                      className="form-input"
                      min="0"
                      step="any"
                      value={pricePerUnit}
                      onChange={(e) => setPricePerUnit(Number(e.target.value))}
                      required
                      disabled={submitting}
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="reorder">Reorder Alert Level *</label>
                    <input
                      type="number"
                      id="reorder"
                      className="form-input"
                      min="0"
                      step="any"
                      value={reorderLevel}
                      onChange={(e) => setReorderLevel(Number(e.target.value))}
                      required
                      disabled={submitting}
                    />
                  </div>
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
                  {submitting ? 'Saving...' : editingItem ? 'Save Changes' : 'Create Item'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
