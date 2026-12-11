import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Search, Shield, ShieldAlert, UserCheck, UserX, AlertTriangle, CheckCircle2, ExternalLink } from 'lucide-react';
import { adminGetUsers, adminGetUserSolvedProblems, setUserStatus, setUserRole, errMsg } from '../../api/admin';
import DifficultyBadge from '../../components/DifficultyBadge';
import {
  Card,
  PageHeader,
  Dialog,
  ConfirmDialog,
  Pagination,
  Spinner,
  Empty,
  Badge,
  useToast,
  inputCls,
  selectCls,
  btnPrimary,
  btnGhost,
  btnDanger,
  iconBtn,
} from '../../components/admin/AdminUi';

const thCls = 'fw-medium text-body-secondary';

function StatusDialog({ open, user, onClose, onSaved }) {
  const toast = useToast();
  const [bannedReason, setBannedReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setBannedReason('');
  }, [open]);

  if (!user) return null;
  const isBanning = user.active;

  const handleSubmit = async () => {
    if (isBanning && !bannedReason.trim()) {
      toast.push('error', 'Vui lòng nhập lý do khóa tài khoản');
      return;
    }
    setSaving(true);
    try {
      await setUserStatus(user.id, !isBanning, isBanning ? bannedReason.trim() : null);
      toast.push('success', isBanning ? 'Đã khóa tài khoản thành công' : 'Đã mở khóa tài khoản');
      onSaved();
    } catch (e) {
      toast.push('error', errMsg(e, 'Thao tác không thành công'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={isBanning ? 'Khóa tài khoản học viên' : 'Mở khóa tài khoản học viên'}
      size="sm"
    >
      <div className="d-flex flex-column gap-3">
        <p className="mb-0 text-body-secondary">
          Bạn đang {isBanning ? 'khóa' : 'mở khóa'} tài khoản:{' '}
          <strong className="text-body-emphasis">
            {user.username} ({user.email})
          </strong>
        </p>

        {isBanning && (
          <div>
            <label className="form-label d-block">
              Lý do khóa tài khoản <span className="text-danger">*</span>
            </label>
            <textarea
              value={bannedReason}
              onChange={(e) => setBannedReason(e.target.value)}
              placeholder="VD: Vi phạm điều khoản sử dụng, spam bài nộp..."
              rows={3}
              maxLength={255}
              className={inputCls}
            />
          </div>
        )}

        <div className="d-flex justify-content-end gap-2 border-top pt-3">
          <button type="button" onClick={onClose} className={btnGhost} disabled={saving}>
            Hủy
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className={isBanning ? btnDanger : btnPrimary}
            disabled={saving}
          >
            {saving ? 'Đang xử lý...' : isBanning ? 'Khóa tài khoản' : 'Mở khóa'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}

function SolvedProblemsDialog({ open, user, onClose }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [keyword, setKeyword] = useState('');
  const [difficulty, setDifficulty] = useState('ALL');

  useEffect(() => {
    if (!open || !user?.id) return;
    let active = true;
    setLoading(true);
    setError('');
    setKeyword('');
    setDifficulty('ALL');

    adminGetUserSolvedProblems(user.id)
      .then((list) => {
        if (active) setItems(list);
      })
      .catch((e) => {
        if (active) setError(errMsg(e, 'Không tải được danh sách bài tập đã giải'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open, user]);

  const counts = useMemo(() => {
    const c = { easy: 0, medium: 0, hard: 0 };
    items.forEach((p) => {
      const d = (p.difficulty || '').toLowerCase();
      if (d === 'easy') c.easy += 1;
      else if (d === 'medium') c.medium += 1;
      else if (d === 'hard') c.hard += 1;
    });
    return c;
  }, [items]);

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return items.filter((p) => {
      const matchDiff = difficulty === 'ALL' || (p.difficulty || '').toUpperCase() === difficulty;
      const matchQ =
        !q ||
        (p.title || '').toLowerCase().includes(q) ||
        (p.slug || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return matchDiff && matchQ;
    });
  }, [items, keyword, difficulty]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={user ? `Bài tập đã giải — ${user.username}` : 'Bài tập đã giải'}
      size="lg"
    >
      {loading ? (
        <Spinner label="Đang tải danh sách bài tập đã giải..." />
      ) : error ? (
        <div className="alert alert-danger mb-0 fs-xs">{error}</div>
      ) : (
        <div className="d-flex flex-column gap-3">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 rounded-2 bg-body-tertiary px-3 py-2">
            <div className="d-flex flex-wrap align-items-center gap-2 fs-xs">
              <span className="text-body-secondary">
                Tổng đã giải: <strong className="text-body-emphasis">{items.length}</strong> bài
              </span>
              <Badge tone="green">Easy: {counts.easy}</Badge>
              <Badge tone="orange">Medium: {counts.medium}</Badge>
              <Badge tone="red">Hard: {counts.hard}</Badge>
            </div>
            {user?.email && <span className="fs-2xs text-body-secondary">{user.email}</span>}
          </div>

          {items.length > 0 && (
            <div className="d-flex flex-wrap align-items-center gap-2">
              <div className="position-relative flex-grow-1" style={{ minWidth: 200 }}>
                <Search size={15} className="position-absolute top-50 translate-middle-y text-body-secondary" style={{ left: 10 }} />
                <input
                  type="text"
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Lọc theo tên bài, slug hoặc chủ đề..."
                  className={`${inputCls} form-control-sm ps-4`}
                />
              </div>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className={`${selectCls} form-select-sm w-auto`}
              >
                <option value="ALL">Mọi độ khó</option>
                <option value="EASY">Easy</option>
                <option value="MEDIUM">Medium</option>
                <option value="HARD">Hard</option>
              </select>
            </div>
          )}

          {filtered.length === 0 ? (
            <Empty>
              {items.length === 0
                ? 'Học viên này chưa giải thành công (ACCEPTED) bài tập nào.'
                : 'Không có bài tập nào khớp bộ lọc.'}
            </Empty>
          ) : (
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="bg-body-tertiary fs-xs">
                  <tr>
                    <th className={thCls}>Bài tập</th>
                    <th className={`d-none d-md-table-cell ${thCls}`}>Chủ đề</th>
                    <th className={thCls}>Độ khó</th>
                    <th className={thCls}>Lượt nộp</th>
                    <th className={`d-none d-sm-table-cell ${thCls}`}>Tốt nhất</th>
                    <th className={`text-end ${thCls}`}>Giải gần nhất</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => (
                    <tr key={p.problemId || p.slug}>
                      <td>
                        <Link
                          to={`/problems/${p.slug}`}
                          target="_blank"
                          rel="noreferrer"
                          className="fw-medium link-body-emphasis text-decoration-none d-inline-flex align-items-center gap-1"
                        >
                          <span>{p.title}</span>
                          <ExternalLink size={12} className="text-body-secondary" />
                        </Link>
                        <div className="font-monospace fs-2xs text-body-secondary">{p.slug}</div>
                      </td>
                      <td className="d-none d-md-table-cell fs-xs text-body-secondary">{p.category || '—'}</td>
                      <td>
                        <DifficultyBadge difficulty={p.difficulty} size="xs" />
                      </td>
                      <td className="fs-xs">
                        <span className="text-success fw-medium">{p.acceptedAttempts ?? 1} AC</span>
                        <span className="text-body-secondary"> / {p.totalAttempts ?? p.acceptedAttempts ?? 1}</span>
                      </td>
                      <td className="d-none d-sm-table-cell fs-xs text-body-secondary">
                        {p.bestRuntimeMs != null ? `${Math.round(p.bestRuntimeMs)} ms` : '—'}
                        {p.bestMemoryKb != null ? ` · ${(p.bestMemoryKb / 1024).toFixed(1)} MB` : ''}
                      </td>
                      <td className="text-end fs-xs text-body-secondary">
                        {p.lastSolvedAt ? new Date(p.lastSolvedAt).toLocaleString('vi-VN') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Dialog>
  );
}

export default function AdminUsersPage() {
  const toast = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalElements, setTotalElements] = useState(0);

  const [selectedUser, setSelectedUser] = useState(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [solvedUser, setSolvedUser] = useState(null);
  const [roleChangeUser, setRoleChangeUser] = useState(null);
  const [roleChanging, setRoleChanging] = useState(false);
  const reqIdRef = useRef(0);

  const loadUsers = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    setLoading(true);
    try {
      const params = {
        page,
        size: 15,
        search: search.trim() || undefined,
        role: roleFilter !== 'ALL' ? roleFilter : undefined,
        isActive: statusFilter === 'ACTIVE' ? true : statusFilter === 'BANNED' ? false : undefined,
      };
      const res = await adminGetUsers(params);
      if (reqId !== reqIdRef.current) return;
      const content = res?.content || [];
      const nextTotalPages = res?.totalPages || 1;
      if (content.length === 0 && page > 0 && nextTotalPages > 0) {
        setPage(Math.max(0, nextTotalPages - 1));
        return;
      }
      setUsers(content);
      setTotalPages(nextTotalPages);
      setTotalElements(res?.totalElements || 0);
    } catch (e) {
      if (reqId === reqIdRef.current) {
        toast.push('error', errMsg(e, 'Không tải được danh sách người dùng'));
      }
    } finally {
      if (reqId === reqIdRef.current) setLoading(false);
    }
  }, [page, search, roleFilter, statusFilter, toast]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleRoleToggle = async () => {
    if (!roleChangeUser) return;
    const newRole = roleChangeUser.role === 'ROLE_ADMIN' ? 'ROLE_USER' : 'ROLE_ADMIN';
    setRoleChanging(true);
    try {
      await setUserRole(roleChangeUser.id, newRole);
      toast.push('success', `Đã đổi vai trò sang ${newRole}`);
      setRoleChangeUser(null);
      loadUsers();
    } catch (e) {
      toast.push('error', errMsg(e, 'Không thể cập nhật vai trò'));
    } finally {
      setRoleChanging(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Quản lý học viên & tài khoản"
        subtitle="Tra cứu tài khoản, phân quyền quản trị viên và xử lý vi phạm học viên."
      />

      <Card className="p-3 mb-4">
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
          <div className="d-flex flex-grow-1 flex-wrap align-items-center gap-2">
            <div className="position-relative flex-grow-1" style={{ minWidth: 240 }}>
              <Search size={16} className="position-absolute top-50 translate-middle-y text-body-secondary" style={{ left: 12 }} />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                placeholder="Tìm theo username hoặc email..."
                className={`${inputCls} ps-5`}
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value);
                setPage(0);
              }}
              className={`${selectCls} w-auto`}
            >
              <option value="ALL">Tất cả vai trò</option>
              <option value="ROLE_USER">Học viên (User)</option>
              <option value="ROLE_ADMIN">Quản trị viên (Admin)</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(0);
              }}
              className={`${selectCls} w-auto`}
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang hoạt động</option>
              <option value="BANNED">Đã bị khóa</option>
            </select>
          </div>
          <span className="fs-xs text-body-secondary">
            Tổng cộng: <strong className="text-body-emphasis">{totalElements}</strong> tài khoản
          </span>
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="py-5 text-center">
            <Spinner />
          </div>
        ) : users.length === 0 ? (
          <div className="py-5">
            <Empty>
              <div className="fw-medium text-body-emphasis">Không tìm thấy tài khoản</div>
              <div className="fs-xs">Thử đổi từ khóa hoặc bộ lọc tìm kiếm.</div>
            </Empty>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="bg-body-tertiary fs-xs">
                <tr>
                  <th className={`ps-3 ${thCls}`}>Học viên</th>
                  <th className={thCls}>Email</th>
                  <th className={thCls}>Vai trò</th>
                  <th className={thCls}>Trạng thái</th>
                  <th className={thCls}>Ngày tham gia</th>
                  <th className={`pe-3 text-end ${thCls}`}>Hành động</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isAdmin = u.role === 'ROLE_ADMIN';
                  return (
                    <tr key={u.id}>
                      <td className="ps-3">
                        <div className="d-flex align-items-center gap-3">
                          <div className="avatar fs-xs">
                            {u.avatarUrl ? (
                              <img src={u.avatarUrl} alt={u.username} referrerPolicy="no-referrer" />
                            ) : (
                              (u.username || 'U').charAt(0).toUpperCase()
                            )}
                          </div>
                          <div>
                            <div className="fw-medium text-body-emphasis">{u.username}</div>
                            {u.bannedReason && (
                              <div className="d-flex align-items-center gap-1 fs-2xs text-danger">
                                <AlertTriangle size={12} />
                                <span>{u.bannedReason}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="fs-xs text-body-secondary">{u.email}</td>
                      <td>
                        {isAdmin ? (
                          <Badge tone="orange">
                            <Shield size={12} className="me-1 align-text-bottom" /> ADMIN
                          </Badge>
                        ) : (
                          <Badge tone="neutral">USER</Badge>
                        )}
                      </td>
                      <td>
                        {u.active ? (
                          <Badge tone="green">Hoạt động</Badge>
                        ) : (
                          <Badge tone="red">Bị khóa</Badge>
                        )}
                      </td>
                      <td className="fs-xs text-body-secondary">
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString('vi-VN') : '—'}
                      </td>
                      <td className="pe-3 text-end">
                        <div className="d-flex align-items-center justify-content-end gap-1">
                          <button
                            type="button"
                            onClick={() => setSolvedUser(u)}
                            className={iconBtn}
                            title="Xem các bài tập đã giải"
                          >
                            <CheckCircle2 size={16} className="text-success" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setRoleChangeUser(u)}
                            className={iconBtn}
                            title={isAdmin ? 'Hạ quyền về User' : 'Nâng cấp quyền Admin'}
                          >
                            {isAdmin ? <ShieldAlert size={16} className="text-primary" /> : <Shield size={16} />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedUser(u);
                              setStatusOpen(true);
                            }}
                            className={`${iconBtn} ${u.active ? 'icon-btn-danger' : 'icon-btn-success'}`}
                            title={u.active ? 'Khóa tài khoản' : 'Mở khóa tài khoản'}
                          >
                            {u.active ? <UserX size={16} /> : <UserCheck size={16} />}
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

        <Pagination page={page} totalPages={totalPages} onChange={setPage} />
      </Card>

      <StatusDialog
        open={statusOpen}
        user={selectedUser}
        onClose={() => setStatusOpen(false)}
        onSaved={() => {
          setStatusOpen(false);
          loadUsers();
        }}
      />

      <SolvedProblemsDialog
        open={Boolean(solvedUser)}
        user={solvedUser}
        onClose={() => setSolvedUser(null)}
      />

      <ConfirmDialog
        open={Boolean(roleChangeUser)}
        title="Thay đổi vai trò người dùng"
        message={`Bạn có chắc muốn đổi vai trò của "${roleChangeUser?.username}" từ ${
          roleChangeUser?.role === 'ROLE_ADMIN' ? 'ADMIN sang USER' : 'USER sang ADMIN'
        }?`}
        confirmLabel="Đổi vai trò"
        busy={roleChanging}
        onConfirm={handleRoleToggle}
        onClose={() => setRoleChangeUser(null)}
      />
    </div>
  );
}
