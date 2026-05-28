import React, { useState } from 'react';
import api from '../../utils/api';
import { useToast } from '../../context/ToastContext';

export default function CarEntry() {
  const [form,    setForm]    = useState({ plateNumber: '', parkingCode: '' });
  const [loading, setLoading] = useState(false);
  const [ticket,  setTicket]  = useState(null);
  const toast = useToast();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value.toUpperCase() });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setTicket(null);
    setLoading(true);
    try {
      const res = await api.post('/api/parking/entry', form);
      setTicket(res.data.ticket);
      toast.success(`Car ${form.plateNumber} registered in parking. Ticket: ${res.data.ticket.ticket_number}`);
      setForm({ plateNumber: '', parkingCode: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to register car entry.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = 'w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none transition text-sm font-mono tracking-wide';

  return (
    <div className="max-w-lg">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-900">Register Car Entry</h2>
        <p className="text-sm text-gray-500 mt-1">Enter vehicle details to generate a parking ticket.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Plate Number <span className="text-red-500">*</span></label>
          <input type="text" name="plateNumber" value={form.plateNumber} onChange={handleChange} required
            className={inputClass} placeholder="RAA 123 A" />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Parking Code <span className="text-red-500">*</span></label>
          <input type="text" name="parkingCode" value={form.parkingCode} onChange={handleChange} required
            className={inputClass} placeholder="PKA-001" />
        </div>
        <button type="submit" disabled={loading}
          className="w-full bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white font-semibold py-3 rounded-xl transition text-sm">
          {loading ? 'Registering...' : 'Register Entry & Generate Ticket'}
        </button>
      </form>

      {ticket && (
        <div className="border-2 border-dashed border-green-400 rounded-2xl overflow-hidden">
          <div className="bg-green-600 text-white p-4 text-center">
            <p className="text-xs font-medium uppercase tracking-widest opacity-80">Parking Ticket</p>
            <p className="text-2xl font-mono font-bold mt-1">{ticket.ticket_number}</p>
          </div>
          <div className="p-5 space-y-3 bg-white">
            {[
              ['Plate Number', ticket.plate_number],
              ['Parking',      ticket.parkingName],
              ['Location',     ticket.location],
              ['Entry Time',   new Date(ticket.entry_time).toLocaleString()],
              ['Rate',         `RWF ${parseFloat(ticket.feePerHour).toLocaleString()} / hour`],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between py-1.5 border-b border-gray-100 last:border-0">
                <span className="text-sm text-gray-500">{label}</span>
                <span className="text-sm font-semibold text-gray-800">{value}</span>
              </div>
            ))}
          </div>
          <div className="bg-green-50 px-5 py-3 text-center text-xs text-green-700 font-medium border-t border-green-200">
            Please keep this ticket. Present it on exit.
          </div>
        </div>
      )}
    </div>
  );
}
