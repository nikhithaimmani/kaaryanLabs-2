import React from 'react';
import { Inbox } from 'lucide-react';

export function statusColorClass(status: string): string {
  const s = status.toLowerCase();
  if (
    s === 'approved' ||
    s === 'checked in' ||
    s === 'open' ||
    s === 'on duty' ||
    s === 'returned' ||
    s === 'resolved' ||
    s === 'authorized' ||
    s === 'active' ||
    s === 'active permit' ||
    s === 'inside campus'
  ) {
    return 'text-emerald-700';
  }
  if (
    s === 'pending' ||
    s === 'used' ||
    s === 'under review' ||
    s === 'assigned' ||
    s === 'restricted' ||
    s === 'on break' ||
    s === 'warning' ||
    s === 'medium' ||
    s === 'high' ||
    s === 'official duty'
  ) {
    return 'text-amber-700';
  }
  if (
    s === 'rejected' ||
    s === 'expired' ||
    s === 'closed' ||
    s === 'critical' ||
    s === 'emergency' ||
    s === 'emergency lockdown' ||
    s === 'revoked' ||
    s === 'flagged' ||
    s === 'absent' ||
    s === 'overdue'
  ) {
    return 'text-rose-700';
  }
  return 'text-slate-600';
}

export const StatusLabel: React.FC<{ status: string }> = ({ status }) => (
  <span className={`text-xs font-semibold whitespace-nowrap ${statusColorClass(status)}`}>
    {status}
  </span>
);

export const DataSourceInline: React.FC<{ source: string }> = ({ source }) => (
  <span className="text-[11px] text-slate-400 whitespace-nowrap">
    {source === 'sample_demo' || source === 'sample_erp' ? 'Sample Demo' : 'Live ERP'}
  </span>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="py-12 px-6 text-center bg-white border border-slate-200 rounded-xl">
    <div className="mx-auto w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center text-slate-500 mb-3">
      <Inbox className="w-5 h-5" />
    </div>
    <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
    <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">{description}</p>
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const TableSkeleton: React.FC<{ rows?: number }> = ({ rows = 5 }) => (
  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
    <div className="divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="px-4 py-3 flex items-center gap-4 animate-pulse">
          <div className="h-3.5 bg-slate-200 rounded w-24" />
          <div className="h-3.5 bg-slate-100 rounded w-40" />
          <div className="h-3.5 bg-slate-100 rounded w-32 ml-auto" />
          <div className="h-3.5 bg-slate-200 rounded w-20" />
        </div>
      ))}
    </div>
  </div>
);

export const PaginationBar: React.FC<{
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (p: number) => void;
}> = ({ page, pageSize, total, onPageChange }) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div className="flex items-center justify-between px-4 py-3 bg-white border-t border-slate-200 text-xs text-slate-600">
      <span className="tabular-nums">
        Showing {start}–{end} of {total} records
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="px-3 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
        >
          Previous
        </button>
        <span className="font-mono tabular-nums px-2">
          {page} / {totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="px-3 py-1.5 border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap"
        >
          Next
        </button>
      </div>
    </div>
  );
};
