import type { FC } from 'react';
import type { DispatchOrder } from '../services/api';

interface ChallanViewerProps {
  order: DispatchOrder | null;
  onClose: () => void;
}

export const ChallanViewer: FC<ChallanViewerProps> = ({ order, onClose }) => {
  if (!order) return null;

  // Shipper details (Local Facility in Haryana)
  const shipperDetails = {
    name: 'Ashu Stock Dispatch Facility',
    gstin: '06ASHUST1234F1Z0',
    address: 'Plot 123, Sector 5, IMT Manesar',
    cityStatePin: 'Gurugram, Haryana - 122051'
  };

  const shipperState = 'Haryana';

  // Determine if it's Interstate (IGST) or Intrastate (CGST + SGST)
  const isInterstate = order.state.trim().toLowerCase() !== shipperState.toLowerCase();

  // GST Computations
  const computedItems = order.items.map((item, index) => {
    const qty = item.quantity;
    const rate = item.price_per_unit;
    const taxableValue = qty * rate;
    const gstRate = item.gst_rate || 0;
    const gstAmount = taxableValue * (gstRate / 100);
    const total = taxableValue + gstAmount;

    return {
      sNo: index + 1,
      name: item.name || 'Unknown Item',
      sku: item.sku || '-',
      hsn: item.hsn_code || '-',
      unit: item.unit || 'Pcs',
      qty,
      rate,
      taxableValue,
      gstRate,
      gstAmount,
      total
    };
  });

  const totals = computedItems.reduce((acc, item) => {
    acc.taxableValue += item.taxableValue;
    acc.gstAmount += item.gstAmount;
    acc.total += item.total;
    return acc;
  }, { taxableValue: 0, gstAmount: 0, total: 0 });

  const formatIndianCurrency = (value: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 2
    }).format(value);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="challan-print-overlay">
      <div className="challan-container">
        
        {/* Actions Row (non-printable) */}
        <div className="challan-print-actions">
          <button className="btn btn-primary" onClick={handlePrint}>
            🖨️ Print Challan (A4)
          </button>
          <button className="btn btn-secondary" onClick={onClose}>
            ✕ Close Preview
          </button>
        </div>

        {/* Challan Card */}
        <div style={{ border: '2px solid #000000', padding: '20px', backgroundColor: '#ffffff' }}>
          
          <div className="challan-header">
            <h4 style={{ margin: 0, fontSize: '10px', textTransform: 'uppercase', letterSpacing: '2px', color: '#666' }}>
              GST Delivery Challan
            </h4>
            <h1 style={{ color: '#000000', margin: '4px 0', fontSize: '22px' }}>{shipperDetails.name}</h1>
            <p style={{ margin: 0, color: '#333' }}>{shipperDetails.address}, {shipperDetails.cityStatePin}</p>
            <p style={{ margin: '2px 0 0', fontWeight: 'bold' }}>GSTIN: {shipperDetails.gstin}</p>
          </div>

          <div className="challan-meta-grid">
            <div className="challan-meta-col">
              <div className="challan-meta-row">
                <span className="challan-meta-label">Challan Number:</span>
                <span style={{ fontWeight: 'bold', fontSize: '13px' }}>{order.challan_number}</span>
              </div>
              <div className="challan-meta-row">
                <span className="challan-meta-label">Challan Date:</span>
                <span>{order.date}</span>
              </div>
            </div>
            <div className="challan-meta-col">
              <div className="challan-meta-row">
                <span className="challan-meta-label">Transporter:</span>
                <span>{order.transporter_name}</span>
              </div>
              <div className="challan-meta-row">
                <span className="challan-meta-label">Lorry Receipt (LR) No:</span>
                <span>{order.lr_number || 'N/A'}</span>
              </div>
            </div>
          </div>

          <div className="challan-address-block">
            <div className="challan-address-col">
              <div className="challan-address-title">Consignor (Shipped From)</div>
              <strong>{shipperDetails.name}</strong>
              <div>{shipperDetails.address}</div>
              <div>{shipperDetails.cityStatePin}</div>
              <div>State: {shipperState} (Code: 06)</div>
            </div>
            <div className="challan-address-col">
              <div className="challan-address-title">Consignee (Shipped To)</div>
              <strong>{order.customer_name}</strong>
              <div>{order.delivery_address}</div>
              <div>Destination State: {order.state}</div>
              {order.customer_gstin && (
                <div style={{ fontWeight: 'bold', marginTop: '4px' }}>
                  GSTIN: {order.customer_gstin}
                </div>
              )}
            </div>
          </div>

          {/* Items Table */}
          <table className="challan-table">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>S.No</th>
                <th>Description of Goods</th>
                <th style={{ width: '80px' }}>HSN Code</th>
                <th style={{ width: '60px' }}>Qty</th>
                <th style={{ width: '50px' }}>Unit</th>
                <th style={{ width: '80px' }}>Unit Rate</th>
                <th style={{ width: '90px' }}>Taxable Value</th>
                <th style={{ width: '60px' }}>GST Rate</th>
                {isInterstate ? (
                  <th style={{ width: '90px' }}>IGST Amt</th>
                ) : (
                  <>
                    <th style={{ width: '70px' }}>CGST Amt</th>
                    <th style={{ width: '70px' }}>SGST Amt</th>
                  </>
                )}
                <th style={{ width: '100px' }}>Total Value</th>
              </tr>
            </thead>
            <tbody>
              {computedItems.map(item => (
                <tr key={item.sNo}>
                  <td style={{ textAlign: 'center' }}>{item.sNo}</td>
                  <td>
                    <strong>{item.name}</strong>
                    <div style={{ fontSize: '9px', color: '#555' }}>SKU: {item.sku}</div>
                  </td>
                  <td style={{ textAlign: 'center' }}>{item.hsn}</td>
                  <td style={{ textAlign: 'right' }}>{item.qty}</td>
                  <td style={{ textAlign: 'center' }}>{item.unit}</td>
                  <td style={{ textAlign: 'right' }}>{formatIndianCurrency(item.rate)}</td>
                  <td style={{ textAlign: 'right' }}>{formatIndianCurrency(item.taxableValue)}</td>
                  <td style={{ textAlign: 'center' }}>{item.gstRate}%</td>
                  {isInterstate ? (
                    <td style={{ textAlign: 'right' }}>{formatIndianCurrency(item.gstAmount)}</td>
                  ) : (
                    <>
                      <td style={{ textAlign: 'right' }}>{formatIndianCurrency(item.gstAmount / 2)}</td>
                      <td style={{ textAlign: 'right' }}>{formatIndianCurrency(item.gstAmount / 2)}</td>
                    </>
                  )}
                  <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatIndianCurrency(item.total)}</td>
                </tr>
              ))}
              
              {/* Calculations Summary Row */}
              <tr className="challan-total-row">
                <td colSpan={6} style={{ textAlign: 'right', fontWeight: 'bold' }}>Total Summary:</td>
                <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatIndianCurrency(totals.taxableValue)}</td>
                <td></td>
                {isInterstate ? (
                  <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatIndianCurrency(totals.gstAmount)}</td>
                ) : (
                  <>
                    <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatIndianCurrency(totals.gstAmount / 2)}</td>
                    <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatIndianCurrency(totals.gstAmount / 2)}</td>
                  </>
                )}
                <td style={{ textAlign: 'right', fontWeight: 'bold', fontSize: '12px' }}>{formatIndianCurrency(totals.total)}</td>
              </tr>
            </tbody>
          </table>

          {/* GST Split Details in text */}
          <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '20px', marginTop: '16px', borderTop: '1px dashed #ccc', paddingTop: '12px' }}>
            <div>
              <p style={{ margin: 0, fontWeight: 'bold' }}>Terms & Conditions:</p>
              <ol style={{ paddingLeft: '16px', margin: '4px 0 0', fontSize: '10px', color: '#444' }}>
                <li>Goods once dispatched are subject to Gurugram jurisdiction.</li>
                <li>This is a Delivery Challan issued under Section 31 of CGST Act.</li>
                <li>Consignee acknowledges receipt of listed materials in good condition.</li>
              </ol>
            </div>
            
            <div style={{ textAlign: 'right', fontSize: '11px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                <span>Subtotal (Taxable):</span>
                <span>{formatIndianCurrency(totals.taxableValue)}</span>
              </div>
              {!isInterstate ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                    <span>CGST Total:</span>
                    <span>{formatIndianCurrency(totals.gstAmount / 2)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                    <span>SGST Total:</span>
                    <span>{formatIndianCurrency(totals.gstAmount / 2)}</span>
                  </div>
                </>
              ) : (
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2px' }}>
                  <span>IGST Total:</span>
                  <span>{formatIndianCurrency(totals.gstAmount)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 'bold', fontSize: '13px', borderTop: '1px solid #000000', paddingTop: '4px', marginTop: '4px' }}>
                <span>Grand Total:</span>
                <span>{formatIndianCurrency(totals.total)}</span>
              </div>
            </div>
          </div>

          <div className="challan-sign-grid">
            <div className="challan-sign-box" style={{ height: '70px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '10px', color: '#666' }}>[Sign here on receipt]</span>
              <span>Receiver's Signature & Stamp</span>
            </div>
            <div className="challan-sign-box" style={{ height: '70px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '10px', color: '#666' }}>For Ashu Stock Dispatch Facility</span>
              <span style={{ fontWeight: 'bold' }}>Authorized Signatory</span>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};
