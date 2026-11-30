import { apiClient } from "../../../api/client";
import type { Doctor } from "../../doctors/types/doctor";
import type { ProductListResponse } from "../../products/types/product";
import { getScientificInventory } from "../../scientific_inventory/services/scientificInventoryApi";
import type { Visit, VisitFormData, VisitListParams, VisitListResponse, VisitSample, VisitSampleFormData, VisitSampleProduct, VisitStatus } from "../types/visit";
export async function getVisits(params: VisitListParams = {}) { const r = await apiClient.get<VisitListResponse>("/visits", { params }); return r.data; }
export async function getVisitDoctors(search = ""): Promise<Doctor[]> { const r = await apiClient.get<{ data: Doctor[] }>("/doctors", { params: { status: "active", search: search.trim() || undefined, per_page: 20 } }); return r.data.data; }
export async function createVisit(data: VisitFormData, clientOperationId?: string) { const r = await apiClient.post<Visit>("/visits", { doctor_id: data.doctor_id, visit_date: data.visit_date, purpose: data.purpose.trim(), description: data.description.trim() || undefined, client_operation_id: clientOperationId }); return r.data; }
export async function createVisitWithSample(data: VisitFormData, sample: { product_id: string; quantity: number; description: string }, clientOperationId: string) {
  const r = await apiClient.post<Visit>("/visits/with-sample", {
    doctor_id: data.doctor_id,
    visit_date: data.visit_date,
    purpose: data.purpose.trim(),
    description: data.description.trim() || undefined,
    client_operation_id: clientOperationId,
    product_id: sample.product_id,
    quantity: sample.quantity,
    sample_description: sample.description.trim() || undefined,
    sample_client_operation_id: `${clientOperationId}-sample`,
  });
  return r.data;
}
export async function updateVisit(id: string, data: Omit<VisitFormData, "doctor_id">) { const r = await apiClient.put<Visit>(`/visits/${id}`, { visit_date: data.visit_date, purpose: data.purpose.trim(), description: data.description.trim() || undefined }); return r.data; }
export async function updateVisitWithSamples(id: string, data: Omit<VisitFormData, "doctor_id">, samples: { id: string; quantity: number; description: string }[]) { const r = await apiClient.put<Visit>(`/visits/${id}/with-samples`, { visit_date: data.visit_date, purpose: data.purpose.trim(), description: data.description.trim() || undefined, samples: samples.map((sample) => ({ id: sample.id, quantity: sample.quantity, description: sample.description.trim() || undefined })) }); return r.data; }
export async function deleteVisit(id: string) { await apiClient.delete(`/visits/${id}`); }
export async function completeVisit(id: string) { const r = await apiClient.post<Visit>(`/visits/${id}/complete`); return r.data; }
export async function cancelVisit(id: string) { const r = await apiClient.post<Visit>(`/visits/${id}/cancel`); return r.data; }
export type { VisitStatus };

export async function getVisitSample(id: string): Promise<VisitSample> { const r = await apiClient.get<VisitSample>(`/samples/${id}`); return r.data; }

export async function createVisitSample(data: VisitSampleFormData): Promise<VisitSample> {
  const r = await apiClient.post<VisitSample>("/samples", {
    visit_id: data.visit_id,
    product_id: data.product_id,
    quantity: data.quantity,
    description: data.description.trim() || undefined,
    client_operation_id: data.client_operation_id,
  });
  return r.data;
}

export async function getVisitSampleProducts(isScientificVisitor = false, employeeId?: string): Promise<VisitSampleProduct[]> {
  if (isScientificVisitor) {
    const firstPage = await getScientificInventory({
      available_only: true,
      employee_id: employeeId || undefined,
      per_page: 100,
      page: 1,
      sort: "-last_received_at",
    });
    const allItems = [...firstPage.data];
    const lastPage = Math.min(firstPage.meta.last_page, 1000);
    for (let page = 2; page <= lastPage; page += 1) {
      const response = await getScientificInventory({
        available_only: true,
        employee_id: employeeId || undefined,
        per_page: 100,
        page,
        sort: "-last_received_at",
      });
      allItems.push(...response.data);
    }

    return allItems
      .filter((item) => Boolean(item.product?.id) && item.available_quantity > 0)
      .map((item) => ({
        id: item.product!.id,
        code: item.product!.code ?? "",
        title: item.product!.title ?? "",
        available_quantity: item.available_quantity,
      }));
  }

  const firstPage = await apiClient.get<ProductListResponse>("/products", {
    params: { status: "active", per_page: 100, page: 1 },
  });
  const allProducts = [...firstPage.data.data];
  const lastPage = Math.min(firstPage.data.meta.last_page, 1000);
  for (let page = 2; page <= lastPage; page += 1) {
    const response = await apiClient.get<ProductListResponse>("/products", {
      params: { status: "active", per_page: 100, page },
    });
    allProducts.push(...response.data.data);
  }

  return allProducts.map(({ id, code, title, available_quantity }) => ({
    id,
    code,
    title,
    available_quantity,
  }));
}

export type PharmacyGiftDelivery = {
  id: string;
  employee: { id: string; name: string } | null;
  customer: { id: string; name: string } | null;
  doctor?: { id: string; name: string; clinic_name: string | null } | null;
  center_type?: "pharmacy" | "doctor";
  center_source?: "system" | "manual";
  center_name?: string | null;
  manual_center_name?: string | null;
  recipient_name?: string | null;
  recipient_role?: "doctor" | "secretary" | "pharmacy_manager" | "pharmacy_staff" | "other" | null;
  product: { id: string; code: string; title: string } | null;
  quantity: number;
  delivered_on?: string | null;
  delivered_at: string;
  description: string | null;
  created_at: string;
  status: "pending" | "approved" | "rejected";
  reviewer?: { id: number; name: string } | null;
  reviewed_at?: string | null;
  review_note?: string | null;
};

export async function searchGiftPharmacies(query: string) {
  const response = await apiClient.get<{ data: Array<{ id: string; code: string; customer_name: string; phone_number?: string | null; telephone_number?: string | null; national_code?: string | null }> }>("/pharmacy-gift-deliveries/pharmacies", {
    params: { search: query.trim() || undefined },
  });
  return response.data.data;
}

export async function searchGiftDoctors(query: string) {
  return getVisitDoctors(query);
}

export async function getPharmacyGiftDeliveries(): Promise<PharmacyGiftDelivery[]> {
  const response = await apiClient.get<{ data: PharmacyGiftDelivery[] }>("/pharmacy-gift-deliveries", {
    params: { per_page: 50, page: 1 },
  });
  return response.data.data;
}

export async function createPharmacyGiftDelivery(data: {
  center_type: "pharmacy" | "doctor";
  center_source: "system" | "manual";
  customer_id?: string;
  doctor_id?: string;
  manual_center_name?: string;
  recipient_name: string;
  recipient_role: "doctor" | "secretary" | "pharmacy_manager" | "pharmacy_staff" | "other";
  product_id: string;
  quantity: number;
  delivered_on: string;
  description: string;
  client_operation_id: string;
}): Promise<PharmacyGiftDelivery> {
  const response = await apiClient.post<PharmacyGiftDelivery>("/pharmacy-gift-deliveries", {
    ...data,
    description: data.description.trim() || undefined,
  });
  return response.data;
}

export async function getPendingPharmacyGiftDeliveries(): Promise<PharmacyGiftDelivery[]> {
  const response = await apiClient.get<{ data: PharmacyGiftDelivery[] }>("/pharmacy-gift-deliveries/pending", {
    params: { per_page: 100, page: 1 },
  });
  return response.data.data;
}

export async function reviewPharmacyGiftDelivery(id: string, decision: "approve" | "reject"): Promise<PharmacyGiftDelivery> {
  const response = await apiClient.post<PharmacyGiftDelivery>(`/pharmacy-gift-deliveries/${id}/${decision}`);
  return response.data;
}


export async function exportPharmacyGiftDeliveries(): Promise<void> {
  const response = await apiClient.get("/pharmacy-gift-deliveries/export", { responseType: "blob" });
  const url = URL.createObjectURL(response.data as Blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "pharmacy-gift-deliveries.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export async function getPharmacyGiftInventory(): Promise<VisitSampleProduct[]> {
  const response = await apiClient.get<{ data: VisitSampleProduct[] }>("/pharmacy-gift-deliveries/inventory");
  return response.data.data;
}
