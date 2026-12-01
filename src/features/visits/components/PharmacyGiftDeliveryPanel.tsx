import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ApiError } from "../../../api/client";
import { Button } from "../../../design-system/components/Button";
import { JalaliDateInput } from "../../../components/JalaliDateInput";
import {
  SearchableCustomerSelect,
  type SearchableCustomer,
} from "../../../components/SearchableCustomerSelect";
import {
  SearchableDoctorSelect,
  type SearchableDoctor,
} from "../../../components/SearchableDoctorSelect";
import { SearchableProductSelect } from "../../../components/SearchableProductSelect";
import type { VisitSampleProduct } from "../types/visit";
import {
  createPharmacyGiftDelivery,
  getPharmacyGiftDeliveries,
  getPendingPharmacyGiftDeliveries,
  getPharmacyGiftInventory,
  exportPharmacyGiftDeliveries,
  reviewPharmacyGiftDelivery,
  searchGiftPharmacies,
  searchGiftDoctors,
  type PharmacyGiftDelivery,
} from "../services/visitsApi";

type Props = { isAdmin?: boolean; onClose: () => void };
type CenterType = "pharmacy" | "doctor";
type CenterSource = "system" | "manual";
type RecipientRole =
  | "doctor"
  | "secretary"
  | "pharmacy_manager"
  | "pharmacy_staff"
  | "other";

const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
};
const numberFormatter = new Intl.NumberFormat("fa-IR");
const roleLabels: Record<RecipientRole, string> = {
  doctor: "پزشک",
  secretary: "منشی",
  pharmacy_manager: "مسئول داروخانه",
  pharmacy_staff: "پرسنل داروخانه",
  other: "سایر",
};
const statusLabel = (status: PharmacyGiftDelivery["status"]) =>
  status === "approved"
    ? "تأیید شده"
    : status === "rejected"
      ? "رد شده"
      : "در انتظار تأیید";
const formatDate = (date?: string | null) =>
  date
    ? new Date(
        date.length === 10 ? `${date}T12:00:00` : date,
      ).toLocaleDateString("fa-IR")
    : "—";

export function PharmacyGiftDeliveryPanel({ isAdmin = false, onClose }: Props) {
  const [centerType, setCenterType] = useState<CenterType>("pharmacy");
  const [centerSource, setCenterSource] = useState<CenterSource>("system");
  const [customer, setCustomer] = useState<SearchableCustomer | null>(null);
  const [doctor, setDoctor] = useState<SearchableDoctor | null>(null);
  const [manualCenterName, setManualCenterName] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [recipientRole, setRecipientRole] =
    useState<RecipientRole>("pharmacy_manager");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [deliveredOn, setDeliveredOn] = useState(today());
  const [description, setDescription] = useState("");
  const [products, setProducts] = useState<VisitSampleProduct[]>([]);
  const [history, setHistory] = useState<PharmacyGiftDelivery[]>([]);
  const [pendingRequests, setPendingRequests] = useState<
    PharmacyGiftDelivery[]
  >([]);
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
        getPharmacyGiftInventory(),
        getPharmacyGiftDeliveries(),
        isAdmin ? getPendingPharmacyGiftDeliveries() : Promise.resolve([]),
      ]);
      setProducts(availableProducts);
      setHistory(deliveries);
      setPendingRequests(pending);
    } catch (e: unknown) {
      setError(
        e instanceof ApiError
          ? e.message
          : "دریافت موجودی یا سوابق هدایا ناموفق بود.",
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    let active = true;
    Promise.all([
      getPharmacyGiftInventory(),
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
        if (active)
          setError(
            e instanceof ApiError
              ? e.message
              : "دریافت موجودی یا سوابق هدایا ناموفق بود.",
          );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  function changeCenterType(value: CenterType) {
    setCenterType(value);
    setCustomer(null);
    setDoctor(null);
    setManualCenterName("");
    setRecipientRole(value === "pharmacy" ? "pharmacy_manager" : "doctor");
  }

  function changeCenterSource(value: CenterSource) {
    setCenterSource(value);
    setCustomer(null);
    setDoctor(null);
    setManualCenterName("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    const selectedProduct = products.find((item) => item.id === productId);
    const count = Number(quantity);
    if (centerSource === "system" && centerType === "pharmacy" && !customer) {
      return setError("ابتدا داروخانه را از فهرست انتخاب کنید.");
    }
    if (centerSource === "system" && centerType === "doctor" && !doctor) {
      return setError("ابتدا پزشک را از فهرست انتخاب کنید.");
    }
    if (centerSource === "manual" && !manualCenterName.trim()) {
      return setError("نام مرکز را وارد کنید.");
    }
    if (!recipientName.trim()) return setError("نام گیرنده هدیه را وارد کنید.");
    if (!selectedProduct)
      return setError("محصول را از موجودی تخصیص‌یافته خود انتخاب کنید.");
    if (
      !Number.isInteger(count) ||
      count < 1 ||
      count > (selectedProduct.available_quantity ?? 0)
    ) {
      return setError(
        "تعداد باید عدد صحیح و در محدوده موجودی قابل استفاده باشد.",
      );
    }
    if (!deliveredOn) return setError("تاریخ تحویل را وارد کنید.");

    setSaving(true);
    try {
      await createPharmacyGiftDelivery({
        center_type: centerType,
        center_source: centerSource,
        ...(centerSource === "system" && centerType === "pharmacy"
          ? { customer_id: customer!.id }
          : {}),
        ...(centerSource === "system" && centerType === "doctor"
          ? { doctor_id: doctor!.id }
          : {}),
        ...(centerSource === "manual"
          ? { manual_center_name: manualCenterName.trim() }
          : {}),
        recipient_name: recipientName.trim(),
        recipient_role: recipientRole,
        product_id: productId,
        quantity: count,
        delivered_on: deliveredOn,
        description,
        client_operation_id: operationId,
      });
      setNotice(
        "درخواست هدیه ارسال شد؛ موجودی تا زمان بررسی ادمین رزرو شده است.",
      );
      setCustomer(null);
      setDoctor(null);
      setManualCenterName("");
      setRecipientName("");
      setProductId("");
      setQuantity("1");
      setDescription("");
      setOperationId(crypto.randomUUID());
      await load();
    } catch (e: unknown) {
      setError(
        e instanceof ApiError ? e.message : "ارسال درخواست هدیه انجام نشد.",
      );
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
      setNotice(
        decision === "approve"
          ? "درخواست تأیید و هدیه قطعی شد."
          : "درخواست رد شد و موجودی رزروشده آزاد شد.",
      );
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
          <h2 className="text-lg font-bold text-slate-900">ثبت درخواست هدیه</h2>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      ) : null}
      {notice ? (
        <div
          role="status"
          className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-700"
        >
          {notice}
        </div>
      ) : null}

      <form onSubmit={submit} className="space-y-4" dir="rtl">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">نوع مرکز</span>
            <select
              value={centerType}
              onChange={(event) =>
                changeCenterType(event.target.value as CenterType)
              }
              className="h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-400"
            >
              <option value="pharmacy">داروخانه</option>
              <option value="doctor">مطب / پزشک</option>
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">مرکز مرتبط</span>
            <select
              value={centerSource}
              onChange={(event) =>
                changeCenterSource(event.target.value as CenterSource)
              }
              className="h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-400"
            >
              <option value="system">انتخاب از فهرست سیستم</option>
              <option value="manual">ثبت دستی نام مرکز</option>
            </select>
          </label>
          {centerSource === "system" && centerType === "pharmacy" ? (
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
          ) : null}
          {centerSource === "system" && centerType === "doctor" ? (
            <label className="flex min-w-0 flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">پزشک</span>
              <SearchableDoctorSelect
                value={doctor?.id ?? ""}
                selectedDoctor={doctor}
                searchDoctors={searchGiftDoctors}
                onChange={setDoctor}
                placeholder="نام، کد یا نام مطب پزشک را جستجو کنید"
                emptyLabel="پزشکی پیدا نشد"
              />
            </label>
          ) : null}
          {centerSource === "manual" ? (
            <label className="flex min-w-0 flex-col gap-1.5 text-sm">
              <span className="font-semibold text-slate-700">نام مرکز</span>
              <input
                value={manualCenterName}
                onChange={(event) => setManualCenterName(event.target.value)}
                maxLength={255}
                placeholder={
                  centerType === "pharmacy"
                    ? "نام داروخانه"
                    : "نام مطب یا مرکز درمانی"
                }
                className="h-[42px] rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-400"
              />
            </label>
          ) : null}
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">
              نام گیرنده هدیه
            </span>
            <input
              value={recipientName}
              onChange={(event) => setRecipientName(event.target.value)}
              maxLength={160}
              placeholder="نام و نام خانوادگی"
              className="h-[42px] rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-400"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">سمت گیرنده</span>
            <select
              value={recipientRole}
              onChange={(event) =>
                setRecipientRole(event.target.value as RecipientRole)
              }
              className="h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-blue-400"
            >
              {(centerType === "pharmacy"
                ? ([
                    "pharmacy_manager",
                    "pharmacy_staff",
                    "secretary",
                    "doctor",
                    "other",
                  ] as RecipientRole[])
                : (["doctor", "secretary", "other"] as RecipientRole[])
              ).map((role) => (
                <option key={role} value={role}>
                  {roleLabels[role]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">محصول هدیه</span>
            <SearchableProductSelect
              value={productId}
              products={products}
              onChange={setProductId}
              placeholder="انتخاب از موجودی خودتان"
            />
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">تعداد</span>
            <input
              type="number"
              min="1"
              max={
                products.find((item) => item.id === productId)
                  ?.available_quantity ?? undefined
              }
              step="1"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              className="h-[42px] w-full rounded-lg border border-slate-300 px-3 text-sm outline-none focus:border-blue-400"
            />
            {productId ? (
              <span className="text-xs text-slate-500">
                موجودی قابل استفاده:{" "}
                {numberFormatter.format(
                  products.find((item) => item.id === productId)
                    ?.available_quantity ?? 0,
                )}
              </span>
            ) : null}
          </label>
          <label className="flex min-w-0 flex-col gap-1.5 text-sm">
            <span className="font-semibold text-slate-700">تاریخ تحویل</span>
            <JalaliDateInput
              value={deliveredOn}
              onChange={setDeliveredOn}
              className="w-full"
            />
          </label>
        </div>
        {centerType === "doctor" &&
        centerSource === "system" &&
        doctor?.clinic_name ? (
          <p className="text-xs text-slate-500">
            مطب ثبت‌شده برای پزشک: {doctor.clinic_name}
          </p>
        ) : null}
        <label className="w-full flex flex-col gap-1.5 text-sm">
          <span className="font-semibold text-slate-700">
            توضیح کوتاه{" "}
            <span className="font-normal text-slate-400">(اختیاری)</span>
          </span>
          <textarea
            rows={2}
            maxLength={2000}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="توضیح تکمیلی در صورت نیاز"
            className="w-full resize-y rounded-xl border border-slate-200 px-3 py-2.5 text-sm leading-6 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100"
          />
        </label>
        <div className="flex justify-start gap-2 border-t border-slate-100 pt-4">
          <Button
            type="submit"
            variant="primary"
            disabled={saving || loading || products.length === 0}
          >
            {saving ? "در حال ارسال..." : "ارسال درخواست هدیه"}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose}>
            انصراف
          </Button>
        </div>
      </form>

      {isAdmin ? (
        <div className="space-y-3 border-t border-slate-100 pt-5">
          <h3 className="font-bold text-slate-900">
            درخواست‌های در انتظار تأیید
          </h3>
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full text-right text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-3">پرسنل</th>
                  <th className="px-3 py-3">مرکز</th>
                  <th className="px-3 py-3">گیرنده</th>
                  <th className="px-3 py-3">محصول</th>
                  <th className="px-3 py-3">تعداد</th>
                  <th className="px-3 py-3">تاریخ تحویل</th>
                  <th className="px-3 py-3">عملیات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      در حال دریافت درخواست‌ها...
                    </td>
                  </tr>
                ) : pendingRequests.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-6 text-center text-slate-500">
                      درخواست در انتظاری وجود ندارد.
                    </td>
                  </tr>
                ) : (
                  pendingRequests.map((item) => (
                    <tr key={item.id}>
                      <td className="whitespace-nowrap px-3 py-3">
                        {item.employee?.name ?? "—"}
                      </td>
                      <td className="px-3 py-3">
                        {item.center_name ?? item.customer?.name ?? "—"}
                      </td>
                      <td className="px-3 py-3">
                        {item.recipient_name || "—"}
                      </td>
                      <td className="px-3 py-3">
                        {item.product?.title ?? "—"}
                      </td>
                      <td className="px-3 py-3">
                        {numberFormatter.format(item.quantity)}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        {formatDate(item.delivered_on ?? item.delivered_at)}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex gap-2">
                          <Button
                            variant="success"
                            size="sm"
                            type="button"
                            disabled={reviewingId !== null}
                            onClick={() => void review(item.id, "approve")}
                          >
                            {reviewingId === item.id ? "..." : "تأیید"}
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            type="button"
                            disabled={reviewingId !== null}
                            onClick={() => void review(item.id, "reject")}
                          >
                            {reviewingId === item.id ? "..." : "رد درخواست"}
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="space-y-3 border-t border-slate-100 pt-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center">
            <h3 className="font-bold text-slate-900">سوابق درخواست‌های هدیه</h3>
          </div>
          <div className="flex gap-1">
            <Button
              type="button"
              size="sm"
              className="ui-btn-view"
              onClick={() => void exportPharmacyGiftDeliveries()}
            >
              خروجی Excel
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => void load()}
              disabled={loading}
            >
              بروزرسانی
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full text-right text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-3">تاریخ</th>
                <th className="px-3 py-3">مرکز</th>
                <th className="px-3 py-3">گیرنده</th>
                <th className="px-3 py-3">سمت</th>
                <th className="px-3 py-3">محصول</th>
                <th className="px-3 py-3">تعداد</th>
                <th className="px-3 py-3">وضعیت</th>
                <th className="px-3 py-3">توضیح / بررسی</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-500">
                    در حال دریافت سوابق...
                  </td>
                </tr>
              ) : history.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-slate-500">
                    هنوز درخواستی ثبت نشده است.
                  </td>
                </tr>
              ) : (
                history.map((item) => (
                  <tr key={item.id}>
                    <td className="whitespace-nowrap px-3 py-3">
                      {formatDate(item.delivered_on ?? item.delivered_at)}
                    </td>
                    <td className="px-3 py-3 font-medium">
                      {item.center_name ?? item.customer?.name ?? "—"}
                    </td>
                    <td className="px-3 py-3">{item.recipient_name || "—"}</td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {item.recipient_role
                        ? roleLabels[item.recipient_role]
                        : "—"}
                    </td>
                    <td className="px-3 py-3">{item.product?.title ?? "—"}</td>
                    <td className="px-3 py-3">
                      {numberFormatter.format(item.quantity)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {statusLabel(item.status)}
                    </td>
                    <td className="max-w-xs px-3 py-3 text-slate-500">
                      {item.review_note ||
                        item.description ||
                        item.reviewer?.name ||
                        "—"}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
