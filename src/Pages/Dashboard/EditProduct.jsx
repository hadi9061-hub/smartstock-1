import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import DashboardLayout from '../../Components/DashboardLayout';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { addLog } from '../../lib/firebase-logs';

export default function EditProduct() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [formData, setFormData] = useState({
    name: '',
    category: '',
    quantity: '',
    purchasePrice: '',
    sellingPrice: ''
  });
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [message, setMessage] = useState({ text: '', type: '' });
  const [original, setOriginal] = useState(null);

  useEffect(() => {
    if (!id) {
      alert('No product ID provided.');
      navigate('/dashboard/inventory');
      return;
    }

    const fetchProduct = async () => {
      try {
        const docRef = doc(db, 'products', id);
        const docSnap = await getDoc(docRef);

        if (!docSnap.exists()) {
          alert('Product not found');
          navigate('/dashboard/inventory');
          return;
        }

        const data = docSnap.data();
        setOriginal(data);
        setFormData({
          name: data.name || '',
          category: data.category || '',
          quantity: data.quantity != null ? data.quantity : 0,
          purchasePrice: data.purchasePrice != null ? data.purchasePrice : 0,
          sellingPrice: data.sellingPrice != null ? data.sellingPrice : 0
        });
        setLoading(false);
      } catch (err) {
        console.error('Error fetching product:', err);
        alert('Error fetching product: ' + err.message);
        navigate('/dashboard/inventory');
      }
    };

    fetchProduct();
  }, [id, navigate]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const validate = () => {
    setMessage({ text: '', type: '' });
    if (!formData.name.trim()) {
      setMessage({ text: 'Enter product name', type: 'error' });
      return false;
    }
    if (!formData.category.trim()) {
      setMessage({ text: 'Enter category', type: 'error' });
      return false;
    }
    if (isNaN(Number(formData.quantity)) || Number(formData.quantity) < 0) {
      setMessage({ text: 'Invalid quantity', type: 'error' });
      return false;
    }
    if (isNaN(Number(formData.purchasePrice)) || Number(formData.purchasePrice) < 0) {
      setMessage({ text: 'Invalid purchase price', type: 'error' });
      return false;
    }
    if (isNaN(Number(formData.sellingPrice)) || Number(formData.sellingPrice) < 0) {
      setMessage({ text: 'Invalid selling price', type: 'error' });
      return false;
    }
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setIsUpdating(true);
    setMessage({ text: '', type: '' });

    try {
      const updated = {
        name: formData.name.trim(),
        category: formData.category.trim(),
        quantity: Number(formData.quantity),
        purchasePrice: Number(formData.purchasePrice),
        sellingPrice: Number(formData.sellingPrice),
        updatedAt: serverTimestamp()
      };

      const docRef = doc(db, 'products', id);
      await updateDoc(docRef, updated);

      // Log the update
      const changedQty = original ? (updated.quantity - (original.quantity || 0)) : 0;
      addLog('UPDATE PRODUCT', updated.name, changedQty);

      setMessage({ text: '✅ Product updated successfully. Redirecting...', type: 'success' });
      setTimeout(() => {
        navigate('/dashboard/inventory');
      }, 900);
    } catch (err) {
      console.error('Update error:', err);
      setMessage({ text: 'Error: ' + (err.message || err), type: 'error' });
      setIsUpdating(false);
    }
  };

  const getMessageColor = () => {
    if (message.type === 'success') return '#0a7b00';
    return '#b00020';
  };

  if (loading) {
    return (
      <DashboardLayout>
        <div style={{ padding: '20px', textAlign: 'center' }}>Loading product...</div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <h2 style={{ marginBottom: '14px', fontSize: '22px', fontWeight: 'bold', color: 'var(--text-dark)' }}>
        Edit Product
      </h2>

      <div
        style={{
          backgroundColor: 'var(--card)',
          padding: '22px',
          borderRadius: '10px',
          boxShadow: '0 6px 20px rgba(0,0,0,0.06)',
          maxWidth: '760px'
        }}
      >
        <div style={{ fontSize: '13px', color: '#6b7280', marginBottom: '12px' }}>
          Editing product ID: {id}
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', color: '#374151', marginBottom: '6px', fontWeight: 600 }}>
                Product Name
              </label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Product name"
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  fontSize: '14px',
                  backgroundColor: 'var(--card)',
                  color: 'var(--text-dark)'
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '13px', color: '#374151', marginBottom: '6px', fontWeight: 600 }}>
                Category
              </label>
              <input
                type="text"
                name="category"
                value={formData.category}
                onChange={handleChange}
                placeholder="Category"
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  fontSize: '14px',
                  backgroundColor: 'var(--card)',
                  color: 'var(--text-dark)'
                }}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', marginBottom: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '13px', color: '#374151', marginBottom: '6px', fontWeight: 600 }}>
                Quantity
              </label>
              <input
                type="number"
                name="quantity"
                value={formData.quantity}
                onChange={handleChange}
                placeholder="Quantity"
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  fontSize: '14px',
                  backgroundColor: 'var(--card)',
                  color: 'var(--text-dark)'
                }}
              />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '13px', color: '#374151', marginBottom: '6px', fontWeight: 600 }}>
                Purchase Price (Rs.)
              </label>
              <input
                type="number"
                name="purchasePrice"
                value={formData.purchasePrice}
                onChange={handleChange}
                placeholder="Purchase price"
                style={{
                  width: '100%',
                  padding: '10px',
                  borderRadius: '8px',
                  border: '1px solid #d1d5db',
                  fontSize: '14px',
                  backgroundColor: 'var(--card)',
                  color: 'var(--text-dark)'
                }}
              />
            </div>
          </div>

          <div style={{ marginBottom: '12px' }}>
            <label style={{ display: 'block', fontSize: '13px', color: '#374151', marginBottom: '6px', fontWeight: 600 }}>
              Selling Price (Rs.)
            </label>
            <input
              type="number"
              name="sellingPrice"
              value={formData.sellingPrice}
              onChange={handleChange}
              placeholder="Selling price"
              style={{
                width: '100%',
                padding: '10px',
                borderRadius: '8px',
                border: '1px solid #d1d5db',
                fontSize: '14px',
                backgroundColor: 'var(--card)',
                color: 'var(--text-dark)'
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
            <button
              type="submit"
              disabled={isUpdating}
              style={{
                background: '#2563eb',
                color: '#fff',
                padding: '11px 14px',
                border: 'none',
                borderRadius: '8px',
                cursor: isUpdating ? 'not-allowed' : 'pointer',
                fontWeight: 700,
                opacity: isUpdating ? 0.7 : 1
              }}
            >
              {isUpdating ? 'Updating...' : 'Update Product'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/dashboard/inventory')}
              style={{
                background: '#6b7280',
                color: '#fff',
                padding: '11px 14px',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontWeight: 700
              }}
            >
              Cancel
            </button>
          </div>

          {message.text && (
            <div style={{ marginTop: '10px', fontSize: '14px', color: getMessageColor() }}>
              {message.text}
            </div>
          )}
        </form>
      </div>
    </DashboardLayout>
  );
}

