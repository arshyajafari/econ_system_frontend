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
  getPendingPharmacyGiftDeliveries,
  getVisitSampleProducts,
  reviewPharmacyGiftDelivery,
  searchGiftPharmacies,
  type PharmacyGiftDelivery,
} from "../services/visitsApi";

type Props = { employeeId?: string; isAdmin?: boolean; onClose: () => void };

const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const numberFormatter = new Intl.NumberFormat("fa-IR");
const statusLabel = (status: PharmacyGiftDelivery["status"]) =>
  status === "approved" ? "تأیید شده" : status === "rejected" ? "رد شده" : "در انتظار تأیید";

export function PharmacyGiftDeliveryPanel({ employeeId, isAdmin = false, onClose }: Props) {
  const [customer, setCustomer] = useState<SearchableCustomer | null>(null);
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [deliveredAt, setDeliveredAt] = useState(today());
  const [time, setTime] = useState(() => new Date().toTimeString().slice(0, 5));
  const [description, setDescription] = useState("");
  const [products, setProducts] = useState<VisitSampleProduct[]>([]);
  const [history, setHistory] = useState<PharmacyGiftDelivery[]>([]);
  const [pendingRequests, setPendingRequests] = useState<PharmacyGiftDelivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [availableProducts, deliveries, pending] = await Promise.all([
        getVisitSampleProducts(true, employeeId),
        getPharmacyGiftDeliveries(),
        isAdmin ? getPendingPharmacyGiftDeliveries() : Promise.resolve([]),
      ]);
      setProducts(availableProducts);
      setHistory(deliveries);
      setPendingRequests(pending);
    } catch (e: unknown) {
      setError(e instanceof ApiError ? e.message : "دریافت موجودی یا سوابق هدایا ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }, [employeeId, isAdmin]);

  useEffect(() => {
    let active = true;
    Promise.all([
      getVisitSampleProducts(true, employeeId),
      getPharmacyGiftDeliveries(),
      isAdmin ? getPendingPharmacyGiftDeliveries() : Promise.resolve([]),
    ])
      .then(([availableProducts, deliveries, pending]) => {
        if (!active) return;
        setProducts(availableProducts);
        setHistory(deliveries);
        setPendingRequests(pending);
      })
      .catch((e: unknown) => {
        if (active) setError(e instanceof ApiError ? e.message : "دریافت موجودی یا سوابق هدایا ناموفق بود.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [employeeId, isAdmin]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const selectedProduct = products.find((item) => item.id === productId);
    const count = Number(quantity);
    if (!customer) return setError("ابتدا داروخانه را انتخاب کنید.");
    if (!selectedProduct) return setError("محصول را از موجودی تخصیص‌یافته خود انتخاب کنید.");
    if (!Number.isInteger(count) || count < 1 || count > (selectedProduct.available_quantity ?? 0)) {
      return setError("تعداد باید عدد صحیح و در محدوده موجودی قابل استفاده باشد.");
    }
    if (!deliveredAt || !time) return setError("تاریخ و ساعت تحویل را وارد کنید.");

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
      setNotice("درخواست هدیه ارسال شد؛ موجودی تا زمان بررسی ادمین رزرو شده است.");
      setCustomer(null);
      setProductId("");
      setQuantity("1");
      setDescription("");
      setOperationId(crypto.randomUUID());
      await load();
    } catch (e: unknown) {
      setError(e instanceof ApiError ? e.message : "ارسال درخواست هدیه انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  async function review(id: string, decision: "approve" | "reject") {
    if (reviewingId) return;
    setReviewingId(id);
    setError(null);
    setNotice(null);
    try {
      await reviewPharmacyGiftDelivery(id, decision);
      setNotice(decision === "approve" ? "درخواست تأیید و هدیه قطعی شد." : "درخواست رد شد و موجودی رزروشده آزاد شد.");
      await load();
    } catch (e: unknown) {
      setError(e instanceof ApiError ? e.message : "بررسی درخواست انجام نشد.");
    } finally {
      setReviewingId(null);
    }
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">درخواست هدیه به داروخانه</h2>
          <p className="mt-1 text-sm text-slate-500">موجودی پس از ارسال درخواست رزرو می‌شود و فقط با تأیید ادمین، هدیه قطعی خواهد شد.</p>
        </div>
        <Button type="button" variant="secondary" size="md" onClick={onClose}>بازگشت به بازدیدها</Button>
      </header>

      {error ? <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <div role="status" className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</div> : null}

      <form onSubmit={submit} className="space-y-4" dir="rtl">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">داروخانه</span>
            <SearchableCustomerSelect value={customer?.id ?? ""} selectedCustomer={customer} searchCustomers={searchGiftPharmacies} onChange={setCustomer} placeholder="نام یا کد داروخانه را جستجو کنید" emptyLabel="داروخانه‌ای پیدا نشد" />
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
          <Button type="submit" variant="primary" disabled={saving || loading || products.length === 0}>{saving ? "در حال ارسال..." : "ارسال درخواست هدیه"}</Button>
          <Button type="button" variant="secondary" onClick={onClose}>انصراف</Button>
        </div>
      </form>

      {isAdmin ? (
        <div className="space-y-3 border-t border-slate-100 pt-5">
          <h3 className="font-bold text-slate-900">درخواست‌های در انتظار تأیید</h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full text-right text-sm">
              <thead className="bg-slate-50 text-slate-600"><tr><th className="px-3 py-3">پرسنل</th><th className="px-3 py-3">داروخانه</th><th className="px-3 py-3">محصول</th><th className="px-3 py-3">تعداد</th><th className="px-3 py-3">تاریخ تحویل</th><th className="px-3 py-3">عملیات</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? <tr><td colSpan={6} className="p-6 text-center text-slate-500">در حال دریافت درخواست‌ها...</td></tr> : pendingRequests.length === 0 ? <tr><td colSpan={6} className="p-6 text-center text-slate-500">درخواست در انتظاری وجود ندارد.</td></tr> : pendingRequests.map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap px-3 py-3">{item.employee?.name ?? "—"}</td>
                    <td className="px-3 py-3">{item.customer?.name ?? "—"}</td>
                    <td className="px-3 py-3">{item.product?.title ?? "—"}</td>
                    <td className="px-3 py-3">{numberFormatter.format(item.quantity)}</td>
                    <td className="whitespace-nowrap px-3 py-3">{new Date(item.delivered_at).toLocaleString("fa-IR")}</td>
                    <td className="px-3 py-3"><div className="flex gap-2">
                      <Button variant="success" size="sm" type="button" disabled={reviewingId !== null} onClick={() => void review(item.id, "approve")}>{reviewingId === item.id ? "..." : "تأیید"}</Button>
                      <Button variant="danger" size="sm" type="button" disabled={reviewingId !== null} onClick={() => void review(item.id, "reject")}>{reviewingId === item.id ? "..." : "رد درخواست"}</Button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="space-y-3 border-t border-slate-100 pt-5">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-bold text-slate-900">سوابق درخواست‌های هدیه</h3>
          <Button type="button" variant="secondary" size="sm" onClick={() => void load()} disabled={loading}>بروزرسانی</Button>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full text-right text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr><th className="px-3 py-3">تاریخ</th><th className="px-3 py-3">داروخانه</th><th className="px-3 py-3">محصول</th><th className="px-3 py-3">تعداد</th><th className="px-3 py-3">وضعیت</th><th className="px-3 py-3">توضیح / بررسی</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? <tr><td colSpan={6} className="p-6 text-center text-slate-500">در حال دریافت سوابق...</td></tr> : history.length === 0 ? <tr><td colSpan={6} className="p-6 text-center text-slate-500">هنوز درخواستی ثبت نشده است.</td></tr> : history.map((item) => (
                <tr key={item.id}>
                  <td className="whitespace-nowrap px-3 py-3">{new Date(item.created_at).toLocaleDateString("fa-IR")}</td>
                  <td className="px-3 py-3 font-medium">{item.customer?.name ?? "—"}</td>
                  <td className="px-3 py-3">{item.product?.title ?? "—"}</td>
                  <td className="px-3 py-3">{numberFormatter.format(item.quantity)}</td>
                  <td className="whitespace-nowrap px-3 py-3">{statusLabel(item.status)}</td>
                  <td className="max-w-xs px-3 py-3 text-slate-500">{item.review_note || item.description || item.reviewer?.name || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
