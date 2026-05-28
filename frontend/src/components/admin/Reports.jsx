import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useToast } from '../../context/ToastContext';
import ConfirmModal from '../ui/ConfirmModal';

const formatDateTime = (dt) =>
  dt ? new Date(dt).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' }) : '—';

const formatAmount = (amount) =>
  amount && parseFloat(amount) > 0 ? `RWF ${parseFloat(amount).toLocaleString()}` : '—';

const TABS = [
  { id: 'all',    label: 'All Records',       endpoint: '/api/parking/reports',        badge: 'gray'   },
  { id: 'parked', label: 'Currently Parked',  endpoint: '/api/parking/reports/parked', badge: 'amber'  },
  { id: 'exited', label: 'Exited',            endpoint: '/api/parking/reports/exited', badge: 'green'  },
];

function ReportTable({ tab, onEdit, onDeleteRequest }) {
  const [data,       setData]       = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 0 });
  const [filters,    setFilters]    = useState({ startDate: '', endDate: '' });
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');

  const fetch = async (page = 1, startDate = '', endDate = '') => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ page, limit: 10 });
      if (startDate) params.append('startDate', startDate);
      if (endDate)   params.append('endDate',   endDate);
      const res = await api.get(`${tab.endpoint}?${params}`);
      setData(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load records.');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetch(1); }, [tab.id]);

  const showDateFilter = tab.id !== 'parked';

  return (
    <div>
      {/* Date filter (not shown for "currently parked") */}
      {showDateFilter && (
        <form onSubmit={(e) => { e.preventDefault(); fetch(1, filters.startDate, filters.endDate); }}
          className="flex flex-wrap items-end gap-3 p-4 bg-gray-50 rounded-xl border border-gray-200 mb-5">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Start Date</label>
            <input type="date" value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-purple-500" />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">End Date</label>
            <input type="date" value={filters.endDate} min={filters.startDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-purple-500" />
          </div>
          <button type="submit" className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg text-sm font-medium transition">Apply</button>
          <button type="button" onClick={() => { setFilters({ startDate: '', endDate: '' }); fetch(1); }}
            className="bg-gray-200 hover:bg-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm font-medium transition">Clear</button>
        </form>
      )}

      {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm">{error}</div>}

      <div className="flex items-center justify-between mb-3">
        <p className="text-sm text-gray-500">Total: <strong>{pagination.total}</strong></p>
        <button onClick={() => fetch(pagination.page, filters.startDate, filters.endDate)}
          className="text-xs text-purple-600 hover:underline">Refresh</button>
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Ticket #','Plate','Parking','Entry','Exit','Duration','Amount','Status','Actions'].map(h => (
                <th key={h} className="px-3 py-3 text-left text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={9} className="px-4 py-12 text-center text-gray-400">Loading...</td></tr>
            ) : data.length === 0 ? (
              <tr><td colSpan={9} className="px-4 py-12 text-center text-gray-400">No records found.</td></tr>
            ) : data.map((row) => {
              const isCompleted = !!row.exit_time;
              const hours = isCompleted
                ? `${Math.max(1, Math.ceil((new Date(row.exit_time) - new Date(row.entry_time)) / 3600000))}h`
                : '—';
              return (
                <tr key={row.id} className="hover:bg-gray-50 transition">
                  <td className="px-3 py-3 font-mono text-xs">{row.ticket_number}</td>
                  <td className="px-3 py-3 font-semibold">{row.plate_number}</td>
                  <td className="px-3 py-3 text-gray-600">{row.parking_name}</td>
                  <td className="px-3 py-3 text-gray-600 whitespace-nowrap">{formatDateTime(row.entry_time)}</td>
                  <td className="px-3 py-3 text-gray-600 whitespace-nowrap">{formatDateTime(row.exit_time)}</td>
                  <td className="px-3 py-3">{hours}</td>
                  <td className="px-3 py-3 font-medium">{formatAmount(row.charged_amount)}</td>
                  <td className="px-3 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${isCompleted ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                      {isCompleted ? 'Exited' : 'Parked'}
                    </span>
                  </td>
                  <td className="px-3 py-3">
                    <div className="flex gap-1">
                      <button onClick={() => onEdit(row, () => fetch(pagination.page, filters.startDate, filters.endDate))}
                        className="px-2 py-1 text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition">Edit</button>
                      <button onClick={() => onDeleteRequest(row.id, row.plate_number, () => fetch(pagination.page, filters.startDate, filters.endDate))}
                        className="px-2 py-1 text-xs bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition">Delete</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
          <p className="text-sm text-gray-500">Page {pagination.page} of {pagination.totalPages}</p>
          <div className="flex gap-2">
            <button disabled={pagination.page <= 1} onClick={() => fetch(pagination.page - 1, filters.startDate, filters.endDate)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50">Previous</button>
            <button disabled={pagination.page >= pagination.totalPages} onClick={() => fetch(pagination.page + 1, filters.startDate, filters.endDate)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50">Next</button>
          </div>
        </div>
      )}
    </div>
  );
}

function EditEntryModal({ entry, onClose, onSaved, toast }) {
  const [form, setForm] = useState({
    plateNumber:   entry.plate_number,
    entryTime:     entry.entry_time ? new Date(entry.entry_time).toISOString().slice(0,16) : '',
    exitTime:      entry.exit_time  ? new Date(entry.exit_time).toISOString().slice(0,16)  : '',
    chargedAmount: entry.charged_amount || '',
  });
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      await api.put(`/api/parking/entries/${entry.id}`, {
        plateNumber:   form.plateNumber,
        entryTime:     form.entryTime,
        exitTime:      form.exitTime || undefined,
        chargedAmount: form.chargedAmount !== '' ? parseFloat(form.chargedAmount) : undefined,
      });
      toast.success(`Entry for ${form.plateNumber} updated successfully.`);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed.');
    } finally { setLoading(false); }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-gray-900">Edit Entry</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl font-bold">×</button>
        </div>
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg mb-4 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Plate Number</label>
            <input value={form.plateNumber} onChange={(e) => setForm({...form, plateNumber: e.target.value.toUpperCase()})}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-purple-500 text-sm font-mono" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Entry Time</label>
            <input type="datetime-local" value={form.entryTime} onChange={(e) => setForm({...form, entryTime: e.target.value})}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-purple-500 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Exit Time <span className="text-gray-400">(leave blank if still parked)</span></label>
            <input type="datetime-local" value={form.exitTime} onChange={(e) => setForm({...form, exitTime: e.target.value})}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-purple-500 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Charged Amount (RWF)</label>
            <input type="number" min="0" step="0.01" value={form.chargedAmount} onChange={(e) => setForm({...form, chargedAmount: e.target.value})}
              className="w-full px-3 py-2.5 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-purple-500 text-sm" />
          </div>
          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-2.5 border border-gray-300 rounded-xl text-sm font-medium hover:bg-gray-50 transition">Cancel</button>
            <button type="submit" disabled={loading} className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-sm font-medium transition disabled:opacity-50">
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Reports() {
  const [activeTab,    setActiveTab]    = useState('all');
  const [editingEntry, setEditingEntry] = useState(null);
  const [editCallback, setEditCallback] = useState(null);
  const [confirm,      setConfirm]      = useState(null); // { id, plate, refresh }
  const toast = useToast();

  const handleEdit = (entry, refresh) => {
    setEditingEntry(entry);
    setEditCallback(() => refresh);
  };

  const handleDeleteRequest = (id, plate, refresh) => {
    setConfirm({ id, plate, refresh });
  };

  const handleDeleteConfirmed = async () => {
    const { id, plate, refresh } = confirm;
    setConfirm(null);
    try {
      await api.delete(`/api/parking/entries/${id}`);
      toast.success(`Entry for vehicle ${plate} has been deleted.`);
      refresh();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
    }
  };

  const currentTab = TABS.find(t => t.id === activeTab);

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-gray-900">Parking Reports</h2>
        <p className="text-sm text-gray-500 mt-1">View and manage all vehicle records.</p>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-2 mb-6 border-b border-gray-200">
        {TABS.map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`px-5 py-2.5 text-sm font-medium rounded-t-lg transition border-b-2 -mb-px ${
              activeTab === tab.id
                ? 'border-purple-600 text-purple-700 bg-purple-50'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}>
            {tab.label}
          </button>
        ))}
      </div>

      <ReportTable key={activeTab} tab={currentTab} onEdit={handleEdit} onDeleteRequest={handleDeleteRequest} />

      {editingEntry && (
        <EditEntryModal
          entry={editingEntry}
          toast={toast}
          onClose={() => setEditingEntry(null)}
          onSaved={() => { if (editCallback) editCallback(); }}
        />
      )}

      {confirm && (
        <ConfirmModal
          title="Delete Entry"
          message={`Are you sure you want to delete the entry for vehicle "${confirm.plate}"? This cannot be undone.`}
          confirmLabel="Yes, Delete"
          onConfirm={handleDeleteConfirmed}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
