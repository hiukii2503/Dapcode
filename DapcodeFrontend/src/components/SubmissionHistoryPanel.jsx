import React, { useState } from 'react';
import { Spinner } from 'react-bootstrap';
import {
  Clock,
  Cpu,
  Code2,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Copy,
  Check,
  ArrowUpRight,
  Lock,
} from 'lucide-react';

const LANGUAGE_LABELS = {
  71: 'Python 3',
  62: 'Java',
  54: 'C++ 17',
};

const STATUS_META = {
  ACCEPTED: { label: 'Accepted', cls: 'bg-success-subtle text-success-emphasis border-success-subtle' },
  WRONG_ANSWER: { label: 'Wrong Answer', cls: 'bg-danger-subtle text-danger-emphasis border-danger-subtle' },
  TIME_LIMIT_EXCEEDED: { label: 'Time Limit Exceeded', cls: 'bg-primary-subtle text-primary-emphasis border-primary-subtle' },
  COMPILATION_ERROR: { label: 'Compile Error', cls: 'bg-primary-subtle text-primary-emphasis border-primary-subtle' },
  RUNTIME_ERROR_NZEC: { label: 'Runtime Error', cls: 'bg-danger-subtle text-danger-emphasis border-danger-subtle' },
  PENDING: { label: 'Pending', cls: 'bg-secondary-subtle text-body-secondary border-secondary-subtle' },
};

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
  });
}

export default function SubmissionHistoryPanel({
  user,
  submissions = [],
  isLoading,
  error,
  onRefresh,
  onOpenAuth,
  onLoadToEditor,
}) {
  const [expandedId, setExpandedId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  if (!user) {
    return (
      <div className="rounded-3 border bg-body-tertiary p-4 text-center d-flex flex-column align-items-center gap-3">
        <Lock size={20} className="text-body-secondary opacity-75" />
        <p className="fs-xs text-body-secondary mb-0">
          Đăng nhập để lưu và xem lại toàn bộ lịch sử nộp bài của bạn.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="btn btn-sm btn-contrast fs-xs px-3"
        >
          Đăng nhập ngay
        </button>
      </div>
    );
  }

  const handleCopy = (e, sub) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(sub.sourceCode || '');
    setCopiedId(sub.id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex align-items-center justify-content-between">
        <span className="fs-xs fw-medium text-body-secondary">
          Lịch sử nộp bài ({submissions.length})
        </span>
        <button
          type="button"
          disabled={isLoading}
          onClick={onRefresh}
          className="icon-btn w-auto px-2 fs-2xs"
          style={{ height: 26 }}
        >
          {isLoading ? (
            <Spinner animation="border" size="sm" style={{ width: 12, height: 12 }} />
          ) : (
            <RefreshCw size={12} />
          )}
          <span>Làm mới</span>
        </button>
      </div>

      {error && (
        <div className="rounded-2 border border-danger-subtle bg-danger-subtle text-danger-emphasis p-3 fs-xs">
          {error}
        </div>
      )}

      {isLoading && submissions.length === 0 ? (
        <div className="d-flex align-items-center justify-content-center py-5 fs-xs text-body-secondary gap-2">
          <Spinner animation="border" size="sm" />
          <span>Đang tải lịch sử nộp...</span>
        </div>
      ) : submissions.length === 0 ? (
        <div className="rounded-2 border bg-body-tertiary p-3 fs-xs text-body-secondary">
          Chưa có lượt nộp bài nào được ghi nhận cho bài toán này.
        </div>
      ) : (
        <div className="d-flex flex-column gap-2">
          {submissions.map((sub) => {
            const statusKey = (sub.status || '').toUpperCase();
            const meta = STATUS_META[statusKey] || {
              label: sub.status || 'Unknown',
              cls: 'bg-secondary-subtle text-body-secondary border-secondary-subtle',
            };
            const isOpen = expandedId === sub.id;
            const runtimeText = sub.totalRuntimeMs != null ? `${Math.round(sub.totalRuntimeMs)} ms` : '—';
            const memText = sub.maxMemoryKb ? `${(sub.maxMemoryKb / 1024).toFixed(1)} MB` : '—';

            return (
              <div
                key={sub.id}
                className="rounded-3 border bg-surface overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : sub.id)}
                  className="w-100 d-flex align-items-center justify-content-between gap-2 px-3 py-2 text-start border-0 bg-transparent hover-bg cursor-pointer"
                >
                  <div className="d-flex align-items-center gap-2 min-w-0">
                    {isOpen ? (
                      <ChevronDown size={14} className="text-body-secondary flex-shrink-0" />
                    ) : (
                      <ChevronRight size={14} className="text-body-secondary flex-shrink-0" />
                    )}
                    <span className={`badge rounded-1 border fw-semibold fs-2xs px-2 py-1 ${meta.cls}`}>
                      {meta.label}
                    </span>
                    <span className="d-inline-flex align-items-center gap-1 rounded-1 bg-body-secondary px-2 py-1 fs-2xs fw-medium text-body-secondary">
                      <Code2 size={12} />
                      <span>{LANGUAGE_LABELS[sub.languageId] || `Lang #${sub.languageId}`}</span>
                    </span>
                  </div>

                  <div className="d-flex align-items-center gap-2 fs-2xs text-body-secondary flex-shrink-0">
                    <span className="d-inline-flex align-items-center gap-1" title="Thời gian chạy">
                      <Clock size={12} />
                      <span>{runtimeText}</span>
                    </span>
                    <span className="d-none d-sm-inline-flex align-items-center gap-1" title="Bộ nhớ">
                      <Cpu size={12} />
                      <span>{memText}</span>
                    </span>
                    <span className="opacity-75">{formatDateTime(sub.createdAt)}</span>
                  </div>
                </button>

                {isOpen && (
                  <div className="border-top bg-body-tertiary p-3 d-flex flex-column gap-2">
                    <div className="d-flex align-items-center justify-content-between gap-2">
                      <span className="fs-2xs fw-medium text-body-secondary">
                        Mã nguồn đã nộp
                      </span>
                      <div className="d-flex align-items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => handleCopy(e, sub)}
                          className="btn btn-sm bg-surface border d-inline-flex align-items-center gap-1 px-2 py-1 fs-2xs text-body-secondary hover-bg"
                        >
                          {copiedId === sub.id ? (
                            <Check size={12} className="text-success" />
                          ) : (
                            <Copy size={12} />
                          )}
                          <span>{copiedId === sub.id ? 'Đã copy' : 'Copy'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onLoadToEditor(sub)}
                          className="btn btn-sm btn-contrast d-inline-flex align-items-center gap-1 px-2 py-1 fs-2xs"
                        >
                          <ArrowUpRight size={12} />
                          <span>Nạp vào Editor</span>
                        </button>
                      </div>
                    </div>
                    <pre
                      className="overflow-auto rounded-2 border bg-surface p-3 mb-0 font-monospace fs-2xs text-body"
                      style={{ maxHeight: 256, lineHeight: 1.55, whiteSpace: 'pre' }}
                    >
                      {sub.sourceCode || ''}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
