import { test, expect, type Page } from '@playwright/test';

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

async function assertNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
  );
  expect(overflow).toBe(false);
}

async function login(page: Page, identifier: string, password: string) {
  await page.goto('http://127.0.0.1:5174/kirish');
  await page.getByLabel('Telefon yoki foydalanuvchi nomi').fill(identifier);
  await page.getByLabel('Parol', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Tizimga kirish' }).click();
}

function navLink(page: Page, name: string) {
  return page.locator('aside').getByRole('link', { name, exact: true });
}

test.describe('Production build verification (port 5173)', () => {
  for (const vp of [
    { name: 'desktop', width: 1440, height: 900 },
    { name: 'tablet', width: 820, height: 1180 },
    { name: 'mobile', width: 375, height: 812 },
  ]) {
    test(`renders production login cleanly without secrets or overflow on ${vp.name}`, async ({
      page,
    }) => {
      const pageErrors: string[] = [];
      page.on('pageerror', err => pageErrors.push(err.message));

      // Intercept auth/me with 401 when backend is not actively running on :8000
      await page.route('**/api/v1/auth/me', async route => {
        await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' });
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('http://127.0.0.1:5173/kirish');

      await expect(page.getByRole('heading', { name: 'Xush kelibsiz.' })).toBeVisible();
      await expect(page.getByText('Tizim ulanishi kutilmoqda')).toHaveCount(0);
      await expect(page.getByRole('button', { name: 'Tizimga kirish' })).toBeEnabled();

      const storageCount = await page.evaluate(() => localStorage.length + sessionStorage.length);
      expect(storageCount).toBe(0);
      await assertNoHorizontalOverflow(page);

      await page.goto('http://127.0.0.1:5173/tolovlar');
      await expect(page).toHaveURL(/\/kirish/);
      expect(pageErrors).toEqual([]);
    });
  }
});

test.describe('End-to-end role journeys in isolated browser fixture (port 5174)', () => {
  test('Administrator flow: login, product & branch creation, payment QR & card settings, financial reports, logout', async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', err => errors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, 'admin', 'Admin123!');

    await expect(page.getByRole('heading', { name: 'Bosh sahifa' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // 1. Products CRUD + variants
    await navLink(page, 'Mahsulotlar').click();
    await expect(page.getByRole('heading', { name: 'Mahsulotlar' })).toBeVisible();
    await page.getByRole('button', { name: 'Yangi mahsulot' }).click();
    const productDialog = page.getByRole('dialog');
    await productDialog.getByLabel('Mahsulot nomi').fill('Iced Matcha Latte');
    await productDialog.getByRole('button', { name: 'Saqlash' }).click();
    await expect(page.getByText('Iced Matcha Latte').first()).toBeVisible();

    // 2. Branch creation
    await navLink(page, 'Filiallar').click();
    await expect(page.getByRole('heading', { name: 'Filiallar' })).toBeVisible();
    await page.getByRole('button', { name: 'Yangi filial' }).click();
    const branchDialog = page.getByRole('dialog');
    await branchDialog.getByLabel('Filial nomi').fill('Yunusobod filiali');
    await branchDialog.getByLabel('Manzil').fill('Yunusobod 4-mavze');
    await branchDialog.getByLabel('Kenglik (Latitude)').fill('41.3645');
    await branchDialog.getByLabel('Uzunlik (Longitude)').fill('69.2882');
    await branchDialog.getByRole('button', { name: 'Saqlash' }).click();
    await expect(page.getByText('Yunusobod filiali').first()).toBeVisible();

    // 3. Payment card & QR upload settings with explicit confirmation
    await navLink(page, 'Sozlamalar').click();
    await page.getByRole('tab', { name: "To'lov va QR" }).click();
    await expect(page.getByLabel(/Qabul qiluvchi karta raqami/)).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles({
      name: 'qr.png',
      mimeType: 'image/png',
      buffer: PNG_1X1,
    });
    await page.getByRole('button', { name: 'Rekvizitlarni saqlash' }).click();
    const confirmDialog = page.getByRole('dialog');
    await confirmDialog.getByRole('checkbox').check();
    await confirmDialog.getByRole('button', { name: 'Tasdiqlash va saqlash' }).click();
    await expect(confirmDialog).toBeHidden();

    // 4. Financial reports
    await navLink(page, 'Hisobotlar').click();
    await expect(page.getByRole('heading', { name: 'Hisobotlar' })).toBeVisible();
    await expect(page.getByText('Kunlik tushum')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    // 5. Logout clears session
    await page.getByRole('button', { name: 'Hisobdan chiqish' }).click();
    await expect(page).toHaveURL(/\/kirish/);
    expect(errors).toEqual([]);
  });

  test('Operator flow: incoming order, GPS maps, receipt preview, payment approval, accept, and delivery dispatch', async ({
    page,
  }) => {
    await page.route('**/api/v1/payments/**/receipt', async route => {
      await route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: PNG_1X1,
      });
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await login(page, 'operator', 'Operator123!');
    await expect(page.getByRole('heading', { name: 'Bosh sahifa' })).toBeVisible();

    await navLink(page, 'Yangi buyurtmalar').click();
    await expect(page.getByRole('heading', { name: 'Yangi buyurtmalar' })).toBeVisible();
    await page.getByRole('link', { name: '#1042' }).first().click();

    await expect(page.getByRole('heading', { name: 'Buyurtma #1042' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Google Maps/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Yandex Maps/ })).toBeVisible();

    await page.getByRole('button', { name: "Chekni ko'rish" }).click();
    await expect(page.getByAltText("To'lov cheki")).toBeVisible();
    await page.getByRole('button', { name: 'Yopish' }).click();

    await page.getByRole('button', { name: 'Qabul qilish' }).click();
    await expect(page.getByText('Qabul qilindi').first()).toBeVisible();

    await navLink(page, "To'lovlar va cheklar").click();
    await expect(page.getByRole('heading', { name: "To'lovlar va cheklar" })).toBeVisible();
    await page.getByRole('button', { name: 'Tasdiqlash' }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('checkbox').check();
    await dialog.getByRole('button', { name: "To'lovni tasdiqlash" }).click();
    await expect(dialog).toBeHidden();

    await navLink(page, 'Yetkazib berish').click();
    await expect(page.getByRole('heading', { name: 'Yetkazib berish' })).toBeVisible();
    await page.getByRole('button', { name: 'Yetkazishga chiqarish' }).first().click();
    await expect(page.getByRole('button', { name: 'Yakunlash' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Yakunlash' }).first().click();
  });

  test('Barista tablet flow: kitchen display hides forbidden data and transitions order statuses', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await login(page, 'barista', 'Barista123!');

    await expect(page.getByRole('heading', { name: 'Tayyorlash oynasi' })).toBeVisible();
    await expect(page.getByText('#1041')).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await expect(page.getByText(/\+998/)).toHaveCount(0);
    await expect(page.getByText(/UZS/i)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /To'lovlar/ })).toHaveCount(0);

    await page.getByRole('button', { name: 'Tayyorlashni boshlash' }).click();
    await expect(page.getByRole('button', { name: 'Tayyor' })).toBeVisible();
    await page.getByRole('button', { name: 'Tayyor' }).click();
    await expect(page.getByRole('button', { name: 'Tayyor' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Hisobdan chiqish' }).click();
    await expect(page).toHaveURL(/\/kirish/);
  });

  test('Mobile responsive drawer navigation and zero horizontal overflow', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await login(page, 'admin', 'Admin123!');
    await expect(page.getByRole('heading', { name: 'Bosh sahifa' })).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await page.getByRole('button', { name: 'Menyuni ochish' }).click();
    await navLink(page, 'Buyurtmalar').click();
    await expect(page.getByRole('heading', { name: 'Buyurtmalar' })).toBeVisible();
    await assertNoHorizontalOverflow(page);
  });
});
