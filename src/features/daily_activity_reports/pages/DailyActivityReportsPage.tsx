import { Button } from "../../../design-system/components/Button";
import { TableContainer } from "../../../design-system/components/TableContainer";
import { StatusBadge } from "../../../design-system/components/StatusBadge";
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { normalizeApiError } from '../../../api/client';
import { JalaliDateInput } from '../../../components/JalaliDateInput';
import { Pagination } from '../../../components/Pagination';
import { DailyActivityReportFilters } from '../components/DailyActivityReportFilters';
import { DailyActivityReportDetailsModal } from '../components/DailyActivityReportDetailsModal';
import {
    createDailyActivityReport,
    deleteDailyActivityReport,
    getDailyActivityReport,
    exportDailyActivityReports,
    getDailyActivityReports,
    updateDailyActivityReport,
    type ActivityResult,
    type ContactType,
    type DailyActivityReport,
    type DailyActivityReportInput,
} from '../services/dailyActivityReportsApi';

type FormState = DailyActivityReportInput & { note: string; organization_kind: 'doctor' | 'pharmacy' | 'other' };
const today = () => {
    const d = new Date();
    return [
        d.getFullYear(),
        String(d.getMonth() + 1).padStart(2, '0'),
        String(d.getDate()).padStart(2, '0'),
    ].join('-');
};
const emptyForm = (): FormState => ({
    visit_date: today(),
    visit_time: '',
    organization_name: '',
    organization_kind: 'pharmacy',
    contact_name: '',
    contact_type: 'in_person',
    purpose: 'پیگیری و مذاکره فروش',
    discussion: '',
    note: '',
    employee_question: '',
    audience_feedback: '',
    outcome: '',
    result: 'neutral',
});
const resultLabels: Record<ActivityResult, string> = {
    positive: 'مثبت',
    neutral: 'خنثی',
    negative: 'منفی',
    follow_up: 'نیازمند پیگیری',
};
const resultVariants: Record<ActivityResult, "success" | "neutral" | "danger" | "warning"> = {
    positive: "success",
    neutral: "neutral",
    negative: "danger",
    follow_up: "warning",
};
const dateLabel = (value: string) =>
    new Date(`${value}T12:00:00`).toLocaleDateString('fa-IR-u-ca-persian');

export function DailyActivityReportsPage() {
    const [rows, setRows] = useState<DailyActivityReport[]>([]);
    const [form, setForm] = useState<FormState>(emptyForm);
    const [editing, setEditing] = useState<DailyActivityReport | null>(null);
    const [viewing, setViewing] = useState<DailyActivityReport | null>(null);
    const [viewLoading, setViewLoading] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<DailyActivityReport | null>(null);
    const [deleting, setDeleting] = useState(false);
    const [formOpen, setFormOpen] = useState(false);
    const [search, setSearch] = useState('');
    const debouncedSearch = useDebouncedValue(search, 350);
    const [from, setFrom] = useState('');
    const [to, setTo] = useState('');
    const [contactType, setContactType] = useState<ContactType | ''>('');
    const [result, setResult] = useState<ActivityResult | ''>('');
    const [page, setPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    const refresh = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const response = await getDailyActivityReports({
                page,
                per_page: 20,
                search: search.trim() || undefined,
                from: from || undefined,
                to: to || undefined,
                contact_type: contactType,
                result,
            });
            setRows(response.data);
            setLastPage(response.meta?.last_page ?? 1);
            setTotal(response.meta?.total ?? response.data.length);
        } catch (e) {
            setError(normalizeApiError(e).message);
        } finally {
            setLoading(false);
        }
    }, [page, search, from, to, contactType, result]);

    useEffect(() => {
        let active = true;
        const load = async () => {
            setLoading(true);
            try {
                const response = await getDailyActivityReports({
                    page,
                    per_page: 20,
                    search: debouncedSearch.trim() || undefined,
                    from: from || undefined,
                    to: to || undefined,
                    contact_type: contactType,
                    result,
                });
                if (!active) return;
                setRows(response.data);
                setLastPage(response.meta?.last_page ?? 1);
                setTotal(response.meta?.total ?? response.data.length);
            } catch (e) {
                if (active) setError(normalizeApiError(e).message);
            } finally {
                if (active) setLoading(false);
            }
        };
        void load();
        return () => {
            active = false;
        };
    }, [page, debouncedSearch, from, to, contactType, result]);

    const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) =>
        setForm((current) => ({ ...current, [key]: value }));

    const openCreate = () => {
        setEditing(null);
        setForm(emptyForm());
        setFormOpen(true);
        setError(null);
    };

    const openEdit = (row: DailyActivityReport) => {
        setEditing(row);
        setForm({
            visit_date: row.visit_date,
            visit_time: row.visit_time?.slice(0, 5) ?? '',
            organization_name: row.organization_name.replace(/^(پزشک|داروخانه|سایر)\s*:\s*/, ''),
            organization_kind: row.organization_name.startsWith('پزشک:') ? 'doctor' : row.organization_name.startsWith('سایر:') ? 'other' : 'pharmacy',
            note: row.discussion && row.discussion !== 'ثبت نشده' ? row.discussion : (row.outcome === 'ثبت نشده' ? '' : row.outcome),
            contact_name: row.contact_name ?? '',
            contact_type: row.contact_type,
            purpose: row.purpose,
            discussion: row.discussion,
            employee_question: row.employee_question ?? '',
            audience_feedback: row.audience_feedback ?? '',
            outcome: row.outcome,
            result: row.result,
        });
        setFormOpen(true);
        setError(null);
    };

    const openView = async (row: DailyActivityReport) => {
        setViewLoading(true);
        setViewing(row);
        try {
            const detail = await getDailyActivityReport(row.id);
            setViewing(detail);
        } catch (e) {
            setError(normalizeApiError(e).message);
            setViewing(null);
        } finally {
            setViewLoading(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        setError(null);
        setSuccess(null);
        try {
            await deleteDailyActivityReport(deleteTarget.id);
            setSuccess('گزارش فعالیت با موفقیت حذف شد.');
            setDeleteTarget(null);
            await refresh();
        } catch (e) {
            setError(normalizeApiError(e).message);
        } finally {
            setDeleting(false);
        }
    };

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        setSaving(true);
        setError(null);
        setSuccess(null);
        try {
            const payload = {
                ...form,
                organization_name: `${form.organization_kind === 'doctor' ? 'پزشک' : form.organization_kind === 'pharmacy' ? 'داروخانه' : 'سایر'}: ${form.organization_name.trim()}`,
                purpose: form.purpose.trim() || 'پیگیری و مذاکره فروش',
                discussion: form.note.trim() || 'ثبت نشده',
                outcome: 'ثبت نشده',
                visit_time: form.visit_time || null,
                contact_name: (form.contact_name ?? '').trim() || null,
                employee_question: (form.employee_question ?? '').trim() || null,
                audience_feedback: (form.audience_feedback ?? '').trim() || null,
            };
            if (editing) {
                await updateDailyActivityReport(editing.id, payload);
                setSuccess('گزارش با موفقیت به‌روزرسانی شد.');
            } else {
                await createDailyActivityReport(payload);
                setSuccess('گزارش فعالیت با موفقیت ثبت شد.');
            }
            setFormOpen(false);
            setEditing(null);
            await refresh();
        } catch (e) {
            setError(normalizeApiError(e).message);
        } finally {
            setSaving(false);
        }
    };

    const exportRows = async () => {
        try {
            await exportDailyActivityReports({
                search,
                from: from || undefined,
                to: to || undefined,
                contact_type: contactType,
                result,
            });
        } catch (e) {
            setError(normalizeApiError(e).message);
        }
    };

    return (
        <section className="space-y-5 p-4 md:p-6" dir="rtl">
            <header className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-slate-900">گزارش فعالیت روزانه</h1>
                </div>
                <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" onClick={() => void exportRows()}>
                        خروجی Excel
                    </Button>
                    <Button type="button" variant="primary" onClick={openCreate}>
                        ثبت گزارش جدید
                    </Button>
                </div>
            </header>

            {error && (
                <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                >
                    {error}
                </div>
            )}
            {success && (
                <div
                    role="status"
                    className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700"
                >
                    {success}
                </div>
            )}

            {formOpen && (
                <form
                    onSubmit={submit}
                    dir="rtl"
                    className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-6"
                >
                    <div className="border-b border-slate-100 pb-3">
                        <h2 className="text-base font-bold text-slate-900">
                            {editing ? 'ویرایش گزارش فعالیت' : 'ثبت گزارش فعالیت'}
                        </h2>
                        <p className="mt-1 text-xs text-slate-500">
                            اطلاعات مراجعه را وارد کنید؛ نوشتن توضیح تکمیلی اختیاری است.
                        </p>
                    </div>

                    <div className="grid grid-cols-1 gap-x-4 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
                        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                            <span className="font-semibold text-slate-700">تاریخ فعالیت</span>
                            <JalaliDateInput value={form.visit_date} onChange={(v) => updateField('visit_date', v)} required className="w-full" />
                        </label>
                        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                            <span className="font-semibold text-slate-700">نوع ارتباط</span>
                            <select value={form.contact_type} onChange={(e) => updateField('contact_type', e.target.value as ContactType)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100">
                                <option value="in_person">حضوری</option>
                                <option value="phone">تلفنی</option>
                            </select>
                        </label>
                        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                            <span className="font-semibold text-slate-700">نوع مخاطب</span>
                            <select value={form.organization_kind} onChange={(e) => updateField('organization_kind', e.target.value as FormState['organization_kind'])} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100">
                                <option value="pharmacy">داروخانه</option>
                                <option value="doctor">پزشک</option>
                                <option value="other">سایر</option>
                            </select>
                        </label>
                        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                            <span className="font-semibold text-slate-700">نام پزشک / داروخانه</span>
                            <input required maxLength={180} value={form.organization_name} onChange={(e) => updateField('organization_name', e.target.value)} placeholder="نام مخاطب یا مرکز را وارد کنید" className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
                        </label>
                        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                            <span className="font-semibold text-slate-700">نام شخصی که صحبت کردید <span className="font-normal text-slate-400">(اختیاری)</span></span>
                            <input maxLength={160} value={form.contact_name ?? ''} onChange={(e) => updateField('contact_name', e.target.value)} placeholder="مثلاً مسئول فنی یا مدیر داروخانه" className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
                        </label>
                        <label className="flex min-w-0 flex-col gap-1.5 text-sm">
                            <span className="font-semibold text-slate-700">موضوع فعالیت</span>
                            <select value={form.purpose} onChange={(e) => updateField('purpose', e.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100">
                                {!['معرفی محصولات', 'مذاکره فروش', 'پیگیری سفارش', 'پیگیری پرداخت', 'رفع مشکل یا پاسخ به اعتراض', 'پیگیری و مذاکره فروش'].includes(form.purpose) && <option value={form.purpose}>{form.purpose}</option>}
                                <option value="معرفی محصولات">معرفی محصولات</option>
                                <option value="مذاکره فروش">مذاکره فروش</option>
                                <option value="پیگیری سفارش">پیگیری سفارش</option>
                                <option value="پیگیری پرداخت">پیگیری پرداخت</option>
                                <option value="رفع مشکل یا پاسخ به اعتراض">رفع مشکل یا پاسخ به اعتراض</option>
                                <option value="پیگیری و مذاکره فروش">سایر / پیگیری و مذاکره</option>
                            </select>
                        </label>
                        <label className="flex min-w-0 flex-col gap-1.5 text-sm lg:col-span-1">
                            <span className="font-semibold text-slate-700">نتیجه فعالیت</span>
                            <select value={form.result} onChange={(e) => updateField('result', e.target.value as ActivityResult)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-2 focus:ring-blue-100">
                                <option value="positive">مثبت</option>
                                <option value="follow_up">نیازمند پیگیری</option>
                                <option value="neutral">بدون نتیجه مشخص</option>
                                <option value="negative">ناموفق</option>
                            </select>
                        </label>
                    </div>

                    <section className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 md:p-4">
                        <label className="flex w-full flex-col gap-2 text-sm">
                            <span className="font-semibold text-slate-700">
                                توضیح کوتاه <span className="font-normal text-slate-400">(اختیاری)</span>
                            </span>
                            <textarea
                                rows={3}
                                maxLength={10000}
                                value={form.note}
                                onChange={(e) => updateField('note', e.target.value)}
                                placeholder="مثلاً: درباره شرایط خرید مذاکره شد؛ پیگیری سفارش برای هفته آینده."
                                className="block min-h-24 w-full max-w-none resize-y rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm leading-7 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
                            />
                            <span className="text-xs text-slate-500">
                                فقط نکته مهم مکالمه یا اقدام بعدی را در یک یا دو جمله بنویسید.
                            </span>
                        </label>
                    </section>

                    <div className="flex flex-wrap justify-start gap-2 border-t border-slate-100 pt-4">
                        <Button variant="secondary" size="md"
                            type="button"
                            onClick={() => setFormOpen(false)}
                            className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm"
                        >
                            انصراف
                        </Button>
                        <Button variant="primary" type="submit"
                            disabled={saving}
                            className="rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
                        >
                            {saving ? 'در حال ذخیره...' : editing ? 'ذخیره تغییرات' : 'ثبت گزارش'}
                        </Button>
                    </div>
                </form>
            )}

            <DailyActivityReportFilters
                search={search}
                from={from}
                to={to}
                contactType={contactType}
                result={result}
                onSearchChange={(value) => {
                    setPage(1);
                    setSearch(value);
                }}
                onFromChange={(value) => {
                    setPage(1);
                    setFrom(value);
                }}
                onToChange={(value) => {
                    setPage(1);
                    setTo(value);
                }}
                onContactTypeChange={(value) => {
                    setPage(1);
                    setContactType(value);
                }}
                onResultChange={(value) => {
                    setPage(1);
                    setResult(value);
                }}
                onClear={() => {
                    setSearch('');
                    setFrom('');
                    setTo('');
                    setContactType('');
                    setResult('');
                    setPage(1);
                }}
            />

            <DailyActivityReportDetailsModal
                report={viewing}
                loading={viewLoading}
                dateLabel={dateLabel}
                resultLabel={(result) => resultLabels[result]}
                resultVariant={(result) => resultVariants[result]}
                onClose={() => setViewing(null)}
            />
            {deleteTarget && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
                    <section
                        role="alertdialog"
                        aria-modal="true"
                        className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl"
                    >
                        <h2 className="font-bold text-slate-900">حذف گزارش فعالیت</h2>
                        <p className="mt-2 text-sm leading-7 text-slate-600">
                            آیا از حذف گزارش «{deleteTarget.organization_name}» در تاریخ{' '}
                            {dateLabel(deleteTarget.visit_date)} مطمئن هستید؟ این عملیات قابل بازگشت
                            نیست.
                        </p>
                        <div className="mt-5 flex justify-end gap-2">
                            <Button variant="secondary" size="md"
                                type="button"
                                disabled={deleting}
                                onClick={() => setDeleteTarget(null)}
                                className="rounded-lg border border-slate-200 px-4 py-2 text-sm"
                            >
                                انصراف
                            </Button>
                            <Button variant="secondary" size="md"
                                type="button"
                                disabled={deleting}
                                onClick={() => void confirmDelete()}
                                className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                            >
                                {deleting ? 'در حال حذف...' : 'حذف گزارش'}
                            </Button>
                        </div>
                    </section>
                </div>
            )}
            <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 text-sm">
                    <strong className="text-slate-800">فهرست گزارش‌های فعالیت</strong>
                    <span className="text-slate-500">
                        {new Intl.NumberFormat('fa-IR').format(total)} مورد
                    </span>
                </div>
                {loading ? (
                    <p className="p-8 text-center text-sm text-slate-500">
                        در حال دریافت گزارش‌ها...
                    </p>
                ) : rows.length === 0 ? (
                    <p className="p-8 text-center text-sm text-slate-500">
                        گزارشی برای نمایش وجود ندارد.
                    </p>
                ) : (
                    <TableContainer className="ui-table-container--embedded">
                        <table className="min-w-full text-right text-sm">
                            <thead className="border-b border-gray-200 bg-gray-50">
                                <tr>
                                    <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">تاریخ</th>
                                    <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">مجموعه / مخاطب</th>
                                    <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">کارمند</th>
                                    <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">ارتباط</th>
                                    <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">نتیجه</th>
                                    <th className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">عملیات</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {rows.map((row) => (
                                    <tr key={row.id} className="hover:bg-gray-50">
                                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                                            {dateLabel(row.visit_date)}
                                            {row.visit_time ? (
                                                <span className="block text-xs text-slate-400">
                                                    {row.visit_time}
                                                </span>
                                            ) : null}
                                        </td>
                                        <td className="max-w-56 px-4 py-3">
                                            <strong className="block text-slate-800">
                                                {row.organization_name}
                                            </strong>
                                            {row.contact_name ? (
                                                <span className="mt-1 block text-xs text-slate-500">
                                                    {row.contact_name}
                                                </span>
                                            ) : null}
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                                            {row.employee.name}
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                                            {row.contact_type === 'phone' ? 'تلفنی' : 'حضوری'}
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3">
                                            <StatusBadge variant={resultVariants[row.result]}>{resultLabels[row.result]}</StatusBadge>
                                        </td>
                                        <td className="whitespace-nowrap px-4 py-3">
                                            <div className="flex items-center gap-1.5">
                                                <Button size="sm" variant="view" type="button" onClick={() => void openView(row)}>مشاهده</Button>
                                                <Button size="sm" variant="edit" type="button" onClick={() => openEdit(row)}>ویرایش</Button>
                                                <Button size="sm" variant="danger" type="button" onClick={() => setDeleteTarget(row)}>حذف</Button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </TableContainer>
                )}
                
            </div>
            <Pagination page={page} lastPage={lastPage} isLoading={loading} total={total} perPage={20} onPageChange={setPage} />
        </section>
    );
}
