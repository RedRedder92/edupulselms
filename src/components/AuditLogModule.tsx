import React from 'react';
import { ShieldAlert } from 'lucide-react';
import { useLms } from '../context/LmsContext';
import { formatDateTime } from '../utils/formatters';

export const AuditLogModule: React.FC = () => {
  const { store } = useLms();

  return (
    <div className="surface-card bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold text-base flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-teal-600" /> Audit Log Aktivitas Penting
        </h3>
        <span className="text-xs text-slate-500">{store.activity_logs.length} entri tercatat</span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b text-left text-slate-500">
              <th className="py-2">Waktu</th>
              <th className="py-2">Pelaku</th>
              <th className="py-2">Aksi</th>
              <th className="py-2">Entitas</th>
              <th className="py-2">Detail</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {store.activity_logs.map((log) => (
              <tr key={log.id}>
                <td className="py-2 text-slate-500 whitespace-nowrap">{formatDateTime(log.created_at)}</td>
                <td className="py-2 font-semibold">{log.actor_name}</td>
                <td className="py-2 font-mono text-[11px] text-teal-700">{log.action}</td>
                <td className="py-2 text-slate-600">{log.entity_type}</td>
                <td className="py-2 text-slate-500 font-mono text-[11px] truncate max-w-xs">
                  {JSON.stringify(log.metadata || {})}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
