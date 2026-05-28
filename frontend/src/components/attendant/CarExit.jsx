import React, { useState } from 'react';
import api from '../../utils/api';
import { useToast } from '../../context/ToastContext';

export default function CarExit() {
  const [ticketNumber, setTicketNumber] = useState('');
  const [loading,      setLoading]      = useState(false);
  const [bill,         setBill]         = useState(null);
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBill(null);
    setLoading(true);
    try {
      const res = await api.post('/api/parking/exit', { ticketNumber: ticketNumber.toUpperCase() });
      setBill(res.data.bill);
      toast.success(`Car ${res.data.bill.plate_number} exited. Total charged: RWF ${parseFloat(res.data.bill.chargedAmount).toLocaleString()}`);
      setTicketNumber('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to process car exit.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg">
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-900">Process Car Exit</h2>
        <p className="text-sm text-gray-500 mt-1">Enter the ticket number to calculate the parking fee.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1.5">Ticket Number <span className="text-red-500">*</span></label>
          <input type="text" value={ticketNumber} onChange={(e) => setTicketNumber(e.target.value.toUpperCase())} required
            className="w-full px-4 py-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-orange-500 focus:border-transparent outline-none transition text-sm font-mono tracking-wide"
            placeholder="TKT-XXXXXXXX" />
        </div>
        <button type="submit" disabled={loading}
          className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white font-semibold py-3 rounded-xl transition text-sm">
          {loading ? 'Processing...' : 'Process Exit & Calculate Bill'}
        </button>
      </form>

      {bill && (
        <div className="border-2 border-dashed border-orange-400 rounded-2xl overflow-hidden">
          <div className="bg-orange-500 text-white p-4 text-center">
            <p className="text-xs font-medium uppercase tracking-widest opacity-80">Parking Bill</p>
            <p className="font-mono text-sm mt-1 opacity-90">{bill.ticket_number}</p>
          </div>
          <div className="p-5 space-y-3 bg-white">
            {[
              ['Plate Number', bill.plate_number],
              ['Parking',      bill.parkingName],
              ['Entry Time',   new Date(bill.entry_time).toLocaleString()],
              ['Exit Time',    new Date(bill.exit_time).toLocaleString()],
              ['Duration',     `${bill.hoursParked} hour${bill.hoursParked !== 1 ? 's' : ''} (billed)`],
              ['Rate',         `RWF ${parseFloat(bill.feePerHour).toLocaleString()} / hour`],
            ].map(([label, value]) => (
              <div key={label} className="flex items-center justify-between py-1.5 border-b border-gray-100">
                <span className="text-sm text-gray-500">{label}</span>
                <span className="text-sm font-semibold text-gray-800">{value}</span>
              </div>
            ))}
          </div>
          <div className="bg-orange-50 px-5 py-4 flex items-center justify-between border-t border-orange-200">
            <span className="font-bold text-gray-800 text-base">Total Amount Due</span>
            <span className="font-extrabold text-2xl text-orange-600">RWF {parseFloat(bill.chargedAmount).toLocaleString()}</span>
          </div>
        </div>
      )}
    </div>
  );
}
