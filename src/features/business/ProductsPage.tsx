import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, CheckCircle2, Edit3, Plus } from 'lucide-react';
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
import { ImagePreview, ImageUpload } from '../../components/Media';
import { useBusiness } from './businessContext';
import { useNotify } from '../../components/toastContext';
import { queryKeys } from '../../lib/query';
import { errorMessage, finishLogicalOperation } from '../../lib/http';
import { formatMoney } from '../../lib/format';
import type { Product, ProductSize, ProductVariant } from './types';

const defaultSugarLevels = ['0', '1', '2', '3'];
const sugarLevelLabels: Record<string, string> = {
  '0': '0 (Shakarsiz)',
  '1': '1 qoshiq',
  '2': '2 qoshiq',
  '3': '3 qoshiq',
};
const sizes: ProductSize[] = ['S', 'M', 'L'];

function hasConfirmedPrices(variants: ProductVariant[]): boolean {
  const enabled = variants.filter(item => item.enabled);
  return (
    enabled.length > 0 &&
    enabled.every(item => Number.isSafeInteger(item.price) && item.price > 0)
  );
}

function formatVariantSummary(variants: ProductVariant[]): string {
  const enabled = variants.filter(item => item.enabled);
  if (!enabled.length) return 'Narx tasdiqlanmagan (qoralama)';
  return enabled
    .map(item =>
      item.price > 0
        ? `${item.size}: ${formatMoney(item.price)}`
        : `${item.size}: Narx tasdiqlanmagan`,
    )
    .join(' · ');
}

interface FormState {
  name: string;
  description: string;
  categoryId: string;
  active: boolean;
  hotAvailable: boolean;
  coldAvailable: boolean;
  variants: ProductVariant[];
  sugarLevels: string[];
  flavors: string[];
  addonIds: string[];
  branchIds: string[];
}

function emptyForm(categoryId = ''): FormState {
  return {
    name: '',
    description: '',
    categoryId,
    active: true,
    hotAvailable: true,
    coldAvailable: true,
    variants: [
      { size: 'S', enabled: true, price: 22000 },
      { size: 'M', enabled: true, price: 26000 },
      { size: 'L', enabled: false, price: 30000 },
    ],
    sugarLevels: ['0', '1', '2', '3'],
    flavors: ['Klassik'],
    addonIds: [],
    branchIds: [],
  };
}

export function ProductsPage() {
  const gateway = useBusiness();
  const client = useQueryClient();
  const notify = useNotify();

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [activeFilter, setActiveFilter] = useState('');
  const [branchId, setBranchId] = useState('');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [formState, setFormState] = useState<FormState>(() => emptyForm());
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [dirty, setDirty] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [discardPrompt, setDiscardPrompt] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<Product | null>(null);

  const productsQuery = useQuery({
    queryKey: queryKeys.products({ search, categoryId, active: activeFilter, branchId }),
    queryFn: ({ signal }) =>
      gateway.products({ search, categoryId, active: activeFilter, branchId }, signal),
    enabled: gateway.available,
    refetchInterval: 30000,
  });

  const categoriesQuery = useQuery({
    queryKey: queryKeys.categories,
    queryFn: ({ signal }) => gateway.categories(signal),
    enabled: gateway.available,
  });

  const addonsQuery = useQuery({
    queryKey: queryKeys.addons(''),
    queryFn: ({ signal }) => gateway.addons('', signal),
    enabled: gateway.available,
  });

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(''),
    queryFn: ({ signal }) => gateway.branches('', signal),
    enabled: gateway.available,
  });

  useEffect(() => {
    if (!editorOpen || !dirty) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [editorOpen, dirty]);

  const saveMutation = useMutation({
    mutationFn: (payload: { state: FormState; file: File | null; target: Product | null }) => {
      const op = `product:save:${payload.target?.id ?? 'new'}`;
      return gateway.saveProduct(
        {
          ...(payload.target ? { id: payload.target.id, version: payload.target.version } : {}),
          ...payload.state,
          imageFile: payload.file,
        },
        op,
      );
    },
    onSuccess: async (_, variables) => {
      finishLogicalOperation(`product:save:${variables.target?.id ?? 'new'}`);
      await client.invalidateQueries({ queryKey: ['products'] });
      setDirty(false);
      setEditorOpen(false);
      notify(variables.target ? 'Mahsulot yangilandi.' : "Yangi mahsulot qo'shildi.");
    },
    onError: failure => {
      setFormError(errorMessage(failure));
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (product: Product) =>
      gateway.archiveProduct(product.id, product.version, `product:archive:${product.id}`),
    onSuccess: async (_, product) => {
      finishLogicalOperation(`product:archive:${product.id}`);
      await client.invalidateQueries({ queryKey: ['products'] });
      notify('Mahsulot arxivlandi.');
    },
    onError: failure => notify(errorMessage(failure), 'error'),
  });

  const activateMutation = useMutation({
    mutationFn: (product: Product) =>
      gateway.saveProduct(
        {
          id: product.id,
          version: product.version,
          name: product.name,
          categoryId: product.categoryId,
          description: product.description,
          hotAvailable: product.hotAvailable,
          coldAvailable: product.coldAvailable,
          variants: product.variants,
          sugarLevels: product.sugarLevels,
          flavors: product.flavors ?? ['Klassik'],
          addonIds: product.addonIds,
          branchIds: product.branchIds,
          active: true,
        },
        `product:activate:${product.id}`,
      ),
    onSuccess: async (_, product) => {
      finishLogicalOperation(`product:activate:${product.id}`);
      await client.invalidateQueries({ queryKey: ['products'] });
      notify('Mahsulot sotuvga faollashtirildi.');
    },
    onError: failure => notify(errorMessage(failure), 'error'),
  });

  function openCreate() {
    setEditing(null);
    setFormState(emptyForm(categoriesQuery.data?.[0]?.id ?? ''));
    setImageFile(null);
    setDirty(false);
    setFormError(null);
    setEditorOpen(true);
  }

  function openEdit(product: Product) {
    setEditing(product);
    setFormState({
      name: product.name,
      description: product.description,
      categoryId: product.categoryId,
      active: product.active,
      hotAvailable: product.hotAvailable,
      coldAvailable: product.coldAvailable,
      variants: sizes.map(
        size =>
          product.variants.find(item => item.size === size) ?? {
            size,
            enabled: false,
            price: 0,
          },
      ),
      sugarLevels: product.sugarLevels,
      flavors: product.flavors ?? ['Klassik'],
      addonIds: product.addonIds,
      branchIds: product.branchIds,
    });
    setImageFile(null);
    setDirty(false);
    setFormError(null);
    setEditorOpen(true);
  }

  function attemptClose() {
    if (dirty && !saveMutation.isPending) {
      setDiscardPrompt(true);
      return;
    }
    setEditorOpen(false);
  }

  function updateField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setDirty(true);
    setFormState(current => ({ ...current, [key]: value }));
  }

  function toggleArrayValue(key: 'sugarLevels' | 'addonIds' | 'branchIds', id: string) {
    setDirty(true);
    setFormState(current => {
      const exists = current[key].includes(id);
      return {
        ...current,
        [key]: exists ? current[key].filter(item => item !== id) : [...current[key], id],
      };
    });
  }

  function submitForm(event: React.FormEvent) {
    event.preventDefault();
    setFormError(null);
    if (!formState.name.trim()) {
      setFormError('Mahsulot nomini kiriting.');
      return;
    }
    if (!formState.categoryId) {
      setFormError('Kategoriyani tanlang.');
      return;
    }
    if (!formState.hotAvailable && !formState.coldAvailable) {
      setFormError('Kamida bitta harorat variantini (Issiq yoki Sovuq) tanlang.');
      return;
    }
    const enabledVariants = formState.variants.filter(item => item.enabled);
    if (!enabledVariants.length) {
      setFormError("Kamida bitta o'lcham (S, M yoki L) faol bo'lishi kerak.");
      return;
    }
    if (enabledVariants.some(item => !Number.isSafeInteger(item.price) || item.price <= 0)) {
      setFormError("Faol o'lchamlar narxi 0 dan katta butun son bo'lishi kerak.");
      return;
    }
    saveMutation.mutate({ state: formState, file: imageFile, target: editing });
  }

  const activeCategories = (categoriesQuery.data ?? []).filter(item => !item.archived);
  const activeBranches = (branchesQuery.data ?? []).filter(item => !item.archived);
  const activeAddons = (addonsQuery.data ?? []).filter(item => !item.archived && item.kind !== 'SUGAR');

  return (
    <>
      <PageHeader
        title="Mahsulotlar"
        description="Qahva menyusi, S/M/L narxlari, qo'shimchalar va filiallarda mavjudlik."
        action={
          <Button onClick={openCreate} disabled={!gateway.available}>
            <Plus size={17} />
            Yangi mahsulot
          </Button>
        }
      />

      <section className="panel">
        <div className="filter-toolbar">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Mahsulot nomi bo'yicha qidirish…"
            disabled={!gateway.available}
          />
          <label>
            <span className="sr-only">Kategoriya</span>
            <select
              value={categoryId}
              disabled={!gateway.available}
              onChange={event => setCategoryId(event.target.value)}
            >
              <option value="">Barcha kategoriyalar</option>
              {activeCategories.map(category => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="sr-only">Mavjudlik</span>
            <select
              value={activeFilter}
              disabled={!gateway.available}
              onChange={event => setActiveFilter(event.target.value)}
            >
              <option value="">Barcha holatlar</option>
              <option value="true">Faol</option>
              <option value="false">Nofaol</option>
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
        ) : productsQuery.isPending ? (
          <Skeleton rows={5} />
        ) : productsQuery.isError ? (
          <ErrorState
            message={errorMessage(productsQuery.error)}
            onRetry={() => void productsQuery.refetch()}
          />
        ) : (
          <DataTable
            rows={productsQuery.data}
            rowKey={row => row.id}
            emptyDescription="Hozircha mahsulotlar topilmadi."
            columns={[
              {
                key: 'name',
                title: 'MAHSULOT',
                render: row => (
                  <div className="table-person">
                    <ImagePreview src={row.imageUrl} alt={row.name} className="product-thumb-img" />
                    <span>
                      <strong>{row.name}</strong>
                      <small>
                        {row.categoryName}
                        {row.flavors?.length ? ` · ${row.flavors.join(', ')}` : ''}
                      </small>
                    </span>
                  </div>
                ),
              },
              {
                key: 'variants',
                title: "O'LCHAM VA NARXLAR",
                render: row => formatVariantSummary(row.variants),
              },
              {
                key: 'temp',
                title: 'HARORAT',
                render: row =>
                  [row.hotAvailable ? 'Issiq' : null, row.coldAvailable ? 'Sovuq' : null]
                    .filter(Boolean)
                    .join(' / '),
              },
              {
                key: 'branches',
                title: 'FILIALLAR',
                render: row => `${row.branchIds.length} ta filial`,
              },
              {
                key: 'status',
                title: 'HOLAT',
                render: row =>
                  hasConfirmedPrices(row.variants) ? (
                    <ActiveBadge active={row.active} archived={row.archived} />
                  ) : (
                    <div className="button-row">
                      <span className="status-badge status-warning">Qoralama</span>
                      <ActiveBadge active={row.active} archived={row.archived} />
                    </div>
                  ),
              },
              {
                key: 'actions',
                title: 'AMALLAR',
                render: row => (
                  <div className="button-row">
                    <Button variant="secondary" onClick={() => openEdit(row)}>
                      <Edit3 size={15} />
                      Tahrirlash
                    </Button>
                    {!row.active && hasConfirmedPrices(row.variants) && (
                      <Button
                        variant="primary"
                        loading={activateMutation.isPending}
                        onClick={() => activateMutation.mutate(row)}
                      >
                        <CheckCircle2 size={15} />
                        Faollashtirish
                      </Button>
                    )}
                    {!row.archived && (
                      <Button variant="ghost" onClick={() => setArchiveTarget(row)}>
                        <Archive size={15} />
                        Arxivlash
                      </Button>
                    )}
                  </div>
                ),
              },
            ]}
            mobileCard={row => (
              <>
                <div className="card-row">
                  <strong>{row.name}</strong>
                  {hasConfirmedPrices(row.variants) ? (
                    <ActiveBadge active={row.active} archived={row.archived} />
                  ) : (
                    <span className="status-badge status-warning">Qoralama</span>
                  )}
                </div>
                <p className="text-muted">{row.categoryName}</p>
                <p>{formatVariantSummary(row.variants)}</p>
                <div className="button-row">
                  <Button variant="secondary" onClick={() => openEdit(row)}>
                    Tahrirlash
                  </Button>
                  {!row.active && hasConfirmedPrices(row.variants) && (
                    <Button
                      variant="primary"
                      loading={activateMutation.isPending}
                      onClick={() => activateMutation.mutate(row)}
                    >
                      Faollashtirish
                    </Button>
                  )}
                  {!row.archived && (
                    <Button variant="ghost" onClick={() => setArchiveTarget(row)}>
                      Arxivlash
                    </Button>
                  )}
                </div>
              </>
            )}
          />
        )}
      </section>

      <Dialog
        open={editorOpen}
        title={editing ? 'Mahsulotni tahrirlash' : 'Yangi mahsulot'}
        onClose={attemptClose}
        wide
      >
        <form onSubmit={submitForm} noValidate>
          <div className="form-grid-2">
            <Field label="Mahsulot nomi" htmlFor="product-name">
              <input
                id="product-name"
                value={formState.name}
                onChange={event => updateField('name', event.target.value)}
                required
              />
            </Field>
            <Field label="Kategoriya" htmlFor="product-category">
              <select
                id="product-category"
                value={formState.categoryId}
                onChange={event => updateField('categoryId', event.target.value)}
              >
                <option value="">Kategoriyani tanlang</option>
                {activeCategories.map(category => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Field label="Tavsif" htmlFor="product-desc">
            <textarea
              id="product-desc"
              value={formState.description}
              onChange={event => updateField('description', event.target.value)}
            />
          </Field>

          <ImageUpload
            label="Mahsulot rasmi"
            initialPreview={editing?.imageUrl ?? null}
            onChange={file => {
              setDirty(true);
              setImageFile(file);
            }}
          />

          <div className="form-section">
            <h3>O'lchamlar va narxlar (UZS)</h3>
            <div className="variant-grid">
              {formState.variants.map((variant, idx) => (
                <div className="variant-box" key={variant.size}>
                  <Checkbox
                    id={`variant-${variant.size}`}
                    label={`${variant.size} o'lcham`}
                    checked={variant.enabled}
                    onChange={checked => {
                      const next = [...formState.variants];
                      next[idx] = { ...variant, enabled: checked };
                      updateField('variants', next);
                    }}
                  />
                  <input
                    type="number"
                    min={0}
                    step={500}
                    aria-label={`${variant.size} narxi`}
                    disabled={!variant.enabled}
                    value={variant.price}
                    onChange={event => {
                      const next = [...formState.variants];
                      next[idx] = {
                        ...variant,
                        price: Math.max(0, Math.trunc(Number(event.target.value) || 0)),
                      };
                      updateField('variants', next);
                    }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="form-section">
            <h3>Tayyorlash va shakar</h3>
            <div className="checkbox-row">
              <Checkbox
                label="Issiq (Hot)"
                checked={formState.hotAvailable}
                onChange={checked => updateField('hotAvailable', checked)}
              />
              <Checkbox
                label="Sovuq (Cold)"
                checked={formState.coldAvailable}
                onChange={checked => updateField('coldAvailable', checked)}
              />
              <Checkbox
                label="Sotuvda faol"
                checked={formState.active}
                onChange={checked => updateField('active', checked)}
              />
            </div>
            <div className="checkbox-row">
              {Array.from(new Set([...defaultSugarLevels, ...formState.sugarLevels])).map(level => (
                <Checkbox
                  key={level}
                  label={sugarLevelLabels[level] ?? `Shakar ${level}`}
                  checked={formState.sugarLevels.includes(level)}
                  onChange={() => toggleArrayValue('sugarLevels', level)}
                />
              ))}
            </div>
          </div>

          {activeAddons.length > 0 && (
            <div className="form-section">
              <h3>Qo'shimchalar (sirop, topping, ingredient)</h3>
              <div className="checkbox-grid">
                {activeAddons.map(addon => (
                  <Checkbox
                    key={addon.id}
                    label={`${addon.name} (+${formatMoney(addon.price)})`}
                    checked={formState.addonIds.includes(addon.id)}
                    onChange={() => toggleArrayValue('addonIds', addon.id)}
                  />
                ))}
              </div>
            </div>
          )}

          {activeBranches.length > 0 && (
            <div className="form-section">
              <h3>Filiallarda mavjudlik</h3>
              <div className="checkbox-grid">
                {activeBranches.map(branch => (
                  <Checkbox
                    key={branch.id}
                    label={branch.name}
                    checked={formState.branchIds.includes(branch.id)}
                    onChange={() => toggleArrayValue('branchIds', branch.id)}
                  />
                ))}
              </div>
            </div>
          )}

          {formError && (
            <p className="form-error" role="alert">
              {formError}
            </p>
          )}
          <div className="dialog-actions">
            <Button variant="secondary" onClick={attemptClose} disabled={saveMutation.isPending}>
              Bekor qilish
            </Button>
            <Button type="submit" loading={saveMutation.isPending}>
              Saqlash
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmationDialog
        open={discardPrompt}
        title="Saqlanmagan o'zgarishlar"
        description="Mahsulot formasida saqlanmagan o'zgarishlar bor. Oynani yopishni tasdiqlaysizmi?"
        confirmLabel="Yopish"
        danger
        onClose={() => setDiscardPrompt(false)}
        onConfirm={async () => {
          setDirty(false);
          setEditorOpen(false);
        }}
      />

      <ConfirmationDialog
        open={archiveTarget !== null}
        title="Mahsulotni arxivlash"
        description={`"${archiveTarget?.name ?? ''}" mahsulotini arxivlashni tasdiqlaysizmi?`}
        confirmLabel="Arxivlash"
        danger
        onClose={() => setArchiveTarget(null)}
        onConfirm={async () => {
          if (archiveTarget) {
            await archiveMutation.mutateAsync(archiveTarget);
          }
        }}
      />
    </>
  );
}
