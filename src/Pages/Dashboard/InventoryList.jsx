import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import DashboardLayout from '../../Components/DashboardLayout';
import { collection, onSnapshot, query, orderBy, deleteDoc, doc, where, getDocs } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { addLog } from '../../lib/firebase-logs';

export default function InventoryList() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [historyModal, setHistoryModal] = useState({ open: false, productName: '', history: [] });

  useEffect(() => {
    if (!db) {
      setLoading(false);
      return;
    }

    const productsQuery = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    const unsubscribe = onSnapshot(
      productsQuery,
      (snapshot) => {
        const productsData = [];
        const catsSet = new Set();

        snapshot.forEach((doc) => {
          const data = doc.data();
          productsData.push({ ...data, id: doc.id });
          if (data.category) catsSet.add(data.category);
        });

        setProducts(productsData);
        setCategories(Array.from(catsSet).sort());
        setLoading(false);
      },
      (error) => {
        console.error('Error loading products:', error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let filtered = products;

    if (searchTerm) {
      filtered = filtered.filter((p) =>
        p.name?.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (categoryFilter) {
      filtered = filtered.filter((p) => p.category === categoryFilter);
    }

    setFilteredProducts(filtered);
  }, [products, searchTerm, categoryFilter]);

  const handleDelete = async (id, productName) => {
    if (!window.confirm('Are you sure you want to delete this product?')) return;

    try {
      const product = products.find((p) => p.id === id);
      await deleteDoc(doc(db, 'products', id));
      addLog('DELETE PRODUCT', productName, product?.quantity || 0);
    } catch (err) {
      console.error('Delete error:', err);
      alert('Error deleting product: ' + err.message);
    }
  };

  const handleEdit = (id) => {
    navigate(`/dashboard/edit-product/${id}`);
  };

  const handleAdjust = (id) => {
    navigate(`/dashboard/adjust-stock/${id}`);
  };

  const handleHistory = async (productName) => {
    if (!db || !productName) return;

    try {
      const logsQuery = query(
        collection(db, 'logs'),
        where('productName', '==', productName)
      );
      const snapshot = await getDocs(logsQuery);
      const historyData = [];

      snapshot.forEach((doc) => {
        const data = doc.data();
        historyData.push({
          time: data.timestamp?.toDate().toLocaleString() || '--',
          user: data.user || '',
          action: data.action || '',
          quantity: data.quantity ?? ''
        });
      });

      // Sort by timestamp (newest first)
      historyData.sort((a, b) => {
        const aTime = a.time === '--' ? 0 : new Date(a.time).getTime();
        const bTime = b.time === '--' ? 0 : new Date(b.time).getTime();
        return bTime - aTime;
      });

      setHistoryModal({ open: true, productName, history: historyData });
    } catch (err) {
      console.error('Error loading history:', err);
      alert('Error loading history: ' + err.message);
    }
  };

  const exportToCSV = () => {
    if (filteredProducts.length === 0) {
      alert('No products to export');
      return;
    }

    const headers = ['Name', 'Category', 'Quantity', 'Purchase Price', 'Selling Price'];
    let csv = headers.join(',') + '\n';

    filteredProducts.forEach((p) => {
      const line = [
        `"${(p.name || '').replace(/"/g, '""')}"`,
        `"${(p.category || '').replace(/"/g, '""')}"`,
        p.quantity ?? '',
        p.purchasePrice ?? '',
        p.sellingPrice ?? ''
      ].join(',');
      csv += line + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    const date = new Date().toISOString().slice(0, 10);
    link.download = `Inventory_Report_${date}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  const exportToPDF = () => {
    if (filteredProducts.length === 0) {
      alert('No products to export');
      return;
    }

    // Check if jsPDF is available
    if (typeof window.jspdf === 'undefined' || typeof window.jspdf.jsPDF !== 'function') {
      alert('PDF library not available. Please install jspdf: npm install jspdf');
      return;
    }

    try {
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF('p', 'mm', 'a4');
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const cols = ['Name', 'Category', 'Quantity', 'Purchase Price', 'Selling Price'];
      const colCount = cols.length;
      const colWidth = (pageWidth - margin * 2) / colCount;
      let y = 20;

      pdf.setFontSize(12);
      pdf.text('SMARTSTOCK - Inventory Report', pageWidth / 2, 12, { align: 'center' });
      pdf.setFontSize(10);
      cols.forEach((h, i) => pdf.text(String(h), margin + i * colWidth + 2, y));
      y += 6;
      pdf.setFontSize(9);

      filteredProducts.forEach((r) => {
        const cells = [
          r.name || '',
          r.category || '',
          String(r.quantity ?? ''),
          String(r.purchasePrice ?? ''),
          String(r.sellingPrice ?? '')
        ];
        const cellLines = cells.map((c) => pdf.splitTextToSize(String(c), colWidth - 4));
        const maxLines = Math.max(...cellLines.map((arr) => arr.length));

        if (y + maxLines * 5 > pageHeight - margin) {
          pdf.addPage();
          y = 20;
        }

        for (let li = 0; li < maxLines; li++) {
          cellLines.forEach((lines, ci) => {
            const text = lines[li] || '';
            pdf.text(text, margin + ci * colWidth + 2, y + li * 5);
          });
        }
        y += maxLines * 5;
      });

      const date = new Date().toISOString().slice(0, 10);
      pdf.save(`Inventory_Report_${date}.pdf`);
    } catch (err) {
      console.error('PDF export failed:', err);
      alert('PDF export failed: ' + err.message);
    }
  };

  return (
    <DashboardLayout>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div style={{ fontSize: '22px', fontWeight: 'bold', color: 'var(--text-dark)' }}>
          Inventory List
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <input
            type="text"
            placeholder="Search product..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            style={{
              padding: '4px',
              border: '1px solid #ccc',
              borderRadius: '6px',
              width: '200px',
              backgroundColor: 'var(--card)',
              color: 'var(--text-dark)'
            }}
          />
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            style={{
              padding: '8px',
              border: '1px solid #ccc',
              borderRadius: '6px',
              backgroundColor: 'var(--card)',
              color: 'var(--text-dark)'
            }}
          >
            <option value="">All Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <button
            onClick={exportToCSV}
            style={{
              padding: '8px 12px',
              background: '#2563eb',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Export Excel
          </button>
          <button
            onClick={exportToPDF}
            style={{
              padding: '8px 12px',
              background: '#dc2626',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer'
            }}
          >
            Export PDF
          </button>
        </div>
      </div>
      <div
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          backgroundColor: 'var(--card)',
          boxShadow: '0 4px 10px rgba(0,0,0,0.08)',
          borderRadius: '8px',
          overflow: 'hidden'
        }}
      >
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#eef2ff' }}>
              <th style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', fontSize: '14px', fontWeight: 'bold', color: '#111' }}>
                Name
              </th>
              <th style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', fontSize: '14px', fontWeight: 'bold', color: '#111' }}>
                Category
              </th>
              <th style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', fontSize: '14px', fontWeight: 'bold', color: '#111' }}>
                Qty
              </th>
              <th style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', fontSize: '14px', fontWeight: 'bold', color: '#111' }}>
                Buy Price
              </th>
              <th style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', fontSize: '14px', fontWeight: 'bold', color: '#111' }}>
                Sell Price
              </th>
              <th style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', fontSize: '14px', fontWeight: 'bold', color: '#111' }}>
                Actions
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="6" style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                  Loading products...
                </td>
              </tr>
            ) : filteredProducts.length === 0 ? (
              <tr>
                <td colSpan="6" style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                  No products found
                </td>
              </tr>
            ) : (
              filteredProducts.map((product) => {
                const quantity = product.quantity != null ? product.quantity : 0;
                const isLowStock = quantity < 5;
                return (
                  <tr key={product.id}>
                    <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>
                      {product.name || ''}
                    </td>
                    <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>
                      {product.category || ''}
                    </td>
                    <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>
                      {quantity}
                      {isLowStock && (
                        <span
                          style={{
                            background: '#dc2626',
                            color: '#fff',
                            padding: '2px 6px',
                            borderRadius: '4px',
                            fontSize: '11px',
                            fontWeight: 'bold',
                            marginLeft: '5px'
                          }}
                        >
                          Low
                        </span>
                      )}
                    </td>
                    <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>
                      Rs. {product.purchasePrice?.toLocaleString() || 0}
                    </td>
                    <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>
                      Rs. {product.sellingPrice?.toLocaleString() || 0}
                    </td>
                    <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>
                      <button
                        onClick={() => handleEdit(product.id)}
                        style={{
                          cursor: 'pointer',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          fontSize: '13px',
                          border: 'none',
                          marginRight: '5px',
                          background: '#facc15',
                          color: '#000'
                        }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleAdjust(product.id)}
                        style={{
                          cursor: 'pointer',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          fontSize: '13px',
                          border: 'none',
                          marginRight: '5px',
                          background: '#facc15',
                          color: '#000'
                        }}
                      >
                        Adjust
                      </button>
                      <button
                        onClick={() => handleHistory(product.name)}
                        style={{
                          cursor: 'pointer',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          fontSize: '13px',
                          border: 'none',
                          marginRight: '5px',
                          background: '#6b7280',
                          color: '#fff'
                        }}
                      >
                        History
                      </button>
                      <button
                        onClick={() => handleDelete(product.id, product.name)}
                        style={{
                          cursor: 'pointer',
                          padding: '6px 10px',
                          borderRadius: '6px',
                          fontSize: '13px',
                          border: 'none',
                          marginRight: '5px',
                          background: '#ef4444',
                          color: '#fff'
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* History Modal */}
      {historyModal.open && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0, 0, 0, 0.45)',
            zIndex: 10001,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
          onClick={() => setHistoryModal({ open: false, productName: '', history: [] })}
        >
          <div
            style={{
              background: 'var(--card)',
              width: '95%',
              maxWidth: '800px',
              borderRadius: '8px',
              padding: '14px',
              boxShadow: '0 12px 40px rgba(0,0,0,0.3)',
              color: 'var(--text-dark)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <strong style={{ color: 'var(--text-dark)' }}>History — {historyModal.productName}</strong>
              <button
                onClick={() => setHistoryModal({ open: false, productName: '', history: [] })}
                style={{
                  background: '#ef4444',
                  border: 'none',
                  color: '#fff',
                  padding: '6px 10px',
                  borderRadius: '6px',
                  cursor: 'pointer'
                }}
              >
                Close
              </button>
            </div>
            <div style={{ maxHeight: '60vh', overflow: 'auto', paddingTop: '6px' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#eef2ff' }}>
                    <th style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', fontSize: '14px', fontWeight: 'bold', color: '#111' }}>Time</th>
                    <th style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', fontSize: '14px', fontWeight: 'bold', color: '#111' }}>User</th>
                    <th style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', fontSize: '14px', fontWeight: 'bold', color: '#111' }}>Action</th>
                    <th style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', textAlign: 'left', fontSize: '14px', fontWeight: 'bold', color: '#111' }}>Quantity</th>
                  </tr>
                </thead>
                <tbody>
                  {historyModal.history.length === 0 ? (
                    <tr>
                      <td colSpan="4" style={{ padding: '20px', textAlign: 'center', color: '#666' }}>
                        No history found for this product
                      </td>
                    </tr>
                  ) : (
                    historyModal.history.map((item, index) => (
                      <tr key={index}>
                        <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>{item.time}</td>
                        <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>{item.user}</td>
                        <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>{item.action}</td>
                        <td style={{ padding: '12px', borderBottom: '1px solid #e5e7eb', fontSize: '14px' }}>{item.quantity}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
