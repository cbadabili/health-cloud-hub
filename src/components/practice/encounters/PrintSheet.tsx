import { useCallback, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { formatCalendarDate, formatDate, ID_TYPE_LABELS, type NationalIdType } from "@/lib/locale";
import { SEX_LABELS } from "@/lib/practice";
import type { Allergy, DiagnosisSummary, Prescription, PrintDetails } from "@/lib/encounters";

/**
 * Renders a print-only sheet into <body> and opens the browser's print dialog.
 * While it prints, everything else on the page is hidden (see index.css).
 */
export const usePrintSheet = () => {
  const [content, setContent] = useState<ReactNode>(null);

  useEffect(() => {
    if (!content) return;
    const done = () => {
      document.body.classList.remove("printing");
      setContent(null);
    };
    document.body.classList.add("printing");
    window.addEventListener("afterprint", done, { once: true });
    // Let React paint the sheet before the dialog opens.
    const timer = window.setTimeout(() => window.print(), 50);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("afterprint", done);
      document.body.classList.remove("printing");
    };
  }, [content]);

  const print = useCallback((node: ReactNode) => setContent(node), []);
  const sheet = content ? createPortal(<div className="print-sheet">{content}</div>, document.body) : null;
  return { print, sheet };
};

const COUNCIL_LABELS: Record<string, string> = { BHPC: "BHPC", HPCSA: "HPCSA" };

const Letterhead = ({ details }: { details: PrintDetails }) => (
  <header style={{ borderBottom: "2px solid #000", paddingBottom: 8, marginBottom: 16 }}>
    <h1 style={{ fontSize: 20, fontWeight: 700, margin: 0 }}>{details.practice_legal_name || details.practice_name}</h1>
    <p style={{ margin: "2px 0", fontSize: 12 }}>
      {[details.site_name, details.site_address, details.site_phone].filter(Boolean).join(" · ")}
    </p>
    {details.practice_registration_no && (
      <p style={{ margin: "2px 0", fontSize: 12 }}>Practice registration: {details.practice_registration_no}</p>
    )}
  </header>
);

const PatientBlock = ({ details }: { details: PrintDetails }) => (
  <table style={{ width: "100%", fontSize: 13, marginBottom: 16, borderCollapse: "collapse" }}>
    <tbody>
      <tr>
        <td style={{ padding: "2px 0", width: "30%" }}><strong>Patient</strong></td>
        <td>{details.patient_name}</td>
      </tr>
      <tr>
        <td style={{ padding: "2px 0" }}><strong>Date of birth</strong></td>
        <td>
          {details.patient_date_of_birth ? formatCalendarDate(details.patient_date_of_birth) : "Not recorded"}
          {details.patient_sex ? ` · ${SEX_LABELS[details.patient_sex] ?? details.patient_sex}` : ""}
        </td>
      </tr>
      {details.patient_id_number && (
        <tr>
          <td style={{ padding: "2px 0" }}><strong>ID</strong></td>
          <td>{ID_TYPE_LABELS[details.patient_id_type as NationalIdType] ?? "ID"} {details.patient_id_number}</td>
        </tr>
      )}
      <tr>
        <td style={{ padding: "2px 0" }}><strong>Date</strong></td>
        <td>{formatDate(new Date(), details.timezone)}</td>
      </tr>
    </tbody>
  </table>
);

const AllergyLine = ({ allergies }: { allergies: Allergy[] }) => {
  const active = allergies.filter((a) => a.status === "active");
  return (
    <p style={{ fontSize: 13, margin: "12px 0" }}>
      <strong>Allergies:</strong>{" "}
      {active.length === 0 ? "None recorded" : active.map((a) => `${a.substance}${a.severity === "severe" ? " (severe)" : ""}`).join(", ")}
    </p>
  );
};

const SignatureBlock = ({ details }: { details: PrintDetails }) => (
  <footer style={{ marginTop: 48, fontSize: 13 }}>
    <p style={{ margin: 0 }}>Signature: ____________________________</p>
    <p style={{ margin: "6px 0 0" }}>{details.provider_name}</p>
    {details.provider_registration_number && (
      <p style={{ margin: "2px 0 0" }}>
        {COUNCIL_LABELS[details.provider_council ?? ""] ?? "Registration"} no. {details.provider_registration_number}
      </p>
    )}
  </footer>
);

export const PrescriptionPrint = ({
  details,
  prescriptions,
  allergies,
}: {
  details: PrintDetails;
  prescriptions: Prescription[];
  allergies: Allergy[];
}) => (
  <article style={{ fontFamily: "Arial, sans-serif" }}>
    <Letterhead details={details} />
    <h2 style={{ fontSize: 18, margin: "0 0 12px" }}>Prescription</h2>
    <PatientBlock details={details} />
    <AllergyLine allergies={allergies} />
    <ol style={{ fontSize: 14, paddingLeft: 20 }}>
      {prescriptions.map((rx) => (
        <li key={rx.id} style={{ marginBottom: 10 }}>
          <strong>{rx.medication_name}</strong> {rx.dosage}
          <br />
          {rx.frequency} for {rx.duration}
          {rx.instructions && (
            <>
              <br />
              <em>{rx.instructions}</em>
            </>
          )}
        </li>
      ))}
    </ol>
    <SignatureBlock details={details} />
  </article>
);

export const ReferralPrint = ({
  details,
  to,
  body,
  diagnoses,
  prescriptions,
  allergies,
}: {
  details: PrintDetails;
  to: string;
  body: string;
  diagnoses: DiagnosisSummary[];
  prescriptions: Prescription[];
  allergies: Allergy[];
}) => (
  <article style={{ fontFamily: "Arial, sans-serif" }}>
    <Letterhead details={details} />
    <h2 style={{ fontSize: 18, margin: "0 0 12px" }}>Referral letter</h2>
    <p style={{ fontSize: 14, margin: "0 0 12px" }}><strong>To:</strong> {to}</p>
    <PatientBlock details={details} />
    <p style={{ fontSize: 14, whiteSpace: "pre-wrap" }}>{body}</p>
    {diagnoses.length > 0 && (
      <p style={{ fontSize: 13 }}>
        <strong>Diagnoses:</strong> {diagnoses.map((d) => `${d.code} ${d.description}${d.is_primary ? " (primary)" : ""}`).join("; ")}
      </p>
    )}
    <p style={{ fontSize: 13 }}>
      <strong>Current medication from this visit:</strong>{" "}
      {prescriptions.filter((rx) => rx.status === "active").map((rx) => `${rx.medication_name} ${rx.dosage}, ${rx.frequency}`).join("; ") || "None"}
    </p>
    <AllergyLine allergies={allergies} />
    <p style={{ fontSize: 14, marginTop: 24 }}>Kind regards,</p>
    <SignatureBlock details={details} />
  </article>
);
