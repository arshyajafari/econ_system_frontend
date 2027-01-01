import { sortTableRecords } from "../../../utils/date";
import { Button } from "../../../design-system/components/Button";
import { TableContainer } from "../../../design-system/components/TableContainer";
import { StatusBadge } from "../../../design-system/components/StatusBadge";
import { StatusSelect } from "../../../design-system/components/StatusSelect";
import type { Product, ProductStatus } from "../types/product";
import { PRODUCT_STATUS_OPTIONS } from "../types/product";

type ProductTableProps = {
  products: Product[];
  isLoading: boolean;
  pendingStatusId: string | null;
  pendingDeleteId: string | null;
  isAdmin: boolean;
  canEdit: boolean;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onStatusChange: (product: Product, status: ProductStatus) => void;
};

const statusLabels: Record<ProductStatus, string> = { active: "فعال", inactive: "غیرفعال", pending: "در انتظار", discontinued: "تولید متوقف شده" };
function statusVariant(status: ProductStatus): "success" | "neutral" | "warning" | "danger" { switch (status) { case "active": return "success"; case "inactive": return "neutral"; case "pending": return "warning"; case "discontinued": return "danger"; } }
const money = new Intl.NumberFormat("fa-IR");

export function ProductTable({ products, isLoading, pendingStatusId, pendingDeleteId, isAdmin, canEdit, onEdit, onDelete, onStatusChange }: ProductTableProps) {
  if (isLoading && products.length === 0) return <div className="flex min-h-60 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white"><p className="text-sm text-gray-500">در حال دریافت محصولات...</p></div>;
  if (products.length === 0) return <div className="flex min-h-60 items-center justify-center rounded-xl border border-dashed border-gray-300 bg-white p-6 text-center"><p className="text-sm text-gray-500">محصولی برای نمایش وجود ندارد.</p></div>;
  return <TableContainer aria-label="جدول محصولات">
<table className="min-w-[1150px] w-full text-right text-sm"><thead className="border-b border-gray-200 bg-gray-50"><tr>{["کد","محصول","برند","دسته‌بندی","قیمت فروش","موجودی کل","بارکد","وضعیت","عملیات"].map(title=><th key={title} className="whitespace-nowrap px-4 py-3 font-semibold text-gray-700">{title}</th>)}</tr></thead><tbody className="divide-y divide-gray-100">{sortTableRecords(products).map(product=>{const isStatusPending=pendingStatusId===product.id;const isDeletePending=pendingDeleteId===product.id;const salePrice=product.current_price?.sale_price;return <tr key={product.id} className="hover:bg-gray-50"><td className="whitespace-nowrap px-4 py-3 font-medium text-gray-900">{product.code}</td><td className="min-w-52 px-4 py-3 text-gray-900"><div className="flex flex-wrap items-center gap-2"><span>{product.title}</span>{isAdmin && product.is_archived ? <span className="rounded-full bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800">آرشیو به علت اتمام موجودی</span> : null}</div></td><td className="whitespace-nowrap px-4 py-3 text-gray-600">{product.brand?.title??"-"}</td><td className="whitespace-nowrap px-4 py-3 text-gray-600">{product.category?.title??"-"}</td><td className="whitespace-nowrap px-4 py-3 text-gray-700">{salePrice===undefined?"-":money.format(Number(salePrice))}</td><td className="whitespace-nowrap px-4 py-3 font-medium text-gray-700">{money.format(Number(product.available_quantity ?? 0))}</td><td dir="ltr" className="whitespace-nowrap px-4 py-3 text-right text-gray-600">{product.barcode??"-"}</td><td className="whitespace-nowrap px-4 py-3">{isAdmin ? <StatusSelect<ProductStatus>
 aria-label={`تغییر وضعیت ${product.title}`}
 value={product.status}
 options={PRODUCT_STATUS_OPTIONS}
 variantFor={statusVariant}
 disabled={isStatusPending || isDeletePending}
 onChange={(status) => onStatusChange(product, status)}
/> : <StatusBadge variant={statusVariant(product.status)}>{statusLabels[product.status]}</StatusBadge>}{isStatusPending?<span className="mr-2 text-xs text-gray-400">در حال ذخیره...</span>:null}</td><td className="whitespace-nowrap px-4 py-3">{canEdit ? <div className="flex flex-wrap items-center gap-1.5"><Button variant="edit" size="sm" type="button" onClick={()=>onEdit(product)} disabled={isDeletePending||isStatusPending} className="ui-btn-edit rounded-lg border px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50">ویرایش</Button>{isAdmin ? <Button variant="danger" size="sm" type="button" onClick={()=>onDelete(product)} disabled={isDeletePending||isStatusPending} className="ui-btn-delete rounded-lg border px-3 py-1.5 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50">{isDeletePending?"در حال حذف...":"حذف"}</Button> : null}</div> : <span className="text-xs text-gray-400">فقط مشاهده</span>}</td></tr>})}</tbody></table>
</TableContainer>;
}
