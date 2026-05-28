import React, { useState, useEffect } from 'react';
import api from '../../utils/api';
import { useToast } from '../../context/ToastContext';
import ConfirmModal from '../ui/ConfirmModal';

function EditSpaceModal({ space, onClose, onSaved }) {
  const [form, setForm] = useState({
    name:        space.name,
    location:    space.location,
    totalSpaces: space.total_spaces,
    feePerHour:  space.fee_per_hour,
  });
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');
  const toast = useToast();

  const handleSubmit = async (e) => {
    e.preventDefault(); setError(''); setLoading(true);
    try {
      await api.put(`/api/parking/spaces/${space.id}`, {
        name:        form.name,
        location:    form.location,
        totalSpaces: parseInt(form.totalSpaces),
        feePerHour:  parseFloat(form.feePerHour),
      });
      toast.success(`Parking space "${space.code}" updated successfully.`);
      onSaved();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || 'Update failed.');
    } finally { setLoading(false); }
  };

  const inputClass = 'w-full px-3 py-2.5 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-purple-500 text-sm';

  return (
    <div className="fixed inset-0 bg-black bg-opacity-40 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-lg font-bold text-gray-900">Edit Parking Space</h3>
            <p className="text-xs text-gray-500 font-mono mt-0.5">{space.code}</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl font-bold leading-none">×</button>
        </div>
        {error && <div className="bg-red-50 border border-red-200 text-red-700 px-3 py-2 rounded-lg mb-4 text-sm">{error}</div>}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
            <input value={form.name} onChange={(e) => setForm({...form, name: e.target.value})} required className={inputClass} />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
            <input value={form.location} onChange={(e) => setForm({...form, location: e.target.value})} required className={inputClass} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Total Spaces</label>
              <input type="number" min="1" value={form.totalSpaces} onChange={(e) => setForm({...form, totalSpaces: e.target.value})} required className={inputClass} />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fee/Hour (RWF)</label>
              <input type="number" min="0" step="50" value={form.feePerHour} onChange={(e) => setForm({...form, feePerHour: e.target.value})} required className={inputClass} />
            </div>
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

export default function ManageSpaces() {
  const [spaces,     setSpaces]     = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 0 });
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');
  const [editing,    setEditing]    = useState(null);
  const [confirm,    setConfirm]    = useState(null); // { id, code }
  const toast = useToast();

  const fetchSpaces = async (page = 1) => {
    setLoading(true); setError('');
    try {
      const res = await api.get(`/api/parking/spaces?page=${page}&limit=10`);
      setSpaces(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load spaces.');
    } finally { setLoading(false); }
  };

  useEffect(() => { fetchSpaces(1); }, []);

  const handleDeleteConfirmed = async () => {
    const { id, code } = confirm;
    setConfirm(null);
    try {
      await api.delete(`/api/parking/spaces/${id}`);
      toast.success(`Parking space "${code}" has been deleted.`);
      fetchSpaces(pagination.page);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Manage Parking Spaces</h2>
          <p className="text-sm text-gray-500 mt-1">Edit or remove existing parking locations.</p>
        </div>
        <button onClick={() => fetchSpaces(pagination.page)} className="text-sm text-purple-600 hover:underline">Refresh</button>
      </div>

      {error && <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm">{error}</div>}

      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              {['Code','Name','Location','Total','Available','Fee/Hr','Actions'].map(h => (
                <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-gray-400">Loading...</td></tr>
            ) : spaces.length === 0 ? (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-gray-400">No parking spaces registered yet.</td></tr>
            ) : spaces.map((space) => (
              <tr key={space.id} className="hover:bg-gray-50 transition">
                <td className="px-4 py-3 font-mono text-xs font-bold text-blue-700">{space.code}</td>
                <td className="px-4 py-3 font-medium">{space.name}</td>
                <td className="px-4 py-3 text-gray-600">{space.location}</td>
                <td className="px-4 py-3 text-center">{space.total_spaces}</td>
                <td className="px-4 py-3 text-center">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${space.available_spaces === 0 ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-700'}`}>
                    {space.available_spaces}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-blue-700">RWF {parseFloat(space.fee_per_hour).toLocaleString()}</td>
                <td className="px-4 py-3">
                  <div className="flex gap-1">
                    <button onClick={() => setEditing(space)}
                      className="px-3 py-1 text-xs bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-lg transition font-medium">Edit</button>
                    <button onClick={() => setConfirm({ id: space.id, code: space.code })}
                      className="px-3 py-1 text-xs bg-red-50 text-red-600 hover:bg-red-100 rounded-lg transition font-medium">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
          <p className="text-sm text-gray-500">Page {pagination.page} of {pagination.totalPages}</p>
          <div className="flex gap-2">
            <button disabled={pagination.page <= 1} onClick={() => fetchSpaces(pagination.page - 1)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50">Previous</button>
            <button disabled={pagination.page >= pagination.totalPages} onClick={() => fetchSpaces(pagination.page + 1)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50">Next</button>
          </div>
        </div>
      )}

      {editing && (
        <EditSpaceModal space={editing} onClose={() => setEditing(null)} onSaved={() => fetchSpaces(pagination.page)} />
      )}

      {confirm && (
        <ConfirmModal
          title="Delete Parking Space"
          message={`Are you sure you want to delete parking space "${confirm.code}"? This action cannot be undone.`}
          confirmLabel="Yes, Delete"
          onConfirm={handleDeleteConfirmed}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
