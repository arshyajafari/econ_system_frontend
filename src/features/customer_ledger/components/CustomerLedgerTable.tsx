import { TableContainer } from "../../../design-system/components/TableContainer";
import { formatJalaliDateTime } from "../../../utils/date";
import type { CustomerLedgerTransaction } from "../types/customerLedger";

type CustomerLedgerTableProps = {
  transactions: CustomerLedgerTransaction[];
  isLoading: boolean;
};

const numberFormatter = new Intl.NumberFormat("fa-IR");

function sortTransactionsOldestFirst(
  transactions: CustomerLedgerTransaction[],
): CustomerLedgerTransaction[] {
  return [...transactions].sort((a, b) => {
    const timeA = Date.parse(a.transaction_at ?? "");
    const timeB = Date.parse(b.transaction_at ?? "");
    const validA = Number.isFinite(timeA);
    const validB = Number.isFinite(timeB);

    if (!validA && !validB) return 0;
    if (!validA) return 1;
    if (!validB) return -1;
    return timeA - timeB;
  });
}

const sourceLabels = {
  invoice: "فاکتور",
  payment: "پرداخت",
  order_return: "مرجوعی",
} as const;

function formatAmount(value: number | string): string {
  const amount = Number(value);
  return !Number.isFinite(amount) || amount === 0
    ? "—"
    : numberFormatter.format(amount);
}

function getSourceLabel(transaction: CustomerLedgerTransaction): string {
  if (!transaction.source) return "—";

  const label = sourceLabels[transaction.source.type];
  if (!label) return "—";

  if (transaction.source.type === "invoice") {
    return transaction.source.code
      ? `${label} ${transaction.source.code}`
      : label;
  }

  if (transaction.source.type === "payment") {
    return transaction.source.reference_number
      ? `${label} ${transaction.source.reference_number}`
      : label;
  }

  return transaction.source.code
    ? `${label} ${transaction.source.code}`
    : label;
}

export function CustomerLedgerTable({
  transactions,
  isLoading,
}: CustomerLedgerTableProps) {
  if (isLoading && transactions.length === 0) {
    return (
      <div className="flex min-h-60 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white">
        <p className="text-sm text-gray-500">در حال دریافت گردش حساب...</p>
      </div>
    );
  }

  if (transactions.length === 0) {
    return (
      <div className="flex min-h-60 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center">
        <div>
          <p className="font-medium text-gray-700">
            تراکنشی برای نمایش وجود ندارد.
          </p>
          <p className="mt-1 text-sm text-gray-500">
            برای این مشتری و بازه انتخاب‌شده گردش حسابی ثبت نشده است.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <TableContainer aria-label="گردش حساب مشتری">
        <table className="min-w-[900px] w-full text-right text-sm">
          <thead className="border-b border-gray-200 bg-gray-50">
            <tr>
              {["تاریخ", "شرح", "بدهکار", "بستانکار", "مانده", "منبع"].map(
                (label) => (
                  <th
                    key={label}
                    className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700"
                  >
                    {label}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {sortTransactionsOldestFirst(transactions).map((transaction) => (
              <tr key={transaction.id} className="hover:bg-gray-50">
                <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                  {formatJalaliDateTime(transaction.transaction_at)}
                </td>
                <td className="px-4 py-3 text-gray-900">
                  {transaction.description || "—"}
                </td>
                <td
                  dir="ltr"
                  className="whitespace-nowrap px-4 py-3 font-medium text-red-700"
                >
                  {formatAmount(transaction.debit)}
                </td>
                <td
                  dir="ltr"
                  className="whitespace-nowrap px-4 py-3 font-medium text-green-700"
                >
                  {formatAmount(transaction.credit)}
                </td>
                <td
                  dir="ltr"
                  className="whitespace-nowrap px-4 py-3 font-semibold text-gray-900"
                >
                  {formatAmount(transaction.balance)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-gray-600">
                  {getSourceLabel(transaction)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </TableContainer>

      {isLoading ? (
        <div className="rounded-lg border border-gray-100 bg-white px-4 py-3 text-center text-xs text-gray-400">
          در حال بروزرسانی...
        </div>
      ) : null}
    </div>
  );
}
