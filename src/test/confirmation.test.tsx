import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmationDialog } from '../components/ui';
describe('Payment confirmation component — no backend payment mutations', () => {
  it('requires funds confirmation and a nonblank rejection/refund reason', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined); const user = userEvent.setup();
    render(<ConfirmationDialog open title="Sinov to‘lovi" description="Test-only confirmation" financial requireReason onClose={() => undefined} onConfirm={onConfirm}/>);
    const button = screen.getByRole('button', { name: 'Tasdiqlash' }); expect(button).toBeDisabled();
    await user.click(screen.getByRole('checkbox')); expect(button).toBeDisabled();
    await user.type(screen.getByLabelText('Sabab'), '   '); expect(button).toBeDisabled();
    await user.type(screen.getByLabelText('Sabab'), 'Sinov sababi'); await user.click(button);
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('Sinov sababi');
  });
  it('blocks duplicate confirmation while the first request is pending', async () => {
    let resolve: (() => void) | undefined; const onConfirm = vi.fn(() => new Promise<void>(done => { resolve = done; })); const user = userEvent.setup();
    render(<ConfirmationDialog open title="Sinov" description="Test" financial onClose={() => undefined} onConfirm={onConfirm}/>);
    await user.click(screen.getByRole('checkbox')); await user.dblClick(screen.getByRole('button', { name: 'Tasdiqlash' })); expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Bekor qilish' })).toBeDisabled();
    await act(async () => { resolve?.(); });
  });
  it('resets consent when closed and reopened for a new operation', async () => {
    const props = { title: 'Sinov', description: 'Test', financial: true, onClose: () => undefined, onConfirm: async () => undefined };
    const { rerender } = render(<ConfirmationDialog open {...props}/>);
    await userEvent.setup().click(screen.getByRole('checkbox')); expect(screen.getByRole('button', { name: 'Tasdiqlash' })).toBeEnabled();
    rerender(<ConfirmationDialog open={false} {...props}/>); rerender(<ConfirmationDialog open {...props}/>);
    expect(screen.getByRole('checkbox')).not.toBeChecked(); expect(screen.getByRole('button', { name: 'Tasdiqlash' })).toBeDisabled();
  });
  it('displays server errors without claiming success', async () => {
    render(<ConfirmationDialog open title="Sinov" description="Test" onClose={() => undefined} onConfirm={async () => { throw new Error('Sinov: ziddiyat'); }}/>);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Tasdiqlash' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sinov: ziddiyat');
  });
});
