import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import DashboardLayout from '../../Components/DashboardLayout';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { addLog } from '../../lib/firebase-logs';

export default function AdjustStock() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [changeType, setChangeType] = useState('add');
  const [quantity, setQuantity] = useState('');
  const [productName, setProductName] = useState('');
  const [isUpdating, setIsUpdating] = useState(false);
  const [message, setMessage] = useState('');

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
        setProductName(data.name || '');
      } catch (err) {
        console.error('Error fetching product:', err);
        alert('Error fetching product: ' + err.message);
        navigate('/dashboard/inventory');
      }
    };

    fetchProduct();
  }, [id, navigate]);

  const handleAdjust = async () => {
    const qty = Number(quantity);

    if (!qty || qty <= 0) {
      setMessage('⚠️ Enter valid quantity');
      return;
    }

    setIsUpdating(true);
    setMessage('');

    try {
      const docRef = doc(db, 'products', id);
      const docSnap = await getDoc(docRef);

      if (!docSnap.exists()) {
        alert('Product not found');
        navigate('/dashboard/inventory');
        return;
      }

      const data = docSnap.data();
      let newQty = data.quantity || 0;

      if (changeType === 'add') {
        newQty += qty;
      } else {
        if (data.quantity < qty) {
          setMessage('❌ Not enough stock!');
          setIsUpdating(false);
          return;
        }
        newQty -= qty;
      }

      await updateDoc(docRef, { quantity: newQty });

      // Log the adjustment
      const adjustedQty = changeType === 'add' ? qty : -qty;
      addLog('STOCK ADJUST', productName, adjustedQty);

      setMessage('✅ Stock Updated!');
      setTimeout(() => {
        navigate('/dashboard/inventory');
      }, 800);
    } catch (err) {
      console.error('Adjust stock error:', err);
      setMessage('❌ Error: ' + (err.message || err));
      setIsUpdating(false);
    }
  };

  return (
    <DashboardLayout>
      <div style={{ fontSize: '22px', fontWeight: 600, color: 'var(--text-dark)', marginBottom: '20px' }}>
        Adjust Stock
      </div>

      <div
        style={{
          backgroundColor: 'var(--card)',
          padding: '25px',
          borderRadius: '12px',
          boxShadow: '0 4px 10px rgba(0,0,0,0.08)',
          maxWidth: '450px'
        }}
      >
        <div style={{ marginBottom: '15px' }}>
          <label style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-dark)', display: 'block', marginBottom: '5px' }}>
            Change Type
          </label>
          <select
            value={changeType}
            onChange={(e) => setChangeType(e.target.value)}
            style={{
              width: '100%',
              padding: '10px',
              border: '1px solid #ccc',
              borderRadius: '6px',
              marginTop: '5px',
              fontSize: '14px',
              backgroundColor: 'var(--card)',
              color: 'var(--text-dark)'
            }}
          >
            <option value="add">Stock In (Add)</option>
            <option value="remove">Stock Out (Reduce)</option>
          </select>
        </div>

        <div style={{ marginBottom: '15px' }}>
          <label style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-dark)', display: 'block', marginBottom: '5px' }}>
            Quantity
          </label>
          <input
            type="number"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            placeholder="Enter quantity"
            style={{
              width: '100%',
              padding: '10px',
              border: '1px solid #ccc',
              borderRadius: '6px',
              marginTop: '5px',
              fontSize: '14px',
              backgroundColor: 'var(--card)',
              color: 'var(--text-dark)'
            }}
          />
        </div>

        <button
          onClick={handleAdjust}
          disabled={isUpdating}
          style={{
            width: '100%',
            background: '#2563eb',
            color: '#fff',
            padding: '12px',
            borderRadius: '6px',
            border: 'none',
            fontSize: '16px',
            cursor: isUpdating ? 'not-allowed' : 'pointer',
            opacity: isUpdating ? 0.7 : 1
          }}
        >
          {isUpdating ? 'Updating...' : 'Update Stock'}
        </button>

        {message && (
          <p style={{ marginTop: '10px', fontSize: '14px', fontWeight: 'bold', color: message.includes('✅') ? '#0a7b00' : '#b00020' }}>
            {message}
          </p>
        )}
      </div>
    </DashboardLayout>
  );
}

