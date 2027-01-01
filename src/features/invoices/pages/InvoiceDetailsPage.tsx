import { useCallback, useEffect, useState } from 'react';
import { TableContainer } from '../../../design-system/components/TableContainer';
import { Button } from '../../../design-system/components/Button';
import { StatusBadge } from '../../../design-system/components/StatusBadge';
import { useNavigate, useParams } from 'react-router-dom';
import { ApiError } from '../../../api/client';
import { useAuth } from '../../auth';
import { BackButton } from '../../../components/BackButton';
import { cancelInvoice, getInvoice, issueInvoice, updateInvoice } from '../services/invoicesApi';
import type { Invoice } from '../types/invoice';
import { invoiceStatusLabel } from '../types/invoice';
const nf = new Intl.NumberFormat('fa-IR');
const money = (v: number | string) => nf.format(Number(v || 0));
function invoiceStatusVariant(status: Invoice['status']): 'neutral' | 'success' | 'danger' {
    if (status === 'issued') return 'success';
    if (status === 'cancelled') return 'danger';
    return 'neutral';
}
export function InvoiceDetailsPage() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [invoice, setInvoice] = useState<Invoice | null>(null);
    const canCreateReturn =
        user?.roles.some((role) =>
            ['admin', 'accountant', 'sales visitor', 'delivery operator'].includes(role)
        ) ?? false;
    const isAdmin = user?.roles.includes('admin') ?? false;
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const load = useCallback(async () => {
        if (!id) {
            setError('شناسه فاکتور نامعتبر است.');
            setLoading(false);
            return;
        }
        setLoading(true);
        setError(null);
        try {
            setInvoice(await getInvoice(id));
        } catch (e: unknown) {
            setError(e instanceof ApiError && e.message ? e.message : 'خطا در دریافت فاکتور.');
        } finally {
            setLoading(false);
        }
    }, [id]);
    useEffect(() => {
        const timer = window.setTimeout(() => void load(), 0);
        return () => window.clearTimeout(timer);
    }, [load]);
    async function action(kind: 'issue' | 'cancel') {
        if (!invoice || busy) return;
        if (
            kind === 'cancel' &&
            !window.confirm(`آیا از لغو فاکتور «${invoice.code}» مطمئن هستید؟`)
        )
            return;
        setBusy(true);
        setError(null);
        try {
            setInvoice(
                kind === 'issue' ? await issueInvoice(invoice.id) : await cancelInvoice(invoice.id)
            );
        } catch (e: unknown) {
            setError(e instanceof ApiError && e.message ? e.message : 'عملیات فاکتور انجام نشد.');
        } finally {
            setBusy(false);
        }
    }
    async function editDraft() {
        if (!invoice || invoice.status !== 'draft' || busy) return;
        const discount = window.prompt('تخفیف', String(invoice.discount_amount));
        if (discount === null) return;
        const tax = window.prompt('مالیات', String(invoice.tax_amount));
        if (tax === null) return;
        setBusy(true);
        setError(null);
        try {
            setInvoice(
                await updateInvoice(invoice.id, {
                    discount_amount: Number(discount),
                    tax_amount: Number(tax),
                })
            );
        } catch (e: unknown) {
            setError(e instanceof ApiError && e.message ? e.message : 'ویرایش فاکتور انجام نشد.');
        } finally {
            setBusy(false);
        }
    }
    if (loading)
        return (
            <section className="p-4 md:p-6">
                <div className="rounded-xl border bg-white p-8 text-center text-sm text-gray-500">
                    در حال دریافت فاکتور...
                </div>
            </section>
        );
    if (!invoice)
        return (
            <section className="space-y-4 p-4 md:p-6">
                <BackButton fallbackTo="/invoices" label="بازگشت به فاکتورها" />
                <div role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
                    {error ?? 'فاکتور پیدا نشد.'}
                </div>
            </section>
        );
    const confirmed = invoice.payments
        .filter((p) => p.status === 'confirmed')
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const pending = invoice.payments
        .filter((p) => p.status === 'pending')
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const remaining = Math.max(0, Number(invoice.total_amount) - confirmed - pending);
    return (
        <section className="space-y-6 p-4 md:p-6">
            <div className="flex flex-col gap-3 md:flex-row md:items-center justify-between">
                <div className="w-full">
                    <BackButton fallbackTo="/invoices" label="بازگشت به فاکتورها" />
                    <div className="w-full flex min-w-0 mt-3">
                        <h1 className="break-words text-xl font-bold leading-8 text-gray-900 md:text-2xl">
                            فاکتور {invoice.code}
                        </h1>
                        <StatusBadge variant={invoiceStatusVariant(invoice.status)} className="mx-2">
                            {invoiceStatusLabel(invoice.status)}
                        </StatusBadge>
                    </div>
                </div>
                <div className="w-full flex justify-end">
                    {canCreateReturn &&
                    invoice.status === 'issued' &&
                    invoice.order?.status === 'completed' &&
                    invoice.order?.id ? (
                        <Button
                            variant="warning"
                            size="md"
                            type="button"
                            onClick={() =>
                                navigate(
                                    `/order-returns/new?order_id=${encodeURIComponent(invoice.order!.id)}`
                                )
                            }
                            className="ui-btn-warning rounded-lg border px-4 py-2 text-sm"
                        >
                            ثبت مرجوعی
                        </Button>
                    ) : null}
                    {invoice.status === 'draft' ? (
                        <>
                            <Button
                                variant="edit"
                                size="md"
                                type="button"
                                disabled={busy}
                                onClick={() => void editDraft()}
                                className="ui-btn-edit rounded-lg border px-4 py-2 text-sm disabled:opacity-50"
                            >
                                ویرایش مبلغ
                            </Button>
                            {isAdmin ? (
                                <Button
                                    variant="primary"
                                    size="md"
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void action('issue')}
                                    className="ui-btn-primary rounded-lg border px-4 py-2 mx-1 text-sm disabled:opacity-50"
                                >
                                    صدور فاکتور
                                </Button>
                            ) : (
                                <span className="rounded-lg bg-yellow-50 px-4 py-2 text-sm text-yellow-700">
                                    در انتظار تأیید مدیر
                                </span>
                            )}
                            <Button
                                variant="danger"
                                size="md"
                                type="button"
                                disabled={busy}
                                onClick={() => void action('cancel')}
                                className="ui-btn-delete rounded-lg border px-4 py-2 text-sm disabled:opacity-50"
                            >
                                لغو
                            </Button>
                        </>
                    ) : null}
                </div>
            </div>
            {error ? (
                <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            ) : null}
            <div className="grid gap-4 md:grid-cols-3">
                <div className="rounded-xl border bg-white p-5">
                    <div className="text-sm text-gray-500">مشتری</div>
                    <div className="mt-2 font-semibold">{invoice.customer?.name ?? '—'}</div>
                    <div className="mt-1 text-xs text-gray-500">{invoice.customer?.code ?? ''}</div>
                </div>
                <div className="rounded-xl border bg-white p-5">
                    <div className="text-sm text-gray-500">سفارش</div>
                    <div className="mt-2 font-semibold">{invoice.order?.code ?? '—'}</div>
                    {invoice.order?.status && invoice.order.status !== 'completed' ? (
                        <div className="mt-1 text-xs text-amber-600">
                            ثبت مرجوعی پس از تکمیل سفارش فعال می‌شود.
                        </div>
                    ) : null}
                </div>
                <div className="rounded-xl border bg-white p-5">
                    <div className="text-sm text-gray-500">مانده</div>
                    <div dir="ltr" className="mt-2 font-bold">
                        {money(remaining)}
                    </div>
                </div>
            </div>
            <TableContainer aria-label="اقلام فاکتور">
                <table className="min-w-[750px] w-full text-sm">
                    <thead className="bg-gray-50 text-right text-gray-600">
                        <tr>
                            <th className="px-5 py-3">محصول</th>
                            <th className="px-5 py-3">تعداد خرید</th>
                            <th className="px-5 py-3">رایگان</th>
                            <th className="px-5 py-3">آفر</th>
                            <th className="px-5 py-3">قیمت واحد</th>
                            <th className="px-5 py-3">مبلغ</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                        {invoice.items.map((item) => (
                            <tr key={item.id}>
                                <td className="px-5 py-4">{item.product?.title ?? '—'}</td>
                                <td className="px-5 py-4">{nf.format(item.quantity)}</td>
                                <td className="px-5 py-4">
                                    <span className="font-semibold text-emerald-700">
                                        {nf.format(Number(item.free_quantity || 0))}
                                    </span>
                                </td>
                                <td className="px-5 py-4">
                                    {item.offer_type === 'buy_x_get_y' ? (
                                        <div>
                                            <div className="font-semibold text-emerald-700">
                                                {nf.format(Number(item.offer_buy_quantity || 0))} +{' '}
                                                {nf.format(
                                                    Number(item.offer_free_quantity_per_cycle || 0)
                                                )}
                                            </div>
                                            {item.offer_title ? (
                                                <div className="mt-1 text-xs text-gray-500">
                                                    {item.offer_title}
                                                </div>
                                            ) : null}
                                        </div>
                                    ) : (
                                        '—'
                                    )}
                                </td>
                                <td dir="ltr" className="px-5 py-4">
                                    {money(item.unit_price)}
                                </td>
                                <td dir="ltr" className="px-5 py-4 font-medium">
                                    {money(item.total_price)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        <tr className="border-t">
                            <td colSpan={4} className="px-5 py-4 text-left">
                                جمع
                            </td>
                            <td dir="ltr" className="px-5 py-4 font-bold">
                                {money(invoice.total_amount)}
                            </td>
                        </tr>
                    </tfoot>
                </table>
            </TableContainer>
            <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl border bg-white p-5">
                    <h2 className="font-semibold">خلاصه مبلغ</h2>
                    <div className="mt-4 space-y-2 text-sm">
                        <div className="flex justify-between">
                            <span>جمع اقلام</span>
                            <b>{money(invoice.subtotal)}</b>
                        </div>
                        <div className="flex justify-between">
                            <span>تخفیف</span>
                            <b>{money(invoice.discount_amount)}</b>
                        </div>
                        <div className="flex justify-between">
                            <span>مالیات</span>
                            <b>{money(invoice.tax_amount)}</b>
                        </div>
                        <div className="flex justify-between border-t pt-3">
                            <span>مبلغ نهایی</span>
                            <b>{money(invoice.total_amount)}</b>
                        </div>
                    </div>
                </div>
                <div className="rounded-xl border bg-white p-5">
                    <h2 className="font-semibold">پرداخت‌ها</h2>
                    <div className="mt-4 space-y-2 text-sm">
                        <div>
                            تأییدشده: <b>{money(confirmed)}</b>
                        </div>
                        <div>
                            در انتظار: <b>{money(pending)}</b>
                        </div>
                        <div>
                            مانده: <b>{money(remaining)}</b>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
