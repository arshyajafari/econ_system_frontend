import { Button } from "../../../design-system/components/Button";
import { TableContainer } from "../../../design-system/components/TableContainer";
import { ScientificInventoryModals } from "../components/ScientificInventoryModals";
import { JalaliDateInput } from '../../../components/JalaliDateInput';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { ApiError } from '../../../api/client';
import { Pagination } from '../../../components/Pagination';
import { SearchableOptionSelect } from '../../../components/SearchableOptionSelect';
import { useAuth } from '../../auth';
import { getEmployees } from '../../employees/services/employeesApi';
import type { Employee } from '../../employees/types/employee';
import { getInventory } from '../../inventory/services/inventoryApi';
import type { InventoryBatch } from '../../inventory/types/inventory';
import {
    assignScientificInventory,
    deleteScientificInventory,
    deleteScientificInventoryTransfer,
    getScientificInventory,
    getScientificInventoryTransfers,
    updateScientificInventory,
    updateScientificInventoryTransfer,
} from '../services/scientificInventoryApi';
import type { ScientificInventoryItem } from '../types/scientificInventory';

const numberFormat = new Intl.NumberFormat('fa-IR');

async function fetchAllPages<T>(
    fetchPage: (page: number) => Promise<{ data: T[]; meta?: { last_page: number } }>
): Promise<T[]> {
    const firstPage = await fetchPage(1);
    const results = [...firstPage.data];
    const lastPage = Math.min(firstPage.meta?.last_page ?? 1, 1000);
    for (let page = 2; page <= lastPage; page += 1) {
        const response = await fetchPage(page);
        results.push(...response.data);
    }
    return results;
}


export function ScientificVisitorInventoryPage() {
    const { user } = useAuth();
    const roles = user?.roles ?? [];
    const isAdmin = roles.includes('admin');
    const isManager = isAdmin || roles.includes('accountant');
    const isScientificVisitor = roles.includes('scientific visitor');

    const [items, setItems] = useState<ScientificInventoryItem[]>([]);
    const [page, setPage] = useState(1);
    const [lastPage, setLastPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [batches, setBatches] = useState<InventoryBatch[]>([]);
    const [employeeId, setEmployeeId] = useState('');
    const [batchId, setBatchId] = useState('');
    const [quantity, setQuantity] = useState(1);
    const [receivedDate, setReceivedDate] = useState(() => {
        const now = new Date();
        return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    });
    const [description, setDescription] = useState('');
    const [editingItem, setEditingItem] = useState<ScientificInventoryItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<ScientificInventoryItem | null>(null);
    const [editDescription, setEditDescription] = useState('');
    const [editQuantity, setEditQuantity] = useState(0);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [filterEmployeeId, setFilterEmployeeId] = useState('');
    const [filterProductId, setFilterProductId] = useState('');
    const [filterProducts, setFilterProducts] = useState<Array<{ id: string; code: string; title: string }>>([]);

    useEffect(() => {
        let cancelled = false;
        const run = async () => {
            setLoading(true);
            setError(null);
            try {
                const response = await getScientificInventoryTransfers({
                    page,
                    per_page: 20,
                    sort: '-last_received_at',
                    ...(isManager && filterEmployeeId ? { employee_id: filterEmployeeId } : {}),
                    ...(filterProductId ? { product_id: filterProductId } : {}),
                });
                if (!cancelled) {
                    setItems(response.data);
                    setLastPage(response.meta.last_page);
                    setTotal(response.meta.total);
                }
            } catch (err: unknown) {
                if (!cancelled) {
                    setError(
                        err instanceof ApiError
                            ? err.message
                            : 'خطا در دریافت موجودی نمونه ویزیتور علمی.'
                    );
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        void run();
        return () => {
            cancelled = true;
        };
    }, [page, refreshKey, isScientificVisitor, isManager, filterEmployeeId, filterProductId]);

    useEffect(() => {
        let cancelled = false;
        if (!isManager) {
            // Employees must not query the main warehouse inventory: they only
            // have access to their own scientific-visitor inventory.
            fetchAllPages((page) => getScientificInventory({
                sort: '-last_received_at',
                per_page: 100,
                page,
            }))
                .then((response) => {
                    if (cancelled) return;
                    const products = new Map<string, { id: string; code: string; title: string }>();
                    response.forEach((item) => {
                        if (item.product && !products.has(item.product.id)) {
                            products.set(item.product.id, {
                                id: item.product.id,
                                code: item.product.code,
                                title: item.product.title,
                            });
                        }
                    });
                    setFilterProducts(Array.from(products.values()));
                })
                .catch((err: unknown) => {
                    if (!cancelled) setError(err instanceof ApiError ? err.message : 'خطا در دریافت فهرست محصولات موجودی علمی.');
                });
            return () => { cancelled = true; };
        }
        Promise.all([
            fetchAllPages((page) => getEmployees({
                status: 'active',
                per_page: 100,
                page,
            })).then((results) => results.filter((employee) =>
                employee.user?.roles?.includes('scientific visitor') || (isAdmin && employee.id === user?.employee.id)
            )), 
            fetchAllPages((page) => getInventory({ sort: '-created_at', per_page: 100, page })),
        ])
            .then(([employeeResults, inventoryResults]) => {
                if (cancelled) return;
                setEmployees(employeeResults);
                const products = new Map<string, { id: string; code: string; title: string }>();
                inventoryResults.forEach((batch) => {
                    if (batch.product && !products.has(batch.product.id)) {
                        products.set(batch.product.id, {
                            id: batch.product.id,
                            code: batch.product.code,
                            title: batch.product.title,
                        });
                    }
                });
                setFilterProducts(Array.from(products.values()));
                setBatches(
                    inventoryResults.filter(
                        (batch) => batch.available_quantity > 0 && !batch.is_expired
                    )
                );
            })
            .catch((err: unknown) => {
                if (!cancelled) {
                    setError(
                        err instanceof ApiError ? err.message : 'خطا در دریافت اطلاعات تحویل محصول.'
                    );
                }
            });

        return () => {
            cancelled = true;
        };
    }, [isManager, isAdmin, user?.employee.id, refreshKey]);

    const selectedBatch = useMemo(
        () => batches.find((batch) => batch.id === batchId) ?? null,
        [batches, batchId]
    );

    function openEdit(item: ScientificInventoryItem) {
        setEditingItem(item);
        setEditDescription(item.description ?? '');
        setEditQuantity(item.received_quantity);
        setError(null);
    }

    function closeEdit() {
        if (saving) return;
        setEditingItem(null);
        setEditDescription('');
        setEditQuantity(0);
    }

    async function submit(event: FormEvent) {
        event.preventDefault();
        if (
            !employeeId ||
            !batchId ||
            quantity < 1 ||
            quantity > (selectedBatch?.available_quantity ?? 0) ||
            !receivedDate
        )
            return;

        setSaving(true);
        setError(null);
        try {
            await assignScientificInventory({
                employee_id: employeeId,
                inventory_batch_id: batchId,
                quantity,
                received_at: receivedDate,
                description,
            });
            setQuantity(1);
            setDescription('');
            setBatchId('');
            setIsFormOpen(false);
            setRefreshKey((value) => value + 1);
        } catch (err: unknown) {
            setError(err instanceof ApiError ? err.message : 'خطا در تحویل محصول به ویزیتور علمی.');
        } finally {
            setSaving(false);
        }
    }

    async function confirmDelete() {
        if (!deleteTarget) return;

        setSaving(true);
        setError(null);
        try {
            if (deleteTarget.is_legacy) {
                throw new Error(
                    'موجودی تاریخی به تحویل مشخصی متصل نیست و برای جلوگیری از خطای انبار قابل حذف مستقیم نیست.'
                );
            }
            if (deleteTarget.transfer_id && deleteTarget.ledger_id) {
                await deleteScientificInventoryTransfer(
                    deleteTarget.ledger_id,
                    deleteTarget.transfer_id
                );
            } else {
                await deleteScientificInventory(deleteTarget.id);
            }
            setDeleteTarget(null);
            setRefreshKey((value) => value + 1);
        } catch (err: unknown) {
            setError(err instanceof ApiError ? err.message : 'خطا در حذف موجودی ویزیتور علمی.');
        } finally {
            setSaving(false);
        }
    }

    async function submitEdit(event: FormEvent) {
        event.preventDefault();
        if (!editingItem) return;

        if (editingItem.is_legacy) {
            setError(
                'موجودی تاریخی به تحویل مشخصی متصل نیست؛ برای حفظ صحت انبار امکان ویرایش مستقیم ندارد.'
            );
            return;
        }
        if (!Number.isInteger(editQuantity) || editQuantity < editingItem.used_quantity) {
            setError(
                `تعداد دریافتی نمی‌تواند کمتر از مصرف‌شده باشد (${editingItem.used_quantity} عدد).`
            );
            return;
        }
        setSaving(true);
        setError(null);
        try {
            if (editingItem.transfer_id && editingItem.ledger_id) {
                await updateScientificInventoryTransfer(
                    editingItem.ledger_id,
                    editingItem.transfer_id,
                    {
                        quantity: editQuantity,
                        description: editDescription,
                    }
                );
            } else {
                await updateScientificInventory(editingItem.id, {
                    quantity: editQuantity,
                    description: editDescription,
                });
            }
            closeEdit();
            setRefreshKey((value) => value + 1);
        } catch (err: unknown) {
            setError(err instanceof ApiError ? err.message : 'خطا در ویرایش موجودی نمونه.');
        } finally {
            setSaving(false);
        }
    }

    return (
        <section className="space-y-5 p-4 md:p-6">
            <header className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <h1 className="text-2xl font-bold text-gray-900">موجودی ویزیتور علمی</h1>
                <div className="flex flex-wrap gap-2">
                    <Button variant="secondary" type="button" disabled={loading}
                        onClick={() => setRefreshKey((value) => value + 1)}>
                        بروزرسانی
                    </Button>
                    {isManager ? (
                        <Button variant="primary" type="button" onClick={() => setIsFormOpen(true)}>
                            تحویل جدید
                        </Button>
                    ) : null}
                </div>
            </header>

            {error ? (
                <div role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    {error}
                </div>
            ) : null}

            {isManager && isFormOpen ? (
                <form onSubmit={submit} className="space-y-3 rounded-xl border bg-white p-4">
                    <div className="grid gap-3 md:grid-cols-2">
                        <SearchableOptionSelect
                            value={employeeId}
                            disabled={saving}
                            required
                            placeholder="جستجوی ویزیتور علمی یا حساب ادمین..."
                            options={employees.map((employee) => ({
                                value: employee.id,
                                label: `${employee.code} — ${employee.first_name} ${employee.last_name}`,
                            }))}
                            onChange={setEmployeeId}
                        />

                        <SearchableOptionSelect
                            value={batchId}
                            disabled={saving}
                            required
                            placeholder="جستجوی محصول یا شماره بچ..."
                            options={batches.map((batch) => ({
                                value: batch.id,
                                label: batch.product?.title ?? 'محصول',
                                description: [
                                    batch.batch_number ? `بچ ${batch.batch_number}` : '',
                                    `موجودی: ${numberFormat.format(batch.available_quantity)}`,
                                ].filter(Boolean).join(' — '),
                            }))}
                            onChange={setBatchId}
                        />

                        <input
                            required
                            min={1}
                            max={selectedBatch?.available_quantity ?? undefined}
                            type="number"
                            disabled={saving}
                            value={quantity}
                            onChange={(event) =>
                                setQuantity(Math.max(1, Number(event.target.value)))
                            }
                            className="rounded-lg border px-3 py-2"
                            placeholder="تعداد تحویل"
                        />

                        <JalaliDateInput
                            required
                            disabled={saving}
                            value={receivedDate}
                            onChange={setReceivedDate}
                            className="rounded-lg border px-3 py-2"
                            placeholder="تاریخ تحویل"
                        />

                        <input
                            disabled={saving}
                            value={description}
                            onChange={(event) => setDescription(event.target.value)}
                            className="rounded-lg border px-3 py-2 md:col-span-2"
                            placeholder="توضیحات"
                        />
                    </div>

                    {selectedBatch ? (
                        <p className="text-xs text-gray-500">
                            موجودی قابل تحویل این بچ:{' '}
                            {numberFormat.format(selectedBatch.available_quantity)} عدد
                        </p>
                    ) : null}

                    <div className="flex flex-wrap gap-2">
                    <Button variant="primary"
                        type="submit"
                        disabled={
                            saving ||
                            !employeeId ||
                            !batchId ||
                            quantity < 1 ||
                            quantity > (selectedBatch?.available_quantity ?? 0) ||
                            !receivedDate
                        }
                        className="rounded-lg bg-gray-900 px-4 py-2 text-white disabled:opacity-50"
                    >
                        {saving ? 'در حال ثبت...' : 'تحویل محصول'}
                    </Button>
                    <Button variant="secondary" type="button" disabled={saving}
                        onClick={() => setIsFormOpen(false)}>
                        انصراف
                    </Button>
                    </div>
                </form>
            ) : null}

            <div className="ui-filter-panel">
                <div className={`ui-filter-grid ${isManager ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'}`}>
                    {isManager ? (
                        <label className="ui-filter-field">
                            <span className="ui-filter-label">ویزیتور علمی / حساب ادمین</span>
                            <SearchableOptionSelect
                                value={filterEmployeeId}
                                placeholder="جستجوی ویزیتور یا ادمین..."
                                options={[
                                    { value: '', label: 'همه ویزیتورها' },
                                    ...employees.map((employee) => ({
                                        value: employee.id,
                                        label: `${employee.code} — ${employee.first_name} ${employee.last_name}`,
                                    })),
                                ]}
                                onChange={(value) => {
                                    setFilterEmployeeId(value);
                                    setPage(1);
                                }}
                            />
                        </label>
                    ) : null}
                    <label className="ui-filter-field">
                        <span className="ui-filter-label">نام محصول</span>
                        <SearchableOptionSelect
                            value={filterProductId}
                            placeholder="جستجوی محصول..."
                            options={[
                                { value: '', label: 'همه محصولات' },
                                ...filterProducts.map((product) => ({
                                    value: product.id,
                                    label: product.title,
                                    description: product.code,
                                })),
                            ]}
                            onChange={(value) => {
                                setFilterProductId(value);
                                setPage(1);
                            }}
                        />
                    </label>
                </div>
                <div className="ui-filter-actions justify-between">
                    <Button
                        variant="secondary"
                        type="button"
                        className="ui-filter-clear"
                        onClick={() => {
                            setFilterEmployeeId('');
                            setFilterProductId('');
                            setPage(1);
                        }}
                    >
                        پاک کردن فیلترها
                    </Button>
                </div>
            </div>

            <TableContainer aria-label="جدول موجودی علمی">
<table className="min-w-full text-right text-sm">
                    <thead className="bg-gray-50">
                        <tr>
                            {(isManager
                                ? [
                                      'ویزیتور علمی',
                                      'محصول',
                                      'دریافتی',
                                      'مصرف کل (نمونه و هدیه)',
                                      'موجودی قابل استفاده',
                                      'آخرین تحویل',
                                      'عملیات',
                                  ]
                                : [
                                      'محصول',
                                      'دریافتی',
                                      'مصرف‌شده',
                                      'موجودی قابل استفاده',
                                      'آخرین تحویل',
                                  ]
                            ).map((title) => (
                                <th key={title} className="px-4 py-3">
                                    {title}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {loading && !items.length ? (
                            <tr>
                                <td colSpan={isManager ? 7 : 5} className="p-10 text-center">
                                    در حال دریافت...
                                </td>
                            </tr>
                        ) : !items.length ? (
                            <tr>
                                <td colSpan={isManager ? 7 : 5} className="p-10 text-center">
                                    موجودی نمونه‌ای ثبت نشده است.
                                </td>
                            </tr>
                        ) : (
                            items.map((item) => (
                                <tr key={item.id}>
                                    {isManager ? (
                                        <td className="px-4 py-3">
                                            {item.employee?.name ?? '—'}
                                            <div className="text-xs text-gray-500">
                                                {item.employee?.code ?? ''}
                                            </div>
                                        </td>
                                    ) : null}

                                    <td className="px-4 py-3 font-medium">
                                        {item.product?.title ?? '—'}
                                        <div className="text-xs text-gray-500">
                                            {item.product?.code ?? ''}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">
                                        {numberFormat.format(item.received_quantity)}
                                    </td>
                                    <td className="px-4 py-3">
                                        {numberFormat.format(item.used_quantity)}
                                        {item.gift_used_quantity ? (
                                            <div className="text-xs font-normal text-slate-500">
                                                هدیه: {numberFormat.format(item.gift_used_quantity)}
                                            </div>
                                        ) : null}
                                    </td>
                                    <td className="px-4 py-3 font-semibold">
                                        {numberFormat.format(item.available_quantity)}
                                    </td>
                                    <td className="px-4 py-3">
                                        {item.last_received_at
                                            ? new Date(item.last_received_at).toLocaleDateString(
                                                  'fa-IR'
                                              )
                                            : 'تاریخ ثبت نشده'}
                                        {item.batch_number ? (
                                            <div className="text-xs text-gray-500">
                                                بچ: {item.batch_number}
                                            </div>
                                        ) : null}
                                    </td>

                                    {isManager ? (
                                        <td className="px-4 py-3">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {item.is_legacy ? (
                                                    <span className="px-2 py-1 text-xs text-amber-700">
                                                        سابقه تاریخی؛ عملیات محدود
                                                    </span>
                                                ) : (
                                                    <Button variant="edit"
                                                        type="button"
                                                        onClick={() => openEdit(item)}
                                                        disabled={saving}
                                                        className="ui-btn-edit rounded-lg border px-3 py-1.5 text-sm disabled:opacity-50"
                                                    >
                                                        ویرایش
                                                    </Button>
                                                )}
                                                {!item.is_legacy ? (
                                                    <Button variant="danger"
                                                        type="button"
                                                        onClick={() => setDeleteTarget(item)}
                                                        disabled={saving}
                                                        title="حذف ردیف و بازگشت موجودی استفاده‌نشده به انبار اصلی"
                                                        className="ui-btn-delete rounded-lg border px-3 py-1.5 text-sm disabled:opacity-50"
                                                    >
                                                        حذف
                                                    </Button>
                                                ) : null}
                                            </div>
                                        </td>
                                    ) : null}
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
</TableContainer>

            <ScientificInventoryModals
                editingItem={editingItem}
                deleteTarget={deleteTarget}
                saving={saving}
                editQuantity={editQuantity}
                editDescription={editDescription}
                onEditQuantityChange={setEditQuantity}
                onEditDescriptionChange={setEditDescription}
                onSubmitEdit={submitEdit}
                onCloseEdit={closeEdit}
                onCloseDelete={() => setDeleteTarget(null)}
                onConfirmDelete={() => void confirmDelete()}
                formatQuantity={(value) => numberFormat.format(value)}
            />
            <Pagination
                page={page}
                lastPage={lastPage}
                isLoading={loading}
                total={total}
                onPageChange={setPage}
            />
        </section>
    );
}
