import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit3, Eye, EyeOff, Plus, Power } from 'lucide-react';
import {
  BranchFilter,
  Button,
  Checkbox,
  ConfirmationDialog,
  DataTable,
  Dialog,
  ErrorState,
  Field,
  PageHeader,
  SearchInput,
  Skeleton,
  Unavailable,
} from '../../components/ui';
import { ActiveBadge } from '../../components/StatusBadge';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { ApiError, errorMessage, finishLogicalOperation } from '../../lib/http';
import { roleLabels, type StaffRole } from '../../lib/labels';
import type { Employee } from './types';

interface EmployeeForm {
  fullName: string;
  username: string;
  phone: string;
  role: StaffRole;
  branchId: string;
  active: boolean;
  initialPassword: string;
}

const emptyEmployee = (): EmployeeForm => ({
  fullName: '',
  username: '',
  phone: '+998',
  role: 'OPERATOR',
  branchId: '',
  active: true,
  initialPassword: '',
});

export function EmployeesPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [branchId, setBranchId] = useState('');

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState<EmployeeForm>(emptyEmployee);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [toggleTarget, setToggleTarget] = useState<Employee | null>(null);

  const query = useQuery({
    queryKey: queryKeys.employees({ search, role: roleFilter, branchId }),
    queryFn: ({ signal }) => gateway.employees({ search, role: roleFilter, branchId }, signal),
    enabled: gateway.available,
  });

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(''),
    queryFn: ({ signal }) => gateway.branches('', signal),
    enabled: gateway.available,
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      gateway.saveEmployee(
        {
          ...(editing ? { id: editing.id, version: editing.version } : {}),
          fullName: form.fullName.trim(),
          username: form.username.trim(),
          phone: form.phone.trim(),
          role: form.role,
          branchId: form.role === 'ADMIN' ? form.branchId || null : form.branchId,
          active: form.active,
          ...(!editing ? { initialPassword: form.initialPassword } : {}),
        },
        `employee:save:${editing?.id ?? 'new'}`,
      ),
    onSuccess: async () => {
      finishLogicalOperation(`employee:save:${editing?.id ?? 'new'}`);
      await client.invalidateQueries({ queryKey: ['employees'] });
      setForm(emptyEmployee());
      setOpen(false);
      notify(editing ? "Xodim ma'lumotlari yangilandi." : 'Yangi xodim yaratildi.');
    },
    onError: failure => {
      if (failure instanceof ApiError && [400, 403, 404, 422].includes(failure.status)) {
        finishLogicalOperation(`employee:save:${editing?.id ?? 'new'}`);
      }
      setFormError(errorMessage(failure));
    },
  });

  const statusMutation = useMutation({
    mutationFn: (employee: Employee) =>
      gateway.setEmployeeActive(
        employee.id,
        !employee.active,
        employee.version,
        `employee:status:${employee.id}`,
      ),
    onSuccess: async (_, employee) => {
      finishLogicalOperation(`employee:status:${employee.id}`);
      await client.invalidateQueries({ queryKey: ['employees'] });
      notify(employee.active ? 'Xodim hisobi faolsizlantirildi.' : 'Xodim hisobi faollashtirildi.');
    },
    onError: failure => notify(errorMessage(failure), 'error'),
  });

  function openCreate() {
    setEditing(null);
    setForm(emptyEmployee());
    setShowPassword(false);
    setFormError(null);
    setOpen(true);
  }

  function openEdit(employee: Employee) {
    setEditing(employee);
    setForm({
      fullName: employee.fullName,
      username: employee.username,
      phone: employee.phone,
      role: employee.role,
      branchId: employee.branchId ?? '',
      active: employee.active,
      initialPassword: '',
    });
    setShowPassword(false);
    setFormError(null);
    setOpen(true);
  }

  function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.fullName.trim() || !form.username.trim()) {
      setFormError('Ism familiya va foydalanuvchi nomini kiriting.');
      return;
    }
    if ((form.role === 'OPERATOR' || form.role === 'BARISTA' || form.role === 'WAITER') && !form.branchId) {
      setFormError(
        form.role === 'WAITER'
          ? 'Ofitsiant uchun filial biriktirilishi shart.'
          : 'Operator va barista uchun filial biriktirilishi shart.',
      );
      return;
    }
    if (!editing && (form.initialPassword.length < 12 || form.initialPassword.length > 128)) {
      setFormError("Boshlang'ich parol 12 dan 128 belgigacha bo'lishi kerak.");
      return;
    }
    setFormError(null);
    saveMutation.mutate();
  }

  const activeBranches = (branchesQuery.data ?? []).filter(item => !item.archived);

  return (
    <>
      <PageHeader
        title="Xodimlar"
        description="Jamoa a'zolari, rollar, filialga biriktirish va hisob holati."
        action={
          <Button onClick={openCreate} disabled={!gateway.available}>
            <Plus size={17} />
            Yangi xodim
          </Button>
        }
      />

      <section className="panel">
        <div className="filter-toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Ism, login yoki telefon…"
            disabled={!gateway.available}
          />
          <label>
            <span className="sr-only">Rol</span>
            <select
              value={roleFilter}
              disabled={!gateway.available}
              onChange={event => setRoleFilter(event.target.value)}
            >
              <option value="">Barcha rollar</option>
              {Object.entries(roleLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <BranchFilter
            value={branchId}
            branches={activeBranches}
            onChange={setBranchId}
            disabled={!gateway.available}
          />
        </div>

        {!gateway.available ? (
          <Unavailable />
        ) : query.isPending ? (
          <Skeleton rows={4} />
        ) : query.isError ? (
          <ErrorState message={errorMessage(query.error)} onRetry={() => void query.refetch()} />
        ) : (
          <DataTable
            rows={query.data}
            rowKey={row => row.id}
            columns={[
              {
                key: 'name',
                title: 'XODIM',
                render: row => (
                  <div className="table-person">
                    <span className="small-avatar">{row.fullName.slice(0, 1)}</span>
                    <span>
                      <strong>{row.fullName}</strong>
                      <small>
                        @{row.username} · {row.phone}
                      </small>
                    </span>
                  </div>
                ),
              },
              { key: 'role', title: 'ROL', render: row => roleLabels[row.role] },
              {
                key: 'branch',
                title: 'FILIAL',
                render: row => row.branchName ?? 'Barcha filiallar',
              },
              { key: 'status', title: 'HOLAT', render: row => <ActiveBadge active={row.active} /> },
              {
                key: 'actions',
                title: 'AMALLAR',
                render: row => (
                  <div className="button-row">
                    <Button variant="secondary" onClick={() => openEdit(row)}>
                      <Edit3 size={15} />
                      Tahrirlash
                    </Button>
                    {row.active && (
                      <Button variant="ghost" onClick={() => setToggleTarget(row)}>
                        <Power size={15} />
                        Faolsizlantirish
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
            mobileCard={row => (
              <>
                <div className="card-row">
                  <strong>{row.fullName}</strong>
                  <ActiveBadge active={row.active} />
                </div>
                <p className="text-muted">
                  {roleLabels[row.role]} · {row.branchName ?? 'Barcha filiallar'}
                </p>
                <div className="button-row">
                  <Button variant="secondary" onClick={() => openEdit(row)}>
                    Tahrirlash
                  </Button>
                  {row.active && (
                    <Button variant="ghost" onClick={() => setToggleTarget(row)}>
                      Faolsizlantirish
                    </Button>
                  )}
                </div>
              </>
            )}
          />
        )}
      </section>

      <Dialog
        open={open}
        title={editing ? 'Xodimni tahrirlash' : 'Yangi xodim'}
        onClose={() => setOpen(false)}
      >
        <form onSubmit={submit} noValidate>
          <Field label="To'liq ism" htmlFor="emp-name">
            <input
              id="emp-name"
              value={form.fullName}
              onChange={event => setForm({ ...form, fullName: event.target.value })}
              required
            />
          </Field>
          <div className={editing ? undefined : 'form-grid-2'}>
            <Field label="Foydalanuvchi nomi" htmlFor="emp-username">
              <input
                id="emp-username"
                value={form.username}
                disabled={!!editing}
                onChange={event => setForm({ ...form, username: event.target.value })}
                required
              />
            </Field>
            {!editing && (
              <Field label="Telefon" htmlFor="emp-phone">
                <input
                  id="emp-phone"
                  value={form.phone}
                  onChange={event => setForm({ ...form, phone: event.target.value })}
                />
              </Field>
            )}
          </div>
          <div className="form-grid-2">
            <Field label="Rol" htmlFor="emp-role">
              <select
                id="emp-role"
                value={form.role}
                onChange={event => setForm({ ...form, role: event.target.value as StaffRole })}
              >
                {Object.entries(roleLabels).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Filial" htmlFor="emp-branch">
              <select
                id="emp-branch"
                value={form.branchId}
                onChange={event => setForm({ ...form, branchId: event.target.value })}
              >
                <option value="">
                  {form.role === 'ADMIN' ? 'Barcha filiallar' : 'Filialni tanlang'}
                </option>
                {activeBranches.map(branch => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>
          {!editing && (
            <>
              <Field
                label="Boshlang'ich parol"
                htmlFor="emp-password"
                hint="Kamida 12 ta belgi. Saqlangandan keyin ko'rsatilmaydi."
              >
                <div className="password-field">
                  <input
                    id="emp-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={form.initialPassword}
                    onChange={event => setForm({ ...form, initialPassword: event.target.value })}
                  />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={showPassword ? 'Parolni yashirish' : "Parolni ko'rsatish"}
                    onClick={() => setShowPassword(value => !value)}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </Field>
              <Checkbox
                label="Hisob faol"
                checked={form.active}
                onChange={active => setForm({ ...form, active })}
              />
            </>
          )}
          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <div className="dialog-actions">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Bekor qilish
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              Saqlash
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmationDialog
        open={toggleTarget !== null}
        title={toggleTarget?.active ? 'Xodimni faolsizlantirish' : 'Xodimni faollashtirish'}
        description={`"${toggleTarget?.fullName ?? ''}" hisobini ${
          toggleTarget?.active ? 'faolsizlantirish' : 'faollashtirish'
        }ni tasdiqlaysizmi?`}
        danger={toggleTarget?.active ?? false}
        onClose={() => setToggleTarget(null)}
        onConfirm={async () => {
          if (toggleTarget) await statusMutation.mutateAsync(toggleTarget);
        }}
      />
    </>
  );
}
