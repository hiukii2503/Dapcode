import { useEffect, useState, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Spinner as BsSpinner } from 'react-bootstrap';
import { Plus, Search, Pencil, Trash2, FlaskConical, History, Code2 } from 'lucide-react';
import {
  adminGetProblems,
  adminGetProblemById,
  adminGetProblemSubmissions,
  createProblem,
  updateProblem,
  deleteProblem,
  errMsg,
} from '../../api/admin';
import { clearProblemsCache } from '../../api/problems';
import MarkdownRenderer from '../../components/MarkdownRenderer';
import DifficultyBadge from '../../components/DifficultyBadge';
import {
  Card,
  PageHeader,
  Field,
  Dialog,
  ConfirmDialog,
  Toggle,
  Pagination,
  Spinner,
  Empty,
  Badge,
  useToast,
  inputCls,
  selectCls,
  btnPrimary,
  btnGhost,
  iconBtn,
} from '../../components/admin/AdminUi';

const SUB_LANGS = { 71: 'Python', 62: 'Java', 54: 'C++' };
const subStatusTone = (s) => (s === 'ACCEPTED' ? 'green' : s === 'PENDING' || s === 'RUNNING' ? 'orange' : 'red');

const LANGS = [
  { key: 'python', label: 'Python' },
  { key: 'java', label: 'Java' },
  { key: 'cpp', label: 'C++' },
];

const emptyForm = {
  title: '',
  slug: '',
  difficulty: 'Easy',
  category: '',
  timeLimitMs: 2000,
  memoryMb: 256,
  isPublished: true,
  description: '',
  code: { python: '', java: '', cpp: '' },
};

function ProblemEditor({ open, problem, categories, onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(problem);
  const [form, setForm] = useState(emptyForm);
  const [tab, setTab] = useState('description');
  const [lang, setLang] = useState('python');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setTab('description');
    setLang('python');
    if (!problem) {
      setForm(emptyForm);
      setLoading(false);
      return;
    }
    setLoading(true);
    adminGetProblemById(problem.id)
      .then((d) => {
        if (cancelled) return;
        setForm({
          title: d.title || '',
          slug: d.slug || '',
          difficulty: d.difficulty || 'Easy',
          category: d.category || '',
          timeLimitMs: d.timeLimitMs ?? 2000,
          memoryMb: Math.round((d.memoryLimitKb ?? 262144) / 1024),
          isPublished: d.isPublished ?? d.published ?? true,
          description: d.descriptionMarkdown || '',
          code: { python: '', java: '', cpp: '', ...(d.starterCode || {}) },
        });
      })
      .catch((e) => {
        if (cancelled) return;
        toast.push('error', errMsg(e, 'Không tải được chi tiết bài tập'));
        onClose();
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, problem, toast, onClose]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async () => {
    if (!form.title.trim() || !form.description.trim()) {
      toast.push('error', 'Tiêu đề và mô tả đề bài là bắt buộc');
      return;
    }
    const starter = {};
    LANGS.forEach((l) => {
      if (form.code[l.key]?.trim()) starter[l.key] = form.code[l.key];
    });
    const body = {
      title: form.title.trim(),
      difficulty: form.difficulty,
      category: form.category.trim() || null,
      descriptionMarkdown: form.description,
      timeLimitMs: Number(form.timeLimitMs) || 2000,
      memoryLimitKb: (Number(form.memoryMb) || 256) * 1024,
      starterCode: Object.keys(starter).length ? JSON.stringify(starter) : null,
      isPublished: form.isPublished,
    };
    if (body.isPublished === undefined) delete body.isPublished;
    setSaving(true);
    try {
      if (isEdit) await updateProblem(problem.id, body);
      else await createProblem({ ...body, isPublished: body.isPublished ?? true, slug: form.slug.trim() || undefined });
      clearProblemsCache();
      toast.push('success', isEdit ? 'Đã cập nhật bài tập' : 'Đã tạo bài tập mới');
      onSaved();
    } catch (e) {
      toast.push('error', errMsg(e));
    } finally {
      setSaving(false);
    }
  };

  const tabCls = (t) => `nav-link cursor-pointer ${tab === t ? 'active' : ''}`;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="xl"
      title={isEdit ? `Chỉnh sửa: ${problem.title}` : 'Thêm bài tập mới'}
      footer={
        <>
          <button type="button" className={btnGhost} onClick={onClose}>
            Hủy
          </button>
          <button type="button" className={btnPrimary} onClick={save} disabled={saving || loading}>
            {saving && <BsSpinner animation="border" size="sm" />}
            {isEdit ? 'Lưu thay đổi' : 'Tạo bài tập'}
          </button>
        </>
      }
    >
      {loading ? (
        <Spinner label="Đang tải chi tiết bài tập..." />
      ) : (
        <div className="d-flex flex-column gap-3">
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <Field label="Tiêu đề *">
                <input className={inputCls} value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="Two Sum" />
              </Field>
            </div>
            <div className="col-12 col-md-3">
              <Field label="Slug" hint={isEdit ? 'Không đổi được slug' : 'Để trống để tự sinh từ tiêu đề'}>
                <input
                  className={`${inputCls} ${isEdit ? 'opacity-75' : ''}`}
                  value={form.slug}
                  disabled={isEdit}
                  onChange={(e) => set('slug', e.target.value)}
                  placeholder="two-sum"
                />
              </Field>
            </div>
            <div className="col-12 col-md-3">
              <Field label="Độ khó">
                <select className={selectCls} value={form.difficulty} onChange={(e) => set('difficulty', e.target.value)}>
                  <option>Easy</option>
                  <option>Medium</option>
                  <option>Hard</option>
                </select>
              </Field>
            </div>
            <div className="col-12 col-md-3">
              <Field label="Chủ đề">
                <input className={inputCls} list="admin-categories" value={form.category} onChange={(e) => set('category', e.target.value)} placeholder="Arrays & Hashing" />
                <datalist id="admin-categories">
                  {categories.map((c) => (
                    <option key={c} value={c} />
                  ))}
                </datalist>
              </Field>
            </div>
            <div className="col-12 col-md-3">
              <Field label="Giới hạn thời gian (ms)">
                <input type="number" min={100} max={15000} className={inputCls} value={form.timeLimitMs} onChange={(e) => set('timeLimitMs', e.target.value)} />
              </Field>
            </div>
            <div className="col-12 col-md-3">
              <Field label="Giới hạn bộ nhớ (MB)">
                <input type="number" min={16} max={2560} className={inputCls} value={form.memoryMb} onChange={(e) => set('memoryMb', e.target.value)} />
              </Field>
            </div>
            <div className="col-12 col-md-3 d-flex align-items-end pb-2">
              <Toggle
                checked={form.isPublished ?? true}
                onChange={(v) => set('isPublished', v)}
                label={form.isPublished ? 'Công khai' : 'Bản nháp'}
              />
            </div>
          </div>

          <div>
            <div className="nav nav-pills nav-soft d-inline-flex bg-body-tertiary rounded-2 p-1">
              <button type="button" className={tabCls('description')} onClick={() => setTab('description')}>
                Đề bài (Markdown)
              </button>
              <button type="button" className={tabCls('starter')} onClick={() => setTab('starter')}>
                Starter code
              </button>
            </div>
          </div>

          {tab === 'description' ? (
            <div className="row g-3">
              <div className="col-12 col-lg-6">
                <textarea
                  className={`${inputCls} font-monospace fs-xs lh-lg`}
                  style={{ height: 360, resize: 'none' }}
                  value={form.description}
                  onChange={(e) => set('description', e.target.value)}
                  placeholder="Viết mô tả đề bài bằng Markdown..."
                />
              </div>
              <div className="col-12 col-lg-6">
                <div className="overflow-y-auto rounded-2 border p-3" style={{ height: 360 }}>
                  {form.description ? (
                    <MarkdownRenderer content={form.description} />
                  ) : (
                    <p className="mb-0 text-body-secondary">Xem trước sẽ hiển thị ở đây.</p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-2 d-flex gap-1">
                {LANGS.map((l) => (
                  <button
                    key={l.key}
                    type="button"
                    onClick={() => setLang(l.key)}
                    className={`btn btn-sm rounded-pill ${lang === l.key ? 'btn-contrast' : 'btn-ghost'}`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <textarea
                className={`${inputCls} font-monospace fs-xs lh-lg`}
                style={{ height: 320, resize: 'none' }}
                value={form.code[lang]}
                onChange={(e) => set('code', { ...form.code, [lang]: e.target.value })}
                placeholder={`Mã khởi đầu cho ${LANGS.find((l) => l.key === lang).label}...`}
                spellCheck={false}
              />
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}

function ProblemSubmissionsDialog({ open, problem, onClose }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(0);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    if (open) {
      setData(null);
      setStatus('');
      setPage(0);
      setExpandedId(null);
    }
  }, [open, problem?.id]);

  useEffect(() => {
    if (!open || !problem?.id) return;
    let active = true;
    setLoading(true);
    setError('');

    adminGetProblemSubmissions(problem.id, {
      page,
      size: 10,
      status: status || undefined,
    })
      .then((res) => {
        if (active) setData(res);
      })
      .catch((e) => {
        if (active) setError(errMsg(e, 'Không tải được lịch sử lượt làm của bài tập'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, problem?.id, page, status]);

  const items = data?.content || [];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={problem ? `Lượt làm bài — ${problem.title}` : 'Lượt làm bài'}
      size="xl"
    >
      <div className="d-flex flex-column gap-3">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2">
            <select
              className={`${selectCls} form-select-sm w-auto`}
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(0);
                setExpandedId(null);
              }}
            >
              <option value="">Mọi trạng thái</option>
              <option value="ACCEPTED">ACCEPTED</option>
              <option value="WRONG_ANSWER">WRONG_ANSWER</option>
              <option value="TIME_LIMIT_EXCEEDED">TIME_LIMIT_EXCEEDED</option>
              <option value="RUNTIME_ERROR">RUNTIME_ERROR</option>
              <option value="COMPILATION_ERROR">COMPILATION_ERROR</option>
              <option value="PENDING">PENDING</option>
            </select>
            {problem && <DifficultyBadge difficulty={problem.difficulty} size="xs" />}
          </div>

          <span className="fs-xs text-body-secondary">
            Tổng cộng: <strong className="text-body-emphasis">{data?.totalElements ?? 0}</strong> lượt nộp
          </span>
        </div>

        {loading && !data ? (
          <Spinner label="Đang tải danh sách lượt nộp..." />
        ) : error ? (
          <div className="alert alert-danger mb-0 fs-xs">{error}</div>
        ) : items.length === 0 ? (
          <Empty>Chưa có lượt nộp bài nào phù hợp.</Empty>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="bg-body-tertiary fs-xs text-body-secondary">
                <tr>
                  <th>Học viên</th>
                  <th>Kết quả</th>
                  <th className="d-none d-sm-table-cell">Ngôn ngữ</th>
                  <th className="d-none d-md-table-cell">Runtime / RAM</th>
                  <th>Thời gian nộp</th>
                  <th className="text-end">Mã nguồn</th>
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-50' : ''}>
                {items.map((s) => {
                  const sid = s.submissionId || s.id;
                  const isExpanded = expandedId === sid;
                  return (
                    <React.Fragment key={sid}>
                      <tr>
                        <td>
                          <div className="d-flex align-items-center gap-2">
                            <div className="avatar avatar-sm">
                              {s.avatarUrl ? (
                                <img src={s.avatarUrl} alt={s.username} referrerPolicy="no-referrer" />
                              ) : (
                                (s.username || 'U').charAt(0).toUpperCase()
                              )}
                            </div>
                            <div>
                              <div className="fw-medium text-body-emphasis fs-xs">{s.username || 'Ẩn danh'}</div>
                              {s.email && <div className="fs-2xs text-body-secondary">{s.email}</div>}
                            </div>
                          </div>
                        </td>
                        <td>
                          <Badge tone={subStatusTone(s.status)}>{s.status}</Badge>
                        </td>
                        <td className="d-none d-sm-table-cell fs-xs text-body-secondary">
                          {SUB_LANGS[s.languageId] || `ID ${s.languageId}`}
                        </td>
                        <td className="d-none d-md-table-cell fs-xs text-body-secondary">
                          {s.totalRuntimeMs != null ? `${Math.round(s.totalRuntimeMs)} ms` : '—'}
                          {s.maxMemoryKb != null ? ` · ${(s.maxMemoryKb / 1024).toFixed(1)} MB` : ''}
                        </td>
                        <td className="fs-xs text-body-secondary">
                          {s.createdAt ? new Date(s.createdAt).toLocaleString('vi-VN') : '—'}
                        </td>
                        <td className="text-end">
                          {s.sourceCode ? (
                            <button
                              type="button"
                              onClick={() => setExpandedId(isExpanded ? null : sid)}
                              className="btn btn-sm btn-ghost fs-xs d-inline-flex align-items-center gap-1"
                            >
                              <Code2 size={14} />
                              <span>{isExpanded ? 'Ẩn' : 'Xem code'}</span>
                            </button>
                          ) : (
                            <span className="fs-xs text-body-secondary">—</span>
                          )}
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={6} className="bg-body-tertiary p-3">
                            <pre
                              className="mb-0 overflow-auto rounded-2 border bg-surface p-3 font-monospace fs-xs"
                              style={{ maxHeight: 260 }}
                            >
                              {s.sourceCode}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} />
      </div>
    </Dialog>
  );
}

export default function AdminProblemsPage() {
  const navigate = useNavigate();
  const toast = useToast();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('');
  const [category, setCategory] = useState('');
  const [publishedFilter, setPublishedFilter] = useState('');
  const [categories, setCategories] = useState([]);
  const [editor, setEditor] = useState({ open: false, problem: null });
  const [submissionsProblem, setSubmissionsProblem] = useState(null);
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const reqIdRef = useRef(0);

  const loadCategories = useCallback(() => {
    adminGetProblems({ size: 1000 })
      .then((res) => {
        const items = res?.content || [];
        setCategories([...new Set(items.map((p) => p.category).filter(Boolean))].sort());
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const load = useCallback(() => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    adminGetProblems({
      page,
      size: 15,
      search: search.trim() || undefined,
      difficulty: difficulty || undefined,
      category: category || undefined,
      isPublished: publishedFilter === '' ? undefined : publishedFilter === 'true',
    })
      .then((res) => {
        if (reqId !== reqIdRef.current) return;
        if ((res?.content?.length || 0) === 0 && page > 0 && (res?.totalPages || 0) > 0) {
          setPage(Math.max(0, res.totalPages - 1));
          return;
        }
        setData(res);
      })
      .catch((e) => {
        if (reqId === reqIdRef.current) {
          toast.push('error', errMsg(e, 'Không tải được danh sách bài tập'));
        }
      })
      .finally(() => {
        if (reqId === reqIdRef.current) setLoading(false);
      });
  }, [page, search, difficulty, category, publishedFilter, toast]);

  useEffect(() => {
    load();
  }, [load]);

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await deleteProblem(toDelete.id);
      clearProblemsCache();
      toast.push('success', 'Đã xóa bài tập');
      setToDelete(null);
      load();
      loadCategories();
    } catch (e) {
      toast.push('error', errMsg(e));
    } finally {
      setDeleting(false);
    }
  };

  const items = data?.content || [];

  return (
    <>
      <PageHeader
        title="Quản lý bài tập"
        subtitle={data ? `${data.totalElements} bài tập trong hệ thống` : ' '}
        actions={
          <button type="button" className={btnPrimary} onClick={() => setEditor({ open: true, problem: null })}>
            <Plus size={16} />
            Thêm bài tập
          </button>
        }
      />

      <Card className="overflow-hidden">
        <div className="d-flex flex-wrap align-items-center gap-2 p-3">
          <div className="position-relative">
            <Search size={16} className="position-absolute top-50 translate-middle-y text-body-secondary" style={{ left: 12 }} />
            <input
              className={`${inputCls} ps-5`}
              style={{ width: 256 }}
              placeholder="Tìm theo tiêu đề, slug..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
            />
          </div>
          <select
            className={`${selectCls} w-auto`}
            value={difficulty}
            onChange={(e) => {
              setDifficulty(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Mọi độ khó</option>
            <option>Easy</option>
            <option>Medium</option>
            <option>Hard</option>
          </select>
          <select
            className={`${selectCls} w-auto`}
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Mọi chủ đề</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <select
            className={`${selectCls} w-auto`}
            value={publishedFilter}
            onChange={(e) => {
              setPublishedFilter(e.target.value);
              setPage(0);
            }}
          >
            <option value="">Mọi trạng thái</option>
            <option value="true">Công khai</option>
            <option value="false">Bản nháp</option>
          </select>
        </div>

        {loading && !data ? (
          <Spinner />
        ) : (
          <div className="table-responsive">
            <table className="table table-striped table-hover align-middle mb-0 border-top">
              <thead>
                <tr className="fs-xs text-body-secondary">
                  <th className="ps-4">Tiêu đề</th>
                  <th className="d-none d-md-table-cell">Chủ đề</th>
                  <th>Độ khó</th>
                  <th className="d-none d-sm-table-cell">Trạng thái</th>
                  <th className="pe-4 text-end">Thao tác</th>
                </tr>
              </thead>
              <tbody className={loading ? 'opacity-50' : ''}>
                {items.map((p) => {
                  const isPub = p.isPublished ?? p.published ?? true;
                  return (
                    <tr key={p.id}>
                      <td className="ps-4">
                        <div className="fw-medium">{p.title}</div>
                        <div className="font-monospace fs-xs text-body-secondary">{p.slug}</div>
                      </td>
                      <td className="d-none d-md-table-cell text-body-secondary">{p.category}</td>
                      <td>
                        <DifficultyBadge difficulty={p.difficulty} size="xs" />
                      </td>
                      <td className="d-none d-sm-table-cell">
                        <Badge tone={isPub ? 'green' : 'neutral'}>{isPub ? 'Công khai' : 'Bản nháp'}</Badge>
                      </td>
                      <td className="pe-4">
                        <div className="d-flex align-items-center justify-content-end gap-1">
                          <button type="button" title="Xem lượt làm của học viên" className={iconBtn} onClick={() => setSubmissionsProblem(p)}>
                            <History size={16} />
                          </button>
                          <button type="button" title="Quản lý test case" className={iconBtn} onClick={() => navigate(`/admin/testcases?problemId=${p.id}`)}>
                            <FlaskConical size={16} />
                          </button>
                          <button type="button" title="Chỉnh sửa" className={iconBtn} onClick={() => setEditor({ open: true, problem: p })}>
                            <Pencil size={16} />
                          </button>
                          <button type="button" title="Xóa" className={`${iconBtn} icon-btn-danger`} onClick={() => setToDelete(p)}>
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {!loading && !items.length && <Empty>Không có bài tập phù hợp.</Empty>}
        <Pagination page={page} totalPages={data?.totalPages} onChange={setPage} />
      </Card>

      <ProblemEditor
        open={editor.open}
        problem={editor.problem}
        categories={categories}
        onClose={() => setEditor({ open: false, problem: null })}
        onSaved={() => {
          setEditor({ open: false, problem: null });
          load();
          loadCategories();
        }}
      />

      <ProblemSubmissionsDialog
        open={Boolean(submissionsProblem)}
        problem={submissionsProblem}
        onClose={() => setSubmissionsProblem(null)}
      />

      <ConfirmDialog
        open={Boolean(toDelete)}
        onClose={() => setToDelete(null)}
        onConfirm={confirmDelete}
        busy={deleting}
        title="Xóa bài tập"
        confirmLabel="Xóa"
        message={`Xóa "${toDelete?.title}"? Toàn bộ test case và bài nộp liên quan sẽ bị xóa theo.`}
      />
    </>
  );
}
