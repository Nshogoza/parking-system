import React, { useState, useEffect } from 'react';
import api from '../../utils/api';

export default function AvailableSpaces() {
  const [spaces,     setSpaces]     = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 9, totalPages: 0 });
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState('');

  const fetchSpaces = async (page = 1) => {
    setLoading(true); setError('');
    try {
      const res = await api.get(`/api/parking/available?page=${page}&limit=${pagination.limit}`);
      setSpaces(res.data.data);
      setPagination(res.data.pagination);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load parking spaces.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchSpaces(1); }, []);

  const occupancyPct = (space) =>
    Math.round(((space.total_spaces - space.available_spaces) / space.total_spaces) * 100);

  if (loading) return (
    <div className="flex items-center justify-center py-16 text-gray-400">
      <svg className="animate-spin w-6 h-6 mr-2" viewBox="0 0 24 24" fill="none">
        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
      </svg>
      Loading available spaces...
    </div>
  );

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">Available Parking Spaces</h2>
          <p className="text-sm text-gray-500 mt-0.5">{pagination.total} space(s) available</p>
        </div>
        <button onClick={() => fetchSpaces(pagination.page)}
          className="flex items-center gap-1.5 text-sm text-green-600 border border-green-300 px-3 py-1.5 rounded-lg hover:bg-green-50 transition">
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh
        </button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-xl mb-4 text-sm">{error}</div>
      )}

      {spaces.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          <svg className="w-16 h-16 mx-auto mb-3 opacity-40" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16" />
          </svg>
          <p className="font-medium">No available spaces at the moment.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {spaces.map((space) => {
            const pct = occupancyPct(space);
            const isFull = space.available_spaces === 0;
            return (
              <div key={space.id}
                className="border border-gray-200 rounded-2xl p-5 hover:shadow-md transition bg-white">
                <div className="flex items-start justify-between mb-3">
                  <span className="bg-blue-100 text-blue-700 text-xs font-bold px-2.5 py-1 rounded-lg font-mono">
                    {space.code}
                  </span>
                  <span className={`text-xs font-semibold px-2 py-1 rounded-full ${
                    isFull ? 'bg-red-100 text-red-600' : 'bg-green-100 text-green-700'
                  }`}>
                    {isFull ? 'Full' : `${space.available_spaces} free`}
                  </span>
                </div>

                <h3 className="font-bold text-gray-900 mb-0.5">{space.name}</h3>
                <p className="text-xs text-gray-500 flex items-center gap-1 mb-4">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  </svg>
                  {space.location}
                </p>

                <div className="space-y-2 text-xs text-gray-600 mb-4">
                  <div className="flex justify-between">
                    <span>Capacity</span>
                    <span className="font-semibold">{space.available_spaces} / {space.total_spaces} available</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Rate</span>
                    <span className="font-bold text-blue-700">
                      RWF {parseFloat(space.fee_per_hour).toLocaleString()} / hr
                    </span>
                  </div>
                </div>

                {/* Occupancy bar */}
                <div className="w-full bg-gray-100 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      pct >= 90 ? 'bg-red-500' : pct >= 60 ? 'bg-amber-400' : 'bg-green-500'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <p className="text-xs text-gray-400 mt-1 text-right">{pct}% occupied</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-100">
          <p className="text-sm text-gray-500">Page {pagination.page} of {pagination.totalPages}</p>
          <div className="flex gap-2">
            <button disabled={pagination.page <= 1} onClick={() => fetchSpaces(pagination.page - 1)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition">
              Previous
            </button>
            <button disabled={pagination.page >= pagination.totalPages} onClick={() => fetchSpaces(pagination.page + 1)}
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg disabled:opacity-40 hover:bg-gray-50 transition">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
