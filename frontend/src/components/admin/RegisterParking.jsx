import React, { useState } from 'react';
import api from '../../utils/api';
import { useToast } from '../../context/ToastContext';

export default function RegisterParking() {
  const [form, setForm] = useState({ code: '', name: '', totalSpaces: '', location: '', feePerHour: '' });
  const [loading, setLoading] = useState(false);
  const toast = useToast();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post('/api/parking/register', {
        ...form,
        totalSpaces: parseInt(form.totalSpaces),
        feePerHour:  parseFloat(form.feePerHour),
      });
      toast.success(`Parking space "${res.data.parkingSpace.code}" registered successfully!`);
      setForm({ code: '', name: '', totalSpaces: '', location: '', feePerHour: '' });
    } catch (err) {
      const errors = err.response?.data?.errors;
      toast.error(errors ? errors.map((e) => e.msg).join(' • ') : err.response?.data?.message || 'Failed to register parking space.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full px-3 py-2.5 border border-gray-300 rounded-xl focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition text-sm';

  return (
    <div className="max-w-xl">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-900">Register New Parking Space</h2>
        <p className="text-sm text-gray-500 mt-1">Add a new parking location to the system.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Parking Code <span className="text-red-500">*</span></label>
            <input type="text" name="code" value={form.code} onChange={handleChange} required className={inputClass} placeholder="e.g. PKA-001" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Parking Name <span className="text-red-500">*</span></label>
            <input type="text" name="name" value={form.name} onChange={handleChange} required className={inputClass} placeholder="e.g. Main Lot A" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Location <span className="text-red-500">*</span></label>
          <input type="text" name="location" value={form.location} onChange={handleChange} required className={inputClass} placeholder="e.g. Downtown Kigali" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Total Spaces <span className="text-red-500">*</span></label>
            <input type="number" name="totalSpaces" value={form.totalSpaces} onChange={handleChange} required min="1" className={inputClass} placeholder="50" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Fee Per Hour (RWF) <span className="text-red-500">*</span></label>
            <input type="number" name="feePerHour" value={form.feePerHour} onChange={handleChange} required min="0" step="50" className={inputClass} placeholder="500" />
          </div>
        </div>
        <button type="submit" disabled={loading}
          className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-purple-400 text-white font-semibold py-3 rounded-xl transition text-sm mt-2">
          {loading ? 'Registering...' : 'Register Parking Space'}
        </button>
      </form>
    </div>
  );
}
