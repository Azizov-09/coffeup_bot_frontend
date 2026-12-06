import { z } from 'zod';
import { ApiError, apiRequest } from '../../lib/http';
import { ensureCsrfToken } from '../../lib/csrf';
import { normalizeUzbekPhone } from '../../lib/format';
import type { BusinessGateway } from './model';
import {
  auditOutSchema,
  bonusOutSchema,
  branchSchema,
  campaignOutSchema,
  categorySchema,
  historySchema,
  mapAddon,
  mapAuditLog,
  mapBonusTx,
  mapBranch,
  mapCategory,
  mapCustomerSummary,
  mapEmployee,
  mapKitchenOrder,
  mapOfficeOrder,
  mapOrderDetail,
  mapPayment,
  mapProduct,
  mapPromo,
  mapReferral,
  mapReview,
  mapSupportSummary,
  mapSupportThread,
  metricSchema,
  optionSchema,
  orderOutSchema,
  pageSchema,
  paymentOutSchema,
  paymentSettingOutSchema,
  productSchema,
  promoOutSchema,
  receiptOutSchema,
  referralOutSchema,
  reviewOutSchema,
  settingsOutSchema,
  summarySchema,
  supportOutSchema,
  userOutSchema,
  type ApiBranchOut,
  type ApiPaymentOut,
  type ApiPaymentSettingOut,
  type ApiReceiptOut,
} from './liveMappers';
import type { PaymentMethod, StaffRole } from '../../lib/labels';
import type {
  BusinessSettingsData,
  Campaign,
  Category,
  CustomerDetail,
  Employee,
  KitchenOrder,
  OrderActionType,
  PaymentActionType,
  PaymentSettingsData,
  ProductAddon,
  PromoCode,
} from './types';

function qs(params: Record<string, string | number | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== '') {
      sp.set(key, String(val));
    }
  }
  const str = sp.toString();
  return str ? `?${str}` : '';
}

function pagesCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / Math.max(1, pageSize)));
}

function splitHours(openingHours: string): { opens_at: string; closes_at: string } {
  const parts = openingHours.split(/[-–—]/).map(p => p.trim());
  const opens = parts[0] && /^\d{2}:\d{2}$/.test(parts[0]) ? parts[0] : '08:00';
  const closes = parts[1] && /^\d{2}:\d{2}$/.test(parts[1]) ? parts[1] : '23:00';
  return { opens_at: opens, closes_at: closes };
}

async function fetchBranchMap(signal?: AbortSignal): Promise<Map<string, string>> {
  const res = await apiRequest(`/api/v1/branches${qs({ page_size: 100 })}`, {
    ...(signal ? { signal } : {}),
    decode: raw => pageSchema(branchSchema).parse(raw),
  });
  return new Map(res.items.map(b => [b.id, b.name]));
}

async function fetchProductMap(signal?: AbortSignal): Promise<Map<string, string>> {
  const urls = [
    `/api/v1/products${qs({ page_size: 100 })}`,
    `/api/v1/products${qs({ status: 'archived', page_size: 100 })}`,
  ];
  const results = await Promise.allSettled(
    urls.map(url =>
      apiRequest(url, {
        ...(signal ? { signal } : {}),
        decode: raw => pageSchema(productSchema).parse(raw),
      }),
    ),
  );
  const map = new Map<string, string>();
  for (const res of results) {
    if (res.status === 'fulfilled') {
      for (const p of res.value.items) {
        map.set(p.id, p.name);
      }
    }
  }
  return map;
}

function tashkentDate(offsetDays = 0): string {
  const utc = Date.now() + offsetDays * 86_400_000;
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tashkent',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(utc));
}

async function safePayment(
  paymentId: string | null,
  signal?: AbortSignal,
): Promise<ApiPaymentOut | null> {
  if (!paymentId) return null;
  try {
    return await apiRequest(`/api/v1/payments/${encodeURIComponent(paymentId)}`, {
      ...(signal ? { signal } : {}),
      decode: raw => paymentOutSchema.parse(raw),
    });
  } catch {
    return null;
  }
}

async function safeLatestReceipt(
  paymentId: string | null,
  signal?: AbortSignal,
): Promise<ApiReceiptOut | null> {
  if (!paymentId) return null;
  try {
    const receipts = await apiRequest(
      `/api/v1/payments/${encodeURIComponent(paymentId)}/receipts`,
      {
        ...(signal ? { signal } : {}),
        decode: raw => z.array(receiptOutSchema).parse(raw),
      },
    );
    return receipts[receipts.length - 1] ?? null;
  } catch {
    return null;
  }
}

async function fetchOverviewMetrics(url: string, signal?: AbortSignal) {
  try {
    return await apiRequest(url, {
      ...(signal ? { signal } : {}),
      decode: raw => z.array(metricSchema).parse(raw),
    });
  } catch (err) {
    if (err instanceof ApiError && err.status === 403) return [];
    throw err;
  }
}

export const liveBusinessGateway: BusinessGateway = {
  available: true,

  async overview(filters, signal) {
    const query = qs({
      branch_id: filters.branch,
      date_from: filters.from,
      date_to: filters.to,
    });
    const [
      summary,
      revSeries,
      topProducts,
      recentOrdersPage,
      pendingPayPage,
      completedPage,
      cancelledPage,
      branchMap,
    ] = await Promise.all([
      apiRequest(`/api/v1/dashboard/summary${query}`, {
        signal,
        decode: raw => summarySchema.parse(raw),
      }),
      fetchOverviewMetrics(`/api/v1/reports/revenue${query}`, signal),
      fetchOverviewMetrics(`/api/v1/reports/products${query}`, signal),
      apiRequest(
        `/api/v1/orders${qs({ branch_id: filters.branch, date_from: filters.from, date_to: filters.to, page_size: 5 })}`,
        {
          signal,
          decode: raw => pageSchema(orderOutSchema).parse(raw),
        },
      ),
      apiRequest(
        `/api/v1/payments${qs({ branch_id: filters.branch, status: 'PENDING_VERIFICATION', page_size: 1 })}`,
        {
          signal,
          decode: raw => pageSchema(paymentOutSchema).parse(raw),
        },
      ),
      apiRequest(
        `/api/v1/orders${qs({ branch_id: filters.branch, date_from: filters.from, date_to: filters.to, status: 'COMPLETED', page_size: 1 })}`,
        {
          signal,
          decode: raw => pageSchema(orderOutSchema).parse(raw),
        },
      ),
      apiRequest(
        `/api/v1/orders${qs({ branch_id: filters.branch, date_from: filters.from, date_to: filters.to, status: 'CANCELLED', page_size: 1 })}`,
        {
          signal,
          decode: raw => pageSchema(orderOutSchema).parse(raw),
        },
      ),
      fetchBranchMap(signal),
    ]);
    const productMap =
      topProducts.length > 0 ? await fetchProductMap(signal) : new Map<string, string>();

    const completedOrders = summary.order_status_counts?.COMPLETED ?? completedPage.total;
    const cancelledOrders = summary.order_status_counts?.CANCELLED ?? cancelledPage.total;
    const activeOrders = Math.max(0, summary.orders - completedOrders - cancelledOrders);

    return {
      revenue: summary.collected_revenue,
      totalOrders: summary.orders,
      activeOrders,
      completedOrders,
      pendingPayments: pendingPayPage.total,
      revenueSeries: revSeries.map(m => ({ label: m.key, amount: m.revenue })),
      popularProducts: topProducts.map(m => ({
        id: m.key,
        name: productMap.get(m.key) ?? m.key,
        quantity: m.quantity ?? m.orders,
      })),
      recentOrders: recentOrdersPage.items.map(o => mapOfficeOrder(o, branchMap)),
    };
  },

  async branches(search, signal) {
    const res = await apiRequest(`/api/v1/branches${qs({ search, page_size: 100 })}`, {
      signal,
      decode: raw => pageSchema(branchSchema).parse(raw),
    });
    return res.items.map(mapBranch);
  },

  async saveBranch(input, logicalOperation) {
    if (input.latitude === null || input.longitude === null) {
      throw new ApiError(422, 'Filial uchun GPS kenglik va uzunlik koordinatalari talab qilinadi.');
    }
    const csrfToken = await ensureCsrfToken();
    const hours = splitHours(input.openingHours);
    const body = {
      name: input.name,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      phone: input.phone,
      opens_at: hours.opens_at,
      closes_at: hours.closes_at,
      delivery_fee: 0,
      minimum_order: input.minOrderAmount,
      active: input.active,
      ...(input.id ? { version: input.version ?? 1 } : {}),
    };
    const out: ApiBranchOut = await apiRequest(
      input.id ? `/api/v1/branches/${encodeURIComponent(input.id)}` : '/api/v1/branches',
      {
        method: input.id ? 'PATCH' : 'POST',
        csrfToken,
        logicalOperation,
        body,
        decode: raw => branchSchema.parse(raw),
      },
    );
    return mapBranch(out);
  },

  async archiveBranch(id, version, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    await apiRequest(`/api/v1/branches/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      csrfToken,
      logicalOperation,
      body: { version },
      decode: raw => raw,
    });
  },

  async orders(filters, signal) {
    const isActiveView = filters.status === 'ACTIVE';
    const [res, branchMap, payPage] = await Promise.all([
      apiRequest(
        `/api/v1/orders${qs({
          page: filters.page,
          page_size: isActiveView ? 100 : 25,
          search: filters.search,
          branch_id: filters.branch,
          status: isActiveView ? undefined : filters.status,
          date_from: filters.from,
          date_to: filters.to,
        })}`,
        {
          signal,
          decode: raw => pageSchema(orderOutSchema).parse(raw),
        },
      ),
      fetchBranchMap(signal),
      apiRequest(`/api/v1/payments${qs({ page_size: 100 })}`, {
        signal,
        decode: raw => pageSchema(paymentOutSchema).parse(raw),
      }).catch(() => ({ items: [] as ApiPaymentOut[] })),
    ]);

    const methodByOrder = new Map(payPage.items.map(p => [p.order_id, p.method]));

    let items = res.items.map(o =>
      mapOfficeOrder(o, branchMap, methodByOrder.get(o.id) ?? 'CASH'),
    );
    if (isActiveView) {
      items = items.filter(o =>
        ['ACCEPTED', 'PREPARING', 'READY', 'DELIVERING'].includes(o.status),
      );
    }
    if (filters.paymentStatus) {
      items = items.filter(o => o.paymentStatus === filters.paymentStatus);
    }
    if (filters.paymentMethod) {
      items = items.filter(o => o.paymentMethod === filters.paymentMethod);
    }

    return {
      items,
      page: res.page,
      pages: pagesCount(res.total, res.page_size),
      total: res.total,
    };
  },

  async order(id, signal) {
    const [out, history, branchMap] = await Promise.all([
      apiRequest(`/api/v1/orders/${encodeURIComponent(id)}`, {
        signal,
        decode: raw => orderOutSchema.parse(raw),
      }),
      apiRequest(`/api/v1/orders/${encodeURIComponent(id)}/history`, {
        signal,
        decode: raw => z.array(historySchema).parse(raw),
      }).catch(() => []),
      fetchBranchMap(signal),
    ]);
    const [payment, receipt] = await Promise.all([
      safePayment(out.payment_id, signal),
      safeLatestReceipt(out.payment_id, signal),
    ]);
    return mapOrderDetail(out, branchMap, history, payment, receipt);
  },

  async createOrder(input, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    const out = await apiRequest('/api/v1/orders', {
      method: 'POST',
      csrfToken,
      logicalOperation,
      body: {
        branch_id: input.branchId,
        fulfillment: input.fulfillment,
        payment_method: input.paymentMethod,
        items: input.items.map(item => ({
          product_id: item.productId,
          size: item.size,
          temperature: item.temperature ?? 'HOT',
          sugar: Number.parseInt(item.sugar ?? '0', 10) || 0,
          option_ids: item.addonIds,
          quantity: item.quantity,
        })),
        address:
          input.fulfillment === 'DELIVERY' && input.address
            ? { label: input.customerName, address: input.address }
            : null,
        notes: [input.customerName, input.customerPhone, input.instructions]
          .filter(Boolean)
          .join(' · '),
      },
      decode: raw => orderOutSchema.parse(raw),
    });
    const branchMap = await fetchBranchMap();
    return mapOrderDetail(out, branchMap, [], null, null);
  },

  async updateOrder(id, input, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    const out = await apiRequest(`/api/v1/orders/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      csrfToken,
      logicalOperation,
      body: {
        version: input.version,
        notes: input.instructions ?? '',
      },
      decode: raw => orderOutSchema.parse(raw),
    });
    const branchMap = await fetchBranchMap();
    return mapOrderDetail(out, branchMap, [], null, null);
  },

  async orderAction(id, action, payload, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    const actionPaths: Record<OrderActionType, string> = {
      ACCEPT: 'accept',
      START_PREP: 'start-preparation',
      READY: 'mark-ready',
      DISPATCH: 'dispatch',
      COMPLETE: 'complete',
      CANCEL: 'cancel',
    };
    const out = await apiRequest(
      `/api/v1/orders/${encodeURIComponent(id)}/${actionPaths[action]}`,
      {
        method: 'POST',
        csrfToken,
        logicalOperation,
        body: {
          version: payload.version,
          ...(payload.reason ? { reason: payload.reason } : {}),
        },
        decode: raw => orderOutSchema.parse(raw),
      },
    );
    const [branchMap, history, payment, receipt] = await Promise.all([
      fetchBranchMap(),
      apiRequest(`/api/v1/orders/${encodeURIComponent(id)}/history`, {
        decode: raw => z.array(historySchema).parse(raw),
      }).catch(() => []),
      safePayment(out.payment_id),
      safeLatestReceipt(out.payment_id),
    ]);
    return mapOrderDetail(out, branchMap, history, payment, receipt);
  },

  async deliveries(branch, search, signal) {
    const [readyRes, delivRes, branchMap] = await Promise.all([
      apiRequest(
        `/api/v1/orders${qs({ branch_id: branch, status: 'READY', search, page_size: 50 })}`,
        { signal, decode: raw => pageSchema(orderOutSchema).parse(raw) },
      ),
      apiRequest(
        `/api/v1/orders${qs({ branch_id: branch, status: 'DELIVERING', search, page_size: 50 })}`,
        { signal, decode: raw => pageSchema(orderOutSchema).parse(raw) },
      ),
      fetchBranchMap(signal),
    ]);
    return [...readyRes.items, ...delivRes.items]
      .filter(o => o.fulfillment === 'DELIVERY')
      .map(o => mapOrderDetail(o, branchMap, [], null, null));
  },

  async kitchen(signal) {
    const [acceptedRes, preparingRes, readyRes] = await Promise.all([
      apiRequest(`/api/v1/orders${qs({ status: 'ACCEPTED', page_size: 50 })}`, {
        signal,
        decode: raw => pageSchema(orderOutSchema).parse(raw),
      }),
      apiRequest(`/api/v1/orders${qs({ status: 'PREPARING', page_size: 50 })}`, {
        signal,
        decode: raw => pageSchema(orderOutSchema).parse(raw),
      }),
      apiRequest(`/api/v1/orders${qs({ status: 'READY', page_size: 50 })}`, {
        signal,
        decode: raw => pageSchema(orderOutSchema).parse(raw),
      }),
    ]);
    return [...acceptedRes.items, ...preparingRes.items, ...readyRes.items]
      .map(mapKitchenOrder)
      .filter((x): x is KitchenOrder => x !== null);
  },

  async kitchenAction(id, action, version, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    const suffix = action === 'START' ? 'start-preparation' : 'mark-ready';
    await apiRequest(`/api/v1/orders/${encodeURIComponent(id)}/${suffix}`, {
      method: 'POST',
      csrfToken,
      logicalOperation,
      body: { version },
      decode: raw => orderOutSchema.parse(raw),
    });
  },

  async categories(signal) {
    const res = await apiRequest(`/api/v1/categories${qs({ page_size: 100 })}`, {
      signal,
      decode: raw => pageSchema(categorySchema).parse(raw),
    });
    return res.items.map(mapCategory);
  },

  async saveCategory(input, logicalOperation): Promise<Category> {
    const csrfToken = await ensureCsrfToken();
    const out = await apiRequest(
      input.id ? `/api/v1/categories/${encodeURIComponent(input.id)}` : '/api/v1/categories',
      {
        method: input.id ? 'PATCH' : 'POST',
        csrfToken,
        logicalOperation,
        body: {
          name: input.name,
          sort_order: input.sortOrder,
          active: input.active,
          ...(input.id ? { version: input.version ?? 1 } : {}),
        },
        decode: raw => categorySchema.parse(raw),
      },
    );
    return mapCategory(out);
  },

  async archiveCategory(id, version, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    await apiRequest(`/api/v1/categories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      csrfToken,
      logicalOperation,
      body: { version },
      decode: raw => raw,
    });
  },

  async addons(kind, signal) {
    const res = await apiRequest(`/api/v1/product-options${qs({ page_size: 100 })}`, {
      signal,
      decode: raw => pageSchema(optionSchema).parse(raw),
    });
    return res.items
      .filter(o => !kind || (kind !== 'SUGAR' && o.kind === kind))
      .map(mapAddon);
  },

  async saveAddon(input, logicalOperation): Promise<ProductAddon> {
    if (input.kind === 'SUGAR') {
      throw new ApiError(
        422,
        "Shakar darajalari har bir mahsulot ichida sozlanadi; qo'shimchalar katalogida faqat Sirop, Topping yoki Ingredient saqlanadi.",
      );
    }
    const csrfToken = await ensureCsrfToken();
    const out = await apiRequest(
      input.id
        ? `/api/v1/product-options/${encodeURIComponent(input.id)}`
        : '/api/v1/product-options',
      {
        method: input.id ? 'PATCH' : 'POST',
        csrfToken,
        logicalOperation,
        body: {
          name: input.name,
          kind: input.kind,
          price: input.price,
          active: input.active,
          ...(input.id ? { version: input.version ?? 1 } : {}),
        },
        decode: raw => optionSchema.parse(raw),
      },
    );
    return mapAddon(out);
  },

  async archiveAddon(id, version, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    await apiRequest(`/api/v1/product-options/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      csrfToken,
      logicalOperation,
      body: { version },
      decode: raw => raw,
    });
  },

  async products(filters, signal) {
    const [prodRes, catRes, optRes] = await Promise.all([
      apiRequest(
        `/api/v1/products${qs({
          search: filters.search,
          branch_id: filters.branchId,
          status:
            filters.active === 'true'
              ? 'active'
              : filters.active === 'false'
                ? 'archived'
                : '',
          page_size: 100,
        })}`,
        { signal, decode: raw => pageSchema(productSchema).parse(raw) },
      ),
      apiRequest(`/api/v1/categories${qs({ page_size: 100 })}`, {
        signal,
        decode: raw => pageSchema(categorySchema).parse(raw),
      }),
      apiRequest(`/api/v1/product-options${qs({ page_size: 100 })}`, {
        signal,
        decode: raw => pageSchema(optionSchema).parse(raw),
      }),
    ]);

    const catMap = new Map(catRes.items.map(c => [c.id, c.name]));
    const addonsByProduct = new Map<string, string[]>();
    for (const opt of optRes.items) {
      for (const pid of opt.product_ids ?? []) {
        const list = addonsByProduct.get(pid) ?? [];
        list.push(opt.id);
        addonsByProduct.set(pid, list);
      }
    }

    return prodRes.items
      .filter(p => !filters.categoryId || p.category_id === filters.categoryId)
      .filter(p =>
        filters.active === 'true'
          ? p.active
          : filters.active === 'false'
            ? !p.active
            : true,
      )
      .map(p => mapProduct(p, catMap, addonsByProduct));
  },

  async saveProduct(input, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    const temperatures = [
      input.hotAvailable ? 'HOT' : null,
      input.coldAvailable ? 'COLD' : null,
    ].filter((x): x is string => x !== null);
    const variants = input.variants
      .filter(v => v.enabled)
      .map(v => ({ size: v.size, price: v.price }));
    const sugar_levels = input.sugarLevels.map(s => Number.parseInt(s, 10) || 0);

    let saved = await apiRequest(
      input.id ? `/api/v1/products/${encodeURIComponent(input.id)}` : '/api/v1/products',
      {
        method: input.id ? 'PATCH' : 'POST',
        csrfToken,
        logicalOperation,
        body: {
          category_id: input.categoryId,
          name: input.name,
          description: input.description,
          active: input.active,
          ...(input.id ? { version: input.version ?? 1 } : {}),
          temperatures,
          sugar_levels,
          ...(input.flavors?.length ? { flavors: input.flavors } : {}),
          variants,
        },
        decode: raw => productSchema.parse(raw),
      },
    );

    if (input.imageFile) {
      const fd = new FormData();
      fd.append('file', input.imageFile);
      saved = await apiRequest(
        `/api/v1/products/${encodeURIComponent(saved.id)}/image${qs({ version: saved.version })}`,
        {
          method: 'POST',
          csrfToken,
          logicalOperation: `${logicalOperation}:image`,
          formData: fd,
          decode: raw => productSchema.parse(raw),
        },
      );
    }

    if (input.branchIds.length > 0) {
      const allBranches = await apiRequest(`/api/v1/branches${qs({ page_size: 100 })}`, {
        decode: raw => pageSchema(branchSchema).parse(raw),
      });
      await Promise.all(
        allBranches.items.map(b =>
          apiRequest(
            `/api/v1/products/${encodeURIComponent(saved.id)}/availability/${encodeURIComponent(b.id)}`,
            {
              method: 'PUT',
              csrfToken,
              logicalOperation: `${logicalOperation}:avail:${b.id}`,
              body: { available: input.branchIds.includes(b.id) },
              decode: raw => raw,
            },
          ),
        ),
      );
    }

    return mapProduct(saved, new Map(), new Map([[saved.id, input.addonIds]]));
  },

  async archiveProduct(id, version, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    await apiRequest(`/api/v1/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      csrfToken,
      logicalOperation,
      body: { version },
      decode: raw => raw,
    });
  },

  async payments(filters, signal) {
    const [res, ordersPage, branchMap] = await Promise.all([
      apiRequest(
        `/api/v1/payments${qs({
          page: filters.page,
          page_size: 25,
          search: filters.search,
          branch_id: filters.branch,
          status: filters.status,
        })}`,
        { signal, decode: raw => pageSchema(paymentOutSchema).parse(raw) },
      ),
      apiRequest(`/api/v1/orders${qs({ page_size: 100 })}`, {
        signal,
        decode: raw => pageSchema(orderOutSchema).parse(raw),
      }).catch(() => ({ items: [], total: 0, page: 1, page_size: 25 })),
      fetchBranchMap(signal).catch(() => new Map<string, string>()),
    ]);

    const orderMap = new Map(
      ordersPage.items.map(o => {
        const office = mapOfficeOrder(o, branchMap);
        return [
          o.id,
          {
            number: office.number,
            branchId: office.branchId,
            branchName: office.branchName,
            customerName: office.customerName,
          },
        ];
      }),
    );

    const receipts = await Promise.all(
      res.items.map(p =>
        p.method === 'CASH' ? Promise.resolve(null) : safeLatestReceipt(p.id, signal),
      ),
    );

    let items = res.items.map((p, idx) => mapPayment(p, orderMap, receipts[idx] ?? null));
    if (filters.method) {
      items = items.filter(p => p.method === filters.method);
    }

    return {
      items,
      page: res.page,
      pages: pagesCount(res.total, res.page_size),
      total: res.total,
    };
  },

  async paymentAction(id, action, payload, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    const current = await apiRequest(`/api/v1/payments/${encodeURIComponent(id)}`, {
      decode: raw => paymentOutSchema.parse(raw),
    });
    const actionPaths: Record<PaymentActionType, string> = {
      APPROVE: 'approve',
      REJECT: 'reject',
      CONFIRM_CASH: 'confirm-cash',
      REFUND: 'refund',
    };
    const out = await apiRequest(
      `/api/v1/payments/${encodeURIComponent(id)}/${actionPaths[action]}`,
      {
        method: 'POST',
        csrfToken,
        logicalOperation,
        body: {
          version: payload.version,
          reason: payload.reason ?? '',
          amount: current.amount,
        },
        decode: raw => paymentOutSchema.parse(raw),
      },
    );
    const receipt = await safeLatestReceipt(out.id);
    return mapPayment(out, new Map(), receipt);
  },

  async employees(filters, signal) {
    const res = await apiRequest(
      `/api/v1/employees${qs({
        search: filters.search,
        branch_id: filters.branchId,
        page_size: 100,
      })}`,
      { signal, decode: raw => pageSchema(userOutSchema).parse(raw) },
    );
    return res.items
      .filter(u => !filters.role || u.role === (filters.role as StaffRole))
      .map(mapEmployee);
  },

  async saveEmployee(input, logicalOperation): Promise<Employee> {
    const csrfToken = await ensureCsrfToken();
    const branch_ids = input.branchId ? [input.branchId] : [];
    const out = await apiRequest(
      input.id ? `/api/v1/employees/${encodeURIComponent(input.id)}` : '/api/v1/employees',
      {
        method: input.id ? 'PATCH' : 'POST',
        csrfToken,
        logicalOperation,
        body: input.id
          ? {
              version: input.version ?? 1,
              name: input.fullName,
              role: input.role,
              branch_ids,
            }
          : {
              name: input.fullName,
              login: input.username,
              password: input.initialPassword ?? '',
              role: input.role,
              branch_ids,
            },
        decode: raw => userOutSchema.parse(raw),
      },
    );
    return mapEmployee(out);
  },

  async setEmployeeActive(id, active, version, logicalOperation) {
    if (active) {
      throw new ApiError(
        422,
        "Backend API faqat xodimni faolsizlantirish (/deactivate) amali uchun endpoint taqdim etgan.",
      );
    }
    const csrfToken = await ensureCsrfToken();
    await apiRequest(`/api/v1/employees/${encodeURIComponent(id)}/deactivate`, {
      method: 'POST',
      csrfToken,
      logicalOperation,
      body: { version },
      decode: raw => raw,
    });
    return {
      id,
      fullName: '',
      username: '',
      phone: '',
      role: 'OPERATOR',
      branchId: null,
      branchName: null,
      active: false,
      createdAt: new Date().toISOString(),
      version: version + 1,
    };
  },

  async customers(search, page, signal) {
    const res = await apiRequest(
      `/api/v1/customers${qs({ search, page, page_size: 25 })}`,
      { signal, decode: raw => pageSchema(userOutSchema).parse(raw) },
    );
    return {
      items: res.items.map(mapCustomerSummary),
      page: res.page,
      pages: pagesCount(res.total, res.page_size),
      total: res.total,
    };
  },

  async customer(id, signal): Promise<CustomerDetail> {
    const [u, ordersPage, bonusesPage, referralsPage, reviewsPage, supportPage, branchMap] =
      await Promise.all([
        apiRequest(`/api/v1/customers/${encodeURIComponent(id)}`, {
          signal,
          decode: raw => userOutSchema.parse(raw),
        }),
        apiRequest(`/api/v1/customers/${encodeURIComponent(id)}/orders${qs({ page_size: 50 })}`, {
          signal,
          decode: raw => pageSchema(orderOutSchema).parse(raw),
        }),
        apiRequest(
          `/api/v1/customers/${encodeURIComponent(id)}/bonus-transactions${qs({ page_size: 50 })}`,
          {
            signal,
            decode: raw => pageSchema(bonusOutSchema).parse(raw),
          },
        ).catch(() => ({ items: [], total: 0, page: 1, page_size: 50 })),
        apiRequest(`/api/v1/referrals${qs({ page_size: 50 })}`, {
          signal,
          decode: raw => pageSchema(referralOutSchema).parse(raw),
        }).catch(() => ({ items: [], total: 0, page: 1, page_size: 50 })),
        apiRequest(`/api/v1/reviews${qs({ page_size: 50 })}`, {
          signal,
          decode: raw => pageSchema(reviewOutSchema).parse(raw),
        }).catch(() => ({ items: [], total: 0, page: 1, page_size: 50 })),
        apiRequest(`/api/v1/support${qs({ page_size: 50 })}`, {
          signal,
          decode: raw => pageSchema(supportOutSchema).parse(raw),
        }).catch(() => ({ items: [], total: 0, page: 1, page_size: 50 })),
        fetchBranchMap(signal),
      ]);

    const orders = ordersPage.items.map(o => mapOfficeOrder(o, branchMap));
    const totalSpent = orders
      .filter(o => o.paymentStatus === 'PAID')
      .reduce((acc, o) => acc + o.total, 0);

    return {
      ...mapCustomerSummary(u),
      ordersCount: ordersPage.total,
      totalSpent,
      lastOrderAt: orders[0]?.createdAt ?? null,
      orders,
      bonusTransactions: bonusesPage.items.map(mapBonusTx),
      referrals: referralsPage.items
        .filter(r => r.referrer_id === id || r.customer_id === id)
        .map(mapReferral),
      reviews: reviewsPage.items.filter(r => r.user_id === id).map(mapReview),
      supportThreads: supportPage.items.filter(s => s.user_id === id).map(mapSupportSummary),
    };
  },

  async promos(search, signal) {
    const res = await apiRequest(`/api/v1/promo-codes${qs({ search, page_size: 100 })}`, {
      signal,
      decode: raw => pageSchema(promoOutSchema).parse(raw),
    });
    return res.items.map(mapPromo);
  },

  async savePromo(input, logicalOperation): Promise<PromoCode> {
    const csrfToken = await ensureCsrfToken();
    const expiresAt = input.expiresAt
      ? input.expiresAt.includes('T')
        ? input.expiresAt
        : `${input.expiresAt}T23:59:59Z`
      : new Date(Date.now() + 30 * 86400 * 1000).toISOString();
    const out = await apiRequest(
      input.id ? `/api/v1/promo-codes/${encodeURIComponent(input.id)}` : '/api/v1/promo-codes',
      {
        method: input.id ? 'PATCH' : 'POST',
        csrfToken,
        logicalOperation,
        body: {
          code: input.code,
          kind: input.discountType,
          value: input.discountValue,
          minimum_order: input.minOrderAmount,
          usage_limit: input.usageLimit ?? 0,
          expires_at: expiresAt,
          ...(input.id ? { version: input.version ?? 1 } : { active: input.active }),
        },
        decode: raw => promoOutSchema.parse(raw),
      },
    );
    return mapPromo(out);
  },

  async deactivatePromo(id, version, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    await apiRequest(`/api/v1/promo-codes/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      csrfToken,
      logicalOperation,
      body: { version },
      decode: raw => raw,
    });
  },

  async bonuses(signal) {
    const [settings, txPage] = await Promise.all([
      apiRequest('/api/v1/settings', { signal, decode: raw => settingsOutSchema.parse(raw) }),
      apiRequest(`/api/v1/bonus-transactions${qs({ page_size: 50 })}`, {
        signal,
        decode: raw => pageSchema(bonusOutSchema).parse(raw),
      }),
    ]);
    return {
      enabled: settings.bonus_percent > 0,
      earnPercent: settings.bonus_percent,
      maxRedeemPercent: 100,
      welcomeBonus: 0,
      version: settings.version,
      transactions: txPage.items.map(mapBonusTx),
    };
  },

  async saveBonusSettings(input, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    const current = await apiRequest('/api/v1/settings', {
      decode: raw => settingsOutSchema.parse(raw),
    });
    const updated = await apiRequest('/api/v1/settings', {
      method: 'PATCH',
      csrfToken,
      logicalOperation,
      body: {
        version: input.version,
        bonus_percent: input.enabled ? input.earnPercent : 0,
        referral_reward: current.referral_reward,
      },
      decode: raw => settingsOutSchema.parse(raw),
    });
    const txPage = await apiRequest(`/api/v1/bonus-transactions${qs({ page_size: 50 })}`, {
      decode: raw => pageSchema(bonusOutSchema).parse(raw),
    });
    return {
      enabled: updated.bonus_percent > 0,
      earnPercent: updated.bonus_percent,
      maxRedeemPercent: input.maxRedeemPercent,
      welcomeBonus: input.welcomeBonus,
      version: updated.version,
      transactions: txPage.items.map(mapBonusTx),
    };
  },

  async referrals(signal) {
    const [settings, refPage, revPage] = await Promise.all([
      apiRequest('/api/v1/settings', { signal, decode: raw => settingsOutSchema.parse(raw) }),
      apiRequest(`/api/v1/referrals${qs({ page_size: 50 })}`, {
        signal,
        decode: raw => pageSchema(referralOutSchema).parse(raw),
      }),
      apiRequest(`/api/v1/reviews${qs({ page_size: 50 })}`, {
        signal,
        decode: raw => pageSchema(reviewOutSchema).parse(raw),
      }),
    ]);
    return {
      enabled: settings.referral_reward > 0,
      referrerReward: settings.referral_reward,
      refereeDiscount: 0,
      version: settings.version,
      history: refPage.items.map(mapReferral),
      reviews: revPage.items.map(mapReview),
    };
  },

  async saveReferralSettings(input, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    const current = await apiRequest('/api/v1/settings', {
      decode: raw => settingsOutSchema.parse(raw),
    });
    const updated = await apiRequest('/api/v1/settings', {
      method: 'PATCH',
      csrfToken,
      logicalOperation,
      body: {
        version: input.version,
        bonus_percent: current.bonus_percent,
        referral_reward: input.enabled ? input.referrerReward : 0,
      },
      decode: raw => settingsOutSchema.parse(raw),
    });
    const [refPage, revPage] = await Promise.all([
      apiRequest(`/api/v1/referrals${qs({ page_size: 50 })}`, {
        decode: raw => pageSchema(referralOutSchema).parse(raw),
      }),
      apiRequest(`/api/v1/reviews${qs({ page_size: 50 })}`, {
        decode: raw => pageSchema(reviewOutSchema).parse(raw),
      }),
    ]);
    return {
      enabled: updated.referral_reward > 0,
      referrerReward: updated.referral_reward,
      refereeDiscount: input.refereeDiscount,
      version: updated.version,
      history: refPage.items.map(mapReferral),
      reviews: revPage.items.map(mapReview),
    };
  },

  async campaigns(signal) {
    const res = await apiRequest(`/api/v1/campaigns${qs({ page_size: 50 })}`, {
      signal,
      decode: raw => pageSchema(campaignOutSchema).parse(raw),
    });
    return res.items.map(c => ({
      id: c.id,
      title: c.name,
      message: c.text,
      imageUrl: null,
      consentFilter: 'ALL_CONSENTED' as const,
      status: c.sent_at ? ('SENT' as const) : ('DRAFT' as const),
      sentCount: c.sent_at ? 1 : 0,
      deliveredCount: c.sent_at ? 1 : 0,
      failedCount: 0,
      createdAt: c.created_at,
    }));
  },

  async createCampaign(input, logicalOperation): Promise<Campaign> {
    const csrfToken = await ensureCsrfToken();
    const c = await apiRequest('/api/v1/campaigns', {
      method: 'POST',
      csrfToken,
      logicalOperation,
      body: { name: input.title, text: input.message },
      decode: raw => campaignOutSchema.parse(raw),
    });
    return {
      id: c.id,
      title: c.name,
      message: c.text,
      imageUrl: null,
      consentFilter: input.consentFilter,
      status: c.sent_at ? 'SENT' : 'DRAFT',
      sentCount: 0,
      deliveredCount: 0,
      failedCount: 0,
      createdAt: c.created_at,
    };
  },

  async sendCampaign(id, logicalOperation): Promise<Campaign> {
    const csrfToken = await ensureCsrfToken();
    const list = await apiRequest(`/api/v1/campaigns${qs({ page_size: 100 })}`, {
      decode: raw => pageSchema(campaignOutSchema).parse(raw),
    });
    const current = list.items.find(c => c.id === id);
    const c = await apiRequest(`/api/v1/campaigns/${encodeURIComponent(id)}/send`, {
      method: 'POST',
      csrfToken,
      logicalOperation,
      body: { version: current?.version ?? 1 },
      decode: raw => campaignOutSchema.parse(raw),
    });
    return {
      id: c.id,
      title: c.name,
      message: c.text,
      imageUrl: null,
      consentFilter: 'ALL_CONSENTED',
      status: 'SENT',
      sentCount: 1,
      deliveredCount: 1,
      failedCount: 0,
      createdAt: c.created_at,
    };
  },

  async supportThreads(status, signal) {
    const res = await apiRequest(`/api/v1/support${qs({ page_size: 50 })}`, {
      signal,
      decode: raw => pageSchema(supportOutSchema).parse(raw),
    });
    return res.items
      .map(mapSupportSummary)
      .filter(item => !status || item.status === status);
  },

  async supportThread(id, signal) {
    const out = await apiRequest(`/api/v1/support/${encodeURIComponent(id)}`, {
      signal,
      decode: raw => supportOutSchema.parse(raw),
    });
    return mapSupportThread(out);
  },

  async replySupport(id, bodyText, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    const current = await apiRequest(`/api/v1/support/${encodeURIComponent(id)}`, {
      decode: raw => supportOutSchema.parse(raw),
    });
    const out = await apiRequest(`/api/v1/support/${encodeURIComponent(id)}/reply`, {
      method: 'POST',
      csrfToken,
      logicalOperation,
      body: { version: current.version, text: bodyText },
      decode: raw => supportOutSchema.parse(raw),
    });
    return mapSupportThread(out);
  },

  async closeSupport(id, version, logicalOperation) {
    const csrfToken = await ensureCsrfToken();
    const out = await apiRequest(`/api/v1/support/${encodeURIComponent(id)}/close`, {
      method: 'POST',
      csrfToken,
      logicalOperation,
      body: { version },
      decode: raw => supportOutSchema.parse(raw),
    });
    return mapSupportThread(out);
  },

  async reports(filters, signal) {
    const query = qs({
      branch_id: filters.branch,
      date_from: filters.from,
      date_to: filters.to,
    });
    const useRollingPeriods = !filters.from && !filters.to;
    const today = useRollingPeriods ? tashkentDate(0) : '';
    const weekStart = useRollingPeriods ? tashkentDate(-6) : '';
    const monthStart = useRollingPeriods ? `${today.slice(0, 8)}01` : '';

    const [
      summary,
      revSeries,
      prodMetrics,
      branchMetrics,
      completedPage,
      cancelledPage,
      pendingPage,
      dailySummary,
      weeklySummary,
      monthlySummary,
      branchMap,
      productMap,
    ] = await Promise.all([
      apiRequest(`/api/v1/reports/summary${query}`, {
        signal,
        decode: raw => summarySchema.parse(raw),
      }),
      apiRequest(`/api/v1/reports/revenue${query}`, {
        signal,
        decode: raw => z.array(metricSchema).parse(raw),
      }),
      apiRequest(`/api/v1/reports/products${query}`, {
        signal,
        decode: raw => z.array(metricSchema).parse(raw),
      }),
      apiRequest(`/api/v1/reports/branches${query}`, {
        signal,
        decode: raw => z.array(metricSchema).parse(raw),
      }),
      apiRequest(
        `/api/v1/orders${qs({ branch_id: filters.branch, date_from: filters.from, date_to: filters.to, status: 'COMPLETED', page_size: 1 })}`,
        { signal, decode: raw => pageSchema(orderOutSchema).parse(raw) },
      ),
      apiRequest(
        `/api/v1/orders${qs({ branch_id: filters.branch, date_from: filters.from, date_to: filters.to, status: 'CANCELLED', page_size: 1 })}`,
        { signal, decode: raw => pageSchema(orderOutSchema).parse(raw) },
      ),
      apiRequest(
        `/api/v1/payments${qs({ branch_id: filters.branch, status: 'PENDING_VERIFICATION', page_size: 1 })}`,
        { signal, decode: raw => pageSchema(paymentOutSchema).parse(raw) },
      ),
      useRollingPeriods
        ? apiRequest(
            `/api/v1/reports/summary${qs({ branch_id: filters.branch, date_from: today, date_to: today })}`,
            { signal, decode: raw => summarySchema.parse(raw) },
          )
        : Promise.resolve(null),
      useRollingPeriods
        ? apiRequest(
            `/api/v1/reports/summary${qs({ branch_id: filters.branch, date_from: weekStart, date_to: today })}`,
            { signal, decode: raw => summarySchema.parse(raw) },
          )
        : Promise.resolve(null),
      useRollingPeriods
        ? apiRequest(
            `/api/v1/reports/summary${qs({ branch_id: filters.branch, date_from: monthStart, date_to: today })}`,
            { signal, decode: raw => summarySchema.parse(raw) },
          )
        : Promise.resolve(null),
      fetchBranchMap(signal).catch(() => new Map<string, string>()),
      fetchProductMap(signal),
    ]);

    const completedOrders = summary.order_status_counts?.COMPLETED ?? completedPage.total;
    const cancelledOrders = summary.order_status_counts?.CANCELLED ?? cancelledPage.total;
    const fallbackAov =
      completedOrders > 0 ? Math.round(summary.collected_revenue / completedOrders) : 0;
    const surchargeTotal = summary.order_surcharge_total ?? summary.surcharge_total;
    const paymentMethods: PaymentMethod[] = ['CASH', 'CARD_TRANSFER', 'QR_TRANSFER'];
    const methodRevenue = summary.payment_method_revenue;

    return {
      dailyRevenue: dailySummary ? dailySummary.collected_revenue : summary.collected_revenue,
      weeklyRevenue: weeklySummary ? weeklySummary.collected_revenue : summary.collected_revenue,
      monthlyRevenue: monthlySummary ? monthlySummary.collected_revenue : summary.collected_revenue,
      totalOrders: summary.orders,
      completedOrders,
      cancelledOrders,
      averageOrderValue: summary.average_order_value ?? fallbackAov,
      pendingPaymentsCount: pendingPage.total,
      pendingPaymentsAmount: summary.unpaid,
      ...(typeof summary.paid_orders === 'number' ? { paidOrders: summary.paid_orders } : {}),
      ...(typeof summary.active_customers === 'number'
        ? { activeCustomers: summary.active_customers }
        : {}),
      refundTotal: summary.refunded,
      ...(typeof surchargeTotal === 'number' ? { orderSurchargeTotal: surchargeTotal } : {}),
      discountTotal: summary.discount_total ?? 0,
      bonusUsedTotal: summary.bonus_spent_total ?? 0,
      revenueSeries: revSeries.map(m => ({ label: m.key, amount: m.revenue, orders: m.orders })),
      bestsellers: prodMetrics.map(m => ({
        id: m.key,
        name: productMap.get(m.key) ?? m.key,
        quantity: m.quantity ?? m.orders,
        revenue: m.revenue,
      })),
      paymentBreakdown: methodRevenue
        ? paymentMethods.map(method => ({
            method,
            count: 0,
            amount: methodRevenue[method] ?? 0,
          }))
        : [],
      branchPerformance: branchMetrics.map(m => ({
        branchId: m.key,
        branchName: branchMap.get(m.key) ?? m.key,
        orders: m.orders,
        revenue: m.revenue,
        cancelled: 0,
      })),
    };
  },

  async businessSettings(signal): Promise<BusinessSettingsData> {
    const out = await apiRequest('/api/v1/settings', {
      signal,
      decode: raw => settingsOutSchema.parse(raw),
    });
    const contactPhone = typeof out.contact_phone === 'string' ? out.contact_phone.trim() : '';
    return {
      businessName: 'COFFEEUP.UZ',
      brandTagline: 'Har kuni. Har bir finjonda.',
      supportPhone: contactPhone,
      contactPhoneAvailable: typeof out.contact_phone === 'string',
      supportEmail: '',
      address: '',
      deliveryEnabled: true,
      defaultDeliveryFee: 0,
      defaultMinOrder: 0,
      prepTimeMinutes: 10,
      version: out.version,
    };
  },

  async saveBusinessSettings(input, logicalOperation): Promise<BusinessSettingsData> {
    const csrfToken = await ensureCsrfToken();
    const current = await apiRequest('/api/v1/settings', {
      decode: raw => settingsOutSchema.parse(raw),
    });
    const rawPhone = input.supportPhone.trim();
    const normalizedPhone = normalizeUzbekPhone(rawPhone);
    if (rawPhone && !normalizedPhone) {
      throw new ApiError(
        422,
        "Faqat to'g'ri O'zbekiston telefon raqamini kiriting (+998 XX XXX-XX-XX).",
      );
    }
    const backendSupportsContact = typeof current.contact_phone === 'string';
    if (rawPhone && !backendSupportsContact) {
      throw new ApiError(
        400,
        "Backend aloqa sozlamalari shartnomasi hali mavjud emas. Avval backend yangilanishini joylashtiring.",
      );
    }
    const updated = await apiRequest('/api/v1/settings', {
      method: 'PATCH',
      csrfToken,
      logicalOperation,
      body: {
        version: input.version,
        bonus_percent: current.bonus_percent,
        referral_reward: current.referral_reward,
        ...(normalizedPhone ? { contact_phone: normalizedPhone } : {}),
      },
      decode: raw => settingsOutSchema.parse(raw),
    });
    return {
      ...input,
      supportPhone:
        typeof updated.contact_phone === 'string'
          ? updated.contact_phone
          : normalizedPhone ?? input.supportPhone,
      contactPhoneAvailable: typeof updated.contact_phone === 'string',
      version: updated.version,
    };
  },

  async paymentSettings(signal): Promise<PaymentSettingsData> {
    const list = await apiRequest('/api/v1/payment-settings', {
      signal,
      decode: raw => z.array(paymentSettingOutSchema).parse(raw),
    });
    const byMethod = new Map<PaymentMethod, ApiPaymentSettingOut>(
      list.map(item => [item.method, item]),
    );
    const cash = byMethod.get('CASH');
    const card = byMethod.get('CARD_TRANSFER');
    const qr = byMethod.get('QR_TRANSFER');
    const primary = card ?? qr ?? cash;

    return {
      recipientCard: primary?.card_number ?? '',
      recipientName: primary?.recipient ?? '',
      cashEnabled: cash?.active ?? true,
      cardTransferEnabled: card?.active ?? false,
      qrTransferEnabled: qr?.active ?? false,
      qrImageUrl: qr?.qr_url
        ? `/api/v1/payment-settings/${encodeURIComponent(qr.id)}/qr-file`
        : null,
      branchSettings: [],
      auditHistory: [],
      version: primary?.version ?? 1,
    };
  },

  async savePaymentSettings(input, logicalOperation): Promise<PaymentSettingsData> {
    const csrfToken = await ensureCsrfToken();
    const list = await apiRequest('/api/v1/payment-settings', {
      decode: raw => z.array(paymentSettingOutSchema).parse(raw),
    });
    const byMethod = new Map<PaymentMethod, ApiPaymentSettingOut>(
      list.map(item => [item.method, item]),
    );

    const updates: Array<{
      setting: ApiPaymentSettingOut;
      active: boolean;
      recipient?: string;
      card_number?: string;
    }> = [];

    const cash = byMethod.get('CASH');
    if (cash) updates.push({ setting: cash, active: input.cashEnabled });

    const card = byMethod.get('CARD_TRANSFER');
    if (card) {
      updates.push({
        setting: card,
        active: input.cardTransferEnabled,
        recipient: input.recipientName,
        card_number: input.recipientCard,
      });
    }

    const qr = byMethod.get('QR_TRANSFER');
    if (qr) {
      updates.push({
        setting: qr,
        active: input.qrTransferEnabled,
        recipient: input.recipientName,
        card_number: input.recipientCard,
      });
    }

    let latestQr = qr;
    for (const item of updates) {
      const updated = await apiRequest(
        `/api/v1/payment-settings/${encodeURIComponent(item.setting.id)}`,
        {
          method: 'PATCH',
          csrfToken,
          logicalOperation: `${logicalOperation}:${item.setting.method}`,
          body: {
            version: item.setting.version,
            active: item.active,
            recipient: item.recipient ?? item.setting.recipient,
            ...(item.card_number !== undefined ? { card_number: item.card_number } : {}),
          },
          decode: raw => paymentSettingOutSchema.parse(raw),
        },
      );
      if (updated.method === 'QR_TRANSFER') latestQr = updated;
    }

    if (input.qrFile && latestQr) {
      const fd = new FormData();
      fd.append('file', input.qrFile);
      await apiRequest(
        `/api/v1/payment-settings/${encodeURIComponent(latestQr.id)}/qr${qs({ version: latestQr.version })}`,
        {
          method: 'POST',
          csrfToken,
          logicalOperation: `${logicalOperation}:qr-upload`,
          formData: fd,
          decode: raw => paymentSettingOutSchema.parse(raw),
        },
      );
    }

    return liveBusinessGateway.paymentSettings(new AbortController().signal);
  },

  async auditLogs(page, signal) {
    const res = await apiRequest(`/api/v1/audit-logs${qs({ page, page_size: 25 })}`, {
      signal,
      decode: raw => pageSchema(auditOutSchema).parse(raw),
    });
    return {
      items: res.items.map(mapAuditLog),
      page: res.page,
      pages: pagesCount(res.total, res.page_size),
      total: res.total,
    };
  },
};
