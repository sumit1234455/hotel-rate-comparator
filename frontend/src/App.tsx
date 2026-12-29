import React, { useState } from 'react';

interface BestRateResult {
  hotelId: string;
  name: string;
  price: number;
  supplier: string;
}

export default function App() {
  const [city, setCity] = useState('Mumbai');
  const [checkIn, setCheckIn] = useState('2026-05-10');
  const [checkOut, setCheckOut] = useState('2026-05-12');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<BestRateResult | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    setMessage(null);
    setError(null);

    try {
      const res = await fetch('http://localhost:4000/api/search-hotels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ city, checkIn, checkOut }),
      });

      const payload = await res.json();

      if (!res.ok) {
        throw new Error(payload.error || 'Something went wrong');
      }

      if (!payload.data) {
        setMessage(payload.message || 'No hotels found');
      } else {
        setResult(payload.data);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to reach the server.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ maxWidth: 480, margin: '40px auto', fontFamily: 'sans-serif' }}>
      <h2>Hotel Rate Comparator</h2>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <label>
          City
          <input type="text" value={city} onChange={(e) => setCity(e.target.value)} required style={{ width: '100%', padding: 8, marginTop: 4 }} />
        </label>
        <label>
          Check-in Date
          <input type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} required style={{ width: '100%', padding: 8, marginTop: 4 }} />
        </label>
        <label>
          Check-out Date
          <input type="date" value={checkOut} onChange={(e) => setCheckOut(e.target.value)} required style={{ width: '100%', padding: 8, marginTop: 4 }} />
        </label>
        <button type="submit" disabled={loading} style={{ padding: 10, cursor: 'pointer' }}>
          {loading ? 'Searching best rates...' : 'Search Hotels'}
        </button>
      </form>

      {error && (
        <div style={{ marginTop: 20, padding: 12, background: '#ffe6e6', color: '#a00' }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {message && (
        <div style={{ marginTop: 20, padding: 12, background: '#f0f0f0' }}>
          {message}
        </div>
      )}

      {result && (
        <div style={{ marginTop: 20, padding: 16, border: '1px solid #ccc', borderRadius: 6 }}>
          <h3>Best Rate Found</h3>
          <p><strong>Hotel:</strong> {result.name}</p>
          <p><strong>Price:</strong> ${result.price}</p>
          <p><strong>Supplier:</strong> {result.supplier}</p>
        </div>
      )}
    </div>
  );
}
