import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../../api/client";
import { Button } from "../../../design-system/components/Button";
import { JalaliDateInput } from "../../../components/JalaliDateInput";
import { SearchableCustomerSelect, type SearchableCustomer } from "../../../components/SearchableCustomerSelect";
import { SearchableProductSelect } from "../../../components/SearchableProductSelect";
import type { VisitSampleProduct } from "../types/visit";
import {
  createPharmacyGiftDelivery,
  getPharmacyGiftDeliveries,
  getVisitSampleProducts,
  searchGiftPharmacies,
  type PharmacyGiftDelivery,
} from "../services/visitsApi";

type Props = { employeeId?: string; onClose: () => void };

const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const numberFormatter = new Intl.NumberFormat("fa-IR");

export function PharmacyGiftDeliveryPanel({ employeeId, onClose }: Props) {
  const [customer, setCustomer] = useState<SearchableCustomer | null>(null);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [deliveredAt, setDeliveredAt] = useState(today());
  const [time, setTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [description, setDescription] = useState("");
  const [products, setProducts] = useState<VisitSampleProduct[]>([]);
  const [history, setHistory] = useState<PharmacyGiftDelivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [availableProducts, deliveries] = await Promise.all([
        getVisitSampleProducts(true, employeeId),
        getPharmacyGiftDeliveries(),
      ]);
      setProducts(availableProducts);
      setHistory(deliveries);
    } catch (e: unknown) {
      setError(e instanceof ApiError ? e.message : "دریافت موجودی یا سوابق هدایا ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [employeeId]);

  useEffect(() => {
    let active = true;
    Promise.all([
      getVisitSampleProducts(true, employeeId),
      getPharmacyGiftDeliveries(),
    ])
      .then(([availableProducts, deliveries]) => {
        if (!active) return;
        setProducts(availableProducts);
        setHistory(deliveries);
      })
      .catch((e: unknown) => {
        if (active) {
          setError(e instanceof ApiError ? e.message : "دریافت موجودی یا سوابق هدایا ناموفق بود.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [employeeId]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const selectedProduct = products.find((item) => item.id === productId);
    const count = Number(quantity);
    if (!customer) {
      setError("ابتدا داروخانه را انتخاب کنید.");
      return;
    }
    if (!selectedProduct) {
      setError("محصول را از موجودی تخصیص‌یافته خود انتخاب کنید.");
      return;
    }
    if (!Number.isInteger(count) || count < 1 || count > (selectedProduct.available_quantity ?? 0)) {
      setError("تعداد باید عدد صحیح و در محدوده موجودی قابل استفاده باشد.");
      return;
    }
    if (!deliveredAt || !time) {
      setError("تاریخ و ساعت تحویل را وارد کنید.");
      return;
    }

    setSaving(true);
    try {
      await createPharmacyGiftDelivery({
        customer_id: customer.id,
        product_id: productId,
        quantity: count,
        delivered_at: `${deliveredAt}T${time}:00`,
        description,
        client_operation_id: operationId,
      });
      setNotice("تحویل هدیه ثبت شد و از موجودی تخصیص‌یافته شما کسر شد.");
      setCustomer(null);
      setProductId("");
      setQuantity("1");
      setDescription("");
      setOperationId(crypto.randomUUID());
      await load();
    } catch (e: unknown) {
      setError(e instanceof ApiError ? e.message : "ثبت تحویل هدیه انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">تحویل هدیه به داروخانه</h2>
          <p className="mt-1 text-sm text-slate-500">هدیه از موجودی تخصیص‌یافته به حساب کاربری شما کسر می‌شود؛ این عملیات ویزیت پزشک نیست.</p>
        </div>
        <Button type="button" variant="secondary" size="md" onClick={onClose}>بازگشت به بازدیدها</Button>
      </header>

      {error ? <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <div role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div> : null}

      <form onSubmit={submit} className="space-y-4" dir="rtl">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">داروخانه</span>
            <SearchableCustomerSelect
              value={customer?.id ?? ""}
              selectedCustomer={customer}
              searchCustomers={searchGiftPharmacies}
              onChange={setCustomer}
              placeholder="نام یا کد داروخانه را جستجو کنید"
              emptyLabel="داروخانه‌ای پیدا نشد"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">محصول هدیه</span>
            <SearchableProductSelect value={productId} products={products} onChange={setProductId} placeholder="انتخاب از موجودی خودتان" />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">تعداد</span>
            <input type="number" min="1" max={products.find((item) => item.id === productId)?.available_quantity ?? undefined} step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} className="h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-400" />
            {productId ? <span className="text-xs text-slate-500">موجودی قابل استفاده: {numberFormatter.format(products.find((item) => item.id === productId)?.available_quantity ?? 0)}</span> : null}
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">تاریخ تحویل</span>
            <JalaliDateInput value={deliveredAt} onChange={setDeliveredAt} className="w-full" />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">ساعت تحویل</span>
            <input type="time" value={time} onChange={(event) => setTime(event.target.value)} className="h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-400" />
          </label>
        </div>
        <label className="flex flex-col gap-1.5 text-sm">
          <span className="font-semibold text-slate-700">توضیح کوتاه <span className="font-normal text-slate-400">(اختیاری)</span></span>
          <textarea rows={2} maxLength={2000} value={description} onChange={(event) => setDescription(event.target.value)} placeholder="مثلاً هدیه مناسبتی برای مدیر داروخانه" className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm leading-6 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100" />
        </label>
        <div className="flex justify-start gap-2 border-t border-slate-100 pt-4">
          <Button type="submit" variant="primary" disabled={saving || loading || products.length === 0}>{saving ? "در حال ثبت..." : "ثبت تحویل هدیه"}</Button>
          <Button type="button" variant="secondary" onClick={onClose}>انصراف</Button>
        </div>
      </form>

      <div className="space-y-3 border-t border-slate-100 pt-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold text-slate-900">سوابق تحویل هدیه</h3>
          <Button type="button" variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>بروزرسانی</Button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full text-right text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr><th className="px-3 py-3">تاریخ</th><th className="px-3 py-3">داروخانه</th><th className="px-3 py-3">محصول</th><th className="px-3 py-3">تعداد</th><th className="px-3 py-3">توضیح</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={5} className="p-6 text-center text-slate-500">در حال دریافت سوابق...</td></tr> : history.length === 0 ? <tr><td colSpan={5} className="p-6 text-center text-slate-500">هنوز تحویل هدیه‌ای ثبت نشده است.</td></tr> : history.map((item) => <tr key={item.id}><td className="whitespace-nowrap px-3 py-3">{new Date(item.delivered_at).toLocaleDateString("fa-IR")}</td><td className="px-3 py-3 font-medium">{item.customer?.name ?? "—"}</td><td className="px-3 py-3">{item.product?.title ?? "—"}</td><td className="px-3 py-3">{numberFormatter.format(item.quantity)}</td><td className="max-w-xs px-3 py-3 text-slate-500">{item.description || "—"}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
