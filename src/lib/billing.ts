import type { Database } from "@/integrations/database.types";
import type { CurrencyCode, NationalIdType } from "@/lib/locale";
import type { PracticeRole } from "@/hooks/usePractice";

export type InvoiceListItem = Database["public"]["Functions"]["practice_invoices"]["Returns"][number];
export type PortalInvoice = Database["public"]["Functions"]["my_invoices"]["Returns"][number];
export type TariffItem = Database["public"]["Tables"]["tariff_items"]["Row"];
export type InvoiceLine = Database["public"]["Tables"]["invoice_lines"]["Row"];
export type CashierSession = Database["public"]["Tables"]["cashier_sessions"]["Row"];

export type InvoiceStatus = "draft" | "issued" | "part_paid" | "paid" | "cancelled";
export type PaymentMethod = "cash" | "card" | "eft" | "medical_aid";

/** Who may bill (create, issue, take payments); matches the database policies. */
export const BILLING_ROLES: PracticeRole[] = ["owner", "manager", "biller", "receptionist"];
/** Who may maintain the price list. */
export const TARIFF_ROLES: PracticeRole[] = ["owner", "manager", "biller"];
/** Who may credit invoices, void payments and see the daily summary. */
export const MONEY_ADMIN_ROLES: PracticeRole[] = ["owner", "manager"];

export const INVOICE_STATUS_LABELS: Record<InvoiceStatus, string> = {
  draft: "Draft",
  issued: "Unpaid",
  part_paid: "Part paid",
  paid: "Paid",
  cancelled: "Cancelled",
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: "Cash",
  card: "Card",
  eft: "EFT",
  medical_aid: "Medical aid",
};

export const statusLabel = (status: string) => INVOICE_STATUS_LABELS[status as InvoiceStatus] ?? status;
export const methodLabel = (method: string) => PAYMENT_METHOD_LABELS[method as PaymentMethod] ?? method;

/** Tailwind classes for a status badge, readable in light and dark mode. */
export const statusBadgeClass = (status: string): string => {
  switch (status) {
    case "paid":
      return "bg-green-100 text-green-800 dark:bg-green-500/15 dark:text-green-300";
    case "part_paid":
      return "bg-blue-100 text-blue-800 dark:bg-blue-500/15 dark:text-blue-300";
    case "issued":
      return "bg-yellow-100 text-yellow-800 dark:bg-yellow-500/15 dark:text-yellow-300";
    case "draft":
      return "bg-muted text-foreground";
    default:
      return "bg-muted text-muted-foreground";
  }
};

/**
 * Parses a money amount typed by a person: "150", "150.5", "1 250,00", "P 1,250.00".
 * Returns null unless it is a positive (or, with allowZero, non-negative) amount with
 * at most two decimals.
 */
export const parseAmount = (input: string, { allowZero = false } = {}): number | null => {
  let s = input.trim().replace(/^[A-Za-z]{1,3}\s*/, "").replace(/\s/g, "");
  if (!s) return null;
  // "1,250.00" uses comma thousands; "1250,50" uses a decimal comma.
  if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, "");
  else if (/^\d+,\d{1,2}$/.test(s)) s = s.replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n > 1_000_000) return null;
  if (n < 0 || (!allowZero && n === 0)) return null;
  return Math.round(n * 100) / 100;
};

/** Quantity for an invoice line: 0.01 to 10,000, two decimals. */
export const parseQuantity = (input: string): number | null => {
  const s = input.trim().replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 && n <= 10_000 ? n : null;
};

/** A tariff code: letters, digits, dot, dash or underscore, up to 20. */
export const isValidTariffCode = (code: string) => /^[A-Za-z0-9._-]{1,20}$/.test(code.trim());

/** Key that makes a retried click (double tap, flaky network) create one record, not two. */
export const newIdempotencyKey = () => crypto.randomUUID();

export interface PrintLine {
  code: string | null;
  description: string;
  icd10_code: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
}

export interface PrintPayment {
  id: string;
  receipt_number: string;
  method: string;
  amount: number;
  reference: string | null;
  received_at: string;
  voided: boolean;
}

export interface PrintCreditNote {
  credit_number: string;
  amount: number;
  reason: string;
  created_at: string;
}

/** What invoice_print_details returns. */
export interface InvoiceDetails {
  invoice_number: string | null;
  status: string;
  issued_at: string | null;
  created_at: string;
  amount: number;
  balance: number;
  currency: CurrencyCode | null;
  medical_aid_scheme: string | null;
  member_number: string | null;
  description: string | null;
  practice_name: string;
  practice_legal_name: string | null;
  practice_registration_no: string | null;
  country: string;
  timezone: string;
  site_name: string | null;
  site_address: string | null;
  site_phone: string | null;
  provider_name: string | null;
  patient_name: string;
  patient_id_type: NationalIdType | null;
  patient_id_number: string | null;
  patient_address: string | null;
  lines: PrintLine[];
  payments: PrintPayment[];
  credit_notes: PrintCreditNote[];
}

/** Totals of what was paid and credited, ignoring voided payments. */
export const settledTotals = (details: Pick<InvoiceDetails, "payments" | "credit_notes">) => {
  const paid = details.payments.filter((p) => !p.voided).reduce((sum, p) => sum + Number(p.amount), 0);
  const credited = details.credit_notes.reduce((sum, c) => sum + Number(c.amount), 0);
  return { paid: Math.round(paid * 100) / 100, credited: Math.round(credited * 100) / 100 };
};

export interface DailySummary {
  date: string;
  invoices_issued: number;
  invoiced_total: number;
  credited_total: number;
  payments_by_method: Partial<Record<PaymentMethod, number>>;
  voided_payments: number;
  sessions: {
    id: string;
    site_id: string;
    opened_at: string;
    closed_at: string | null;
    opening_float: number;
    expected_cash: number | null;
    counted_cash: number | null;
    variance: number | null;
    cashier: string | null;
  }[];
}

export interface SessionSummary {
  opening_float: number;
  by_method: Partial<Record<PaymentMethod, number>>;
  payments: number;
  expected_cash: number;
}

export const sumMethods = (byMethod: Partial<Record<string, number>>) =>
  Math.round(Object.values(byMethod).reduce<number>((sum, v) => sum + Number(v ?? 0), 0) * 100) / 100;
