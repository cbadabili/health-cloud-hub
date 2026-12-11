import { formatDate, formatDateTime, formatMoney, ID_TYPE_LABELS, type CurrencyCode } from "@/lib/locale";
import { methodLabel, settledTotals, statusLabel, type InvoiceDetails, type PrintPayment } from "@/lib/billing";

const cell = { padding: "4px 6px", borderBottom: "1px solid #ccc", textAlign: "left" as const, verticalAlign: "top" as const };
const num = { ...cell, textAlign: "right" as const, whiteSpace: "nowrap" as const };

const Letterhead = ({ d, title, number }: { d: InvoiceDetails; title: string; number: string | null }) => (
  <header style={{ display: "flex", justifyContent: "space-between", gap: 16, borderBottom: "2px solid #000", paddingBottom: 8, marginBottom: 16 }}>
    <div>
      <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>{d.practice_legal_name || d.practice_name}</h1>
      <p style={{ margin: "2px 0", fontSize: 12 }}>{[d.site_name, d.site_address, d.site_phone].filter(Boolean).join(" · ")}</p>
      {d.practice_registration_no && <p style={{ margin: "2px 0", fontSize: 12 }}>Practice registration: {d.practice_registration_no}</p>}
    </div>
    <div style={{ textAlign: "right" }}>
      <h2 style={{ fontSize: 18, fontWeight: 700, margin: 0 }}>{title}</h2>
      {number && <p style={{ margin: "2px 0", fontSize: 13 }}>{number}</p>}
    </div>
  </header>
);

const PatientBlock = ({ d }: { d: InvoiceDetails }) => (
  <table style={{ width: "100%", fontSize: 13, marginBottom: 16, borderCollapse: "collapse" }}>
    <tbody>
      <tr><td style={{ width: "30%", padding: "2px 0" }}><strong>Patient</strong></td><td>{d.patient_name}</td></tr>
      {d.patient_id_number && (
        <tr><td style={{ padding: "2px 0" }}><strong>ID</strong></td><td>{(d.patient_id_type && ID_TYPE_LABELS[d.patient_id_type]) || "ID"} {d.patient_id_number}</td></tr>
      )}
      {d.patient_address && <tr><td style={{ padding: "2px 0" }}><strong>Address</strong></td><td>{d.patient_address}</td></tr>}
      {d.medical_aid_scheme && (
        <tr><td style={{ padding: "2px 0" }}><strong>Medical aid</strong></td><td>{d.medical_aid_scheme}{d.member_number ? ` · member ${d.member_number}` : ""}</td></tr>
      )}
      {d.provider_name && <tr><td style={{ padding: "2px 0" }}><strong>Seen by</strong></td><td>{d.provider_name}</td></tr>}
    </tbody>
  </table>
);

/** A printable tax-invoice style document. Drafts print with a clear DRAFT mark. */
export const InvoicePrint = ({ details: d }: { details: InvoiceDetails }) => {
  const currency: CurrencyCode = d.currency ?? "BWP";
  const { paid, credited } = settledTotals(d);
  const isDraft = d.status === "draft";
  return (
    <article style={{ fontSize: 13 }}>
      <Letterhead d={d} title={isDraft ? "DRAFT INVOICE" : "INVOICE"} number={d.invoice_number} />
      <p style={{ margin: "0 0 12px" }}>
        Date: {formatDate(d.issued_at ?? d.created_at, d.timezone)} · Status: {statusLabel(d.status)}
      </p>
      <PatientBlock d={d} />
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 12 }}>
        <thead>
          <tr>
            <th style={cell}>Code</th>
            <th style={cell}>Description</th>
            <th style={cell}>ICD-10</th>
            <th style={num}>Qty</th>
            <th style={num}>Unit price</th>
            <th style={num}>Amount</th>
          </tr>
        </thead>
        <tbody>
          {d.lines.map((l, i) => (
            <tr key={i}>
              <td style={cell}>{l.code ?? ""}</td>
              <td style={cell}>{l.description}</td>
              <td style={cell}>{l.icd10_code ?? ""}</td>
              <td style={num}>{Number(l.quantity)}</td>
              <td style={num}>{formatMoney(l.unit_price, currency)}</td>
              <td style={num}>{formatMoney(l.line_total, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table style={{ marginLeft: "auto", borderCollapse: "collapse", minWidth: 260 }}>
        <tbody>
          <tr><td style={cell}><strong>Total</strong></td><td style={num}><strong>{formatMoney(d.amount, currency)}</strong></td></tr>
          {paid > 0 && <tr><td style={cell}>Paid</td><td style={num}>{formatMoney(paid, currency)}</td></tr>}
          {credited > 0 && <tr><td style={cell}>Credited</td><td style={num}>{formatMoney(credited, currency)}</td></tr>}
          {!isDraft && <tr><td style={cell}><strong>Balance due</strong></td><td style={num}><strong>{formatMoney(d.balance, currency)}</strong></td></tr>}
        </tbody>
      </table>
      {d.credit_notes.length > 0 && (
        <section style={{ marginTop: 16 }}>
          <h3 style={{ fontSize: 14, fontWeight: 700 }}>Credit notes</h3>
          {d.credit_notes.map((c) => (
            <p key={c.credit_number} style={{ margin: "2px 0" }}>
              {c.credit_number} · {formatDate(c.created_at, d.timezone)} · {formatMoney(c.amount, currency)} · {c.reason}
            </p>
          ))}
        </section>
      )}
      {d.description && <p style={{ marginTop: 16 }}>{d.description}</p>}
    </article>
  );
};

/** A receipt for one payment. */
export const ReceiptPrint = ({ details: d, payment }: { details: InvoiceDetails; payment: PrintPayment }) => {
  const currency: CurrencyCode = d.currency ?? "BWP";
  return (
    <article style={{ fontSize: 13 }}>
      <Letterhead d={d} title={payment.voided ? "RECEIPT (VOIDED)" : "RECEIPT"} number={payment.receipt_number} />
      <PatientBlock d={d} />
      <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 12 }}>
        <tbody>
          <tr><td style={cell}><strong>Received</strong></td><td style={num}>{formatDateTime(payment.received_at, d.timezone)}</td></tr>
          <tr><td style={cell}><strong>For invoice</strong></td><td style={num}>{d.invoice_number}</td></tr>
          <tr><td style={cell}><strong>Method</strong></td><td style={num}>{methodLabel(payment.method)}{payment.reference ? ` · ${payment.reference}` : ""}</td></tr>
          <tr><td style={cell}><strong>Amount received</strong></td><td style={num}><strong>{formatMoney(payment.amount, currency)}</strong></td></tr>
          <tr><td style={cell}>Invoice total</td><td style={num}>{formatMoney(d.amount, currency)}</td></tr>
          <tr><td style={cell}>Balance still due</td><td style={num}>{formatMoney(d.balance, currency)}</td></tr>
        </tbody>
      </table>
      <p style={{ marginTop: 24 }}>Thank you.</p>
    </article>
  );
};
