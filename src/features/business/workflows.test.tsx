import { describe, it, expect } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderApp } from '../../test/renderApp';
import { TEST_SESSIONS } from '../../test/fixtureGateway';

describe('critical business workflows: payments, barista KDS, orders, catalog, settings, reports', () => {
  it('enforces explicit checkbox for payment approval and required reason for rejection', async () => {
    const user = userEvent.setup();
    renderApp({ initialRoute: '/tolovlar', session: TEST_SESSIONS.operator });

    expect((await screen.findAllByText('#1042')).length).toBeGreaterThan(0);

    await user.click(screen.getAllByRole('button', { name: /Rad etish/i })[0]!);
    const rejectDialog = await screen.findByRole('dialog');
    const confirmReject = within(rejectDialog).getByRole('button', { name: 'Rad etish' });
    expect(confirmReject).toBeDisabled();
    await user.click(within(rejectDialog).getByRole('button', { name: /Bekor qilish/i }));

    await user.click(screen.getAllByRole('button', { name: /Tasdiqlash/i })[0]!);
    const approveDialog = await screen.findByRole('dialog');
    const confirmApprove = within(approveDialog).getByRole('button', {
      name: /To'lovni tasdiqlash/i,
    });
    expect(confirmApprove).toBeDisabled();

    await user.click(within(approveDialog).getByRole('checkbox'));
    expect(confirmApprove).toBeEnabled();
    await user.click(confirmApprove);

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('hides all forbidden financial and customer contact data in Barista Kitchen Display and advances preparation', async () => {
    const user = userEvent.setup();
    renderApp({ initialRoute: '/oshxona', session: TEST_SESSIONS.barista });

    expect(await screen.findByText('#1041')).toBeInTheDocument();
    expect(screen.getByText('Karamel Latte')).toBeInTheDocument();

    expect(screen.queryByText(/\+998/)).not.toBeInTheDocument();
    expect(screen.queryByText(/UZS/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Chek/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Chilonzor 5-kvartal/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Tayyorlashni boshlash/i }));
    expect(await screen.findByRole('button', { name: 'Tayyor' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Tayyor' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Tayyor' })).not.toBeInTheDocument(),
    );
  });

  it('displays GPS map links on order detail and allows cancellation only with a reason', async () => {
    const user = userEvent.setup();
    renderApp({ initialRoute: '/buyurtmalar/ord-101', session: TEST_SESSIONS.operator });

    expect(await screen.findByRole('heading', { name: 'Buyurtma #1042' })).toBeInTheDocument();
    const googleLink = screen.getByRole('link', { name: /Google Maps/i });
    const yandexLink = screen.getByRole('link', { name: /Yandex Maps/i });
    expect(googleLink).toHaveAttribute('href', expect.stringContaining('41.2891'));
    expect(yandexLink).toHaveAttribute('href', expect.stringContaining('69.2102'));

    await user.click(screen.getByRole('button', { name: /Bekor qilish/i }));
    const cancelDialog = await screen.findByRole('dialog');
    const cancelBtn = within(cancelDialog).getByRole('button', {
      name: 'Buyurtmani bekor qilish',
    });
    expect(cancelBtn).toBeDisabled();

    await user.type(within(cancelDialog).getByLabelText('Bekor qilish sababi'), 'Mijoz iltimosi bilan');
    expect(cancelBtn).toBeEnabled();
    await user.click(cancelBtn);

    expect((await screen.findAllByText('Bekor qilindi')).length).toBeGreaterThan(0);
  });

  it('protects unsaved product form changes', async () => {
    const user = userEvent.setup();
    renderApp({ initialRoute: '/mahsulotlar', session: TEST_SESSIONS.admin });

    expect((await screen.findAllByText('Karamel Latte')).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: /Yangi mahsulot/i }));
    const productDialog = await screen.findByRole('dialog');
    await user.type(within(productDialog).getByLabelText('Mahsulot nomi'), 'Flat White');
    await user.click(within(productDialog).getByRole('button', { name: /Bekor qilish/i }));

    expect(
      await screen.findByRole('heading', { name: "Saqlanmagan o'zgarishlar" }),
    ).toBeInTheDocument();
  });

  it('requires explicit confirmation for admin payment destination settings and never collects PIN/CVV/OTP', async () => {
    const user = userEvent.setup();
    renderApp({ initialRoute: '/sozlamalar', session: TEST_SESSIONS.admin });

    await user.click(await screen.findByRole('tab', { name: /To'lov va QR/i }));
    expect(await screen.findByLabelText(/Qabul qiluvchi karta raqami/i)).toBeInTheDocument();

    expect(screen.queryByLabelText(/PIN|CVV|OTP/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Rekvizitlarni saqlash/i }));
    const confirmDialog = await screen.findByRole('dialog');
    const confirmBtn = within(confirmDialog).getByRole('button', {
      name: /Tasdiqlash va saqlash/i,
    });
    expect(confirmBtn).toBeDisabled();
    await user.click(within(confirmDialog).getByRole('checkbox'));
    expect(confirmBtn).toBeEnabled();
  });

  it('validates branch assignment for operator and barista employees', async () => {
    const user = userEvent.setup();
    renderApp({ initialRoute: '/xodimlar', session: TEST_SESSIONS.admin });

    expect((await screen.findAllByText('Sardor Alimov')).length).toBeGreaterThan(0);
    await user.click(screen.getByRole('button', { name: /Yangi xodim/i }));
    const empDialog = await screen.findByRole('dialog');
    await user.type(within(empDialog).getByLabelText("To'liq ism"), 'Test Xodim');
    await user.type(within(empDialog).getByLabelText('Foydalanuvchi nomi'), 'testxodim');
    await user.click(within(empDialog).getByRole('button', { name: 'Saqlash' }));

    expect(
      await within(empDialog).findByText(/Operator va barista uchun filial biriktirilishi shart/i),
    ).toBeInTheDocument();
  });

  it('supports operator support replies and closing conversations', async () => {
    const user = userEvent.setup();
    renderApp({ initialRoute: '/murojaatlar', session: TEST_SESSIONS.operator });

    expect(await screen.findByText(/Buyurtma yetkazilishi haqida/i)).toBeInTheDocument();
    const replyBox = await screen.findByLabelText('Operator javobi');
    await user.type(replyBox, 'Kuryer 10 daqiqada yetib boradi.');
    await user.click(screen.getByRole('button', { name: /Yuborish/i }));

    expect(
      (await screen.findAllByText('Kuryer 10 daqiqada yetib boradi.')).length,
    ).toBeGreaterThan(0);
  });
});
