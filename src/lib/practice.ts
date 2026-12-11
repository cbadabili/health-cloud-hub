import type { PracticeRole } from "@/hooks/usePractice";

export const ROLE_LABELS: Record<PracticeRole, string> = {
  owner: "Owner",
  manager: "Practice manager",
  receptionist: "Receptionist",
  nurse: "Nurse",
  clinician: "Clinician",
  biller: "Biller",
};

export const ROLE_DESCRIPTIONS: Record<PracticeRole, string> = {
  owner: "Full control, including other owners",
  manager: "Runs the practice: staff, sites, settings, audit log",
  receptionist: "Registers patients and manages the diary",
  nurse: "Registers and updates patients",
  clinician: "Sees patients and writes notes and prescriptions",
  biller: "Invoices and payments",
};

/** Roles that can register and update patient details. */
export const FRONT_DESK_ROLES: PracticeRole[] = ["owner", "manager", "receptionist", "nurse", "clinician"];

/** Friendly text for the error codes raised by the practice functions. */
export const practiceErrorMessage = (error: { message?: string } | null, fallback = "Something went wrong. Please try again.") => {
  const m = error?.message ?? "";
  const map: [string, string][] = [
    ["INVITATION_NOT_FOUND", "This invitation link isn't valid. Ask your practice for a new one."],
    ["INVITATION_ALREADY_USED", "This invitation has already been used."],
    ["INVITATION_EXPIRED", "This invitation has expired. Ask your practice to send a new one."],
    ["INVITATION_EMAIL_MISMATCH", "This invitation was sent to a different email address. Sign in with that address instead."],
    ["ONLY_OWNERS_CAN_INVITE_OWNERS", "Only an owner can invite another owner."],
    ["ONLY_OWNERS_CAN_REMOVE_OWNERS", "Only an owner can remove another owner."],
    ["LAST_OWNER", "A practice needs at least one owner. Add another owner first."],
    ["INVALID_EMAIL", "Please enter a valid email address."],
    ["INVALID_NAME", "Please enter a name."],
    ["INVALID_SITES", "Choose at least one site, or allow all sites."],
    ["ALREADY_MERGED", "One of these records has already been merged."],
    ["INVALID_PATIENTS", "Choose two different patient records."],
    ["REASON_REQUIRED", "Please enter the required reason."],
    ["SLOT_TAKEN", "That provider already has an appointment during this time. Choose another time."],
    ["ROOM_TAKEN", "That room is already in use during this time. Choose another room or time."],
    ["OUTSIDE_AVAILABILITY", "That time is outside the provider's availability."],
    ["INVALID_STATUS_TRANSITION", "That appointment can no longer move to this status."],
    ["ONLY_BOOKED_APPOINTMENTS", "Only booked appointments can be rescheduled."],
    ["INVALID_DURATION", "Choose an appointment length from 5 minutes to 8 hours."],
    ["TIME_IN_PAST", "Choose a time that has not passed."],
    ["TOO_FAR_AHEAD", "Appointments can be booked up to a year ahead."],
    ["INVALID_REASON", "Enter a visit reason between 3 and 1,000 characters."],
    ["INVALID_APPOINTMENT_TYPE", "Choose a valid appointment type."],
    ["INVALID_RANGE", "Choose a valid date range of 31 days or less."],
    ["ROOM_NOT_FOUND", "That room is no longer available."],
    ["INVALID_ROOM", "Choose a room at the selected site."],
    ["DOCTOR_NOT_AVAILABLE", "That provider is not available for booking."],
    ["VISIT_NOT_IN_ROOM", "Check the patient in before starting the consultation."],
    ["ENCOUNTER_EXISTS", "A consultation has already been started for this visit."],
    ["ENCOUNTER_NOT_SIGNED", "Edit the consultation directly; amendments are for signed consultations."],
    ["ENCOUNTER_SIGNED", "This consultation is signed and can no longer be changed. Add an amendment instead."],
    ["NOTE_REQUIRED", "Write and save a clinical note before signing."],
    ["USE_SIGN_ENCOUNTER", "Use Sign consultation to sign."],
    ["USE_AMEND_ENCOUNTER", "Use Add amendment to change a signed consultation."],
    ["DELETE_NOT_ALLOWED", "Clinical records can't be deleted. Mark them inactive or add an amendment instead."],
    ["uq_encounter_primary_diagnosis", "There is already a primary diagnosis. Make it secondary first."],
    ["encounter_diagnoses_encounter_id_code_key", "That diagnosis has already been added."],
    ["encounter_vitals", "Those measurements are outside the possible range."],
    ["INVOICE_EMPTY", "Add at least one line before issuing the invoice."],
    ["INVOICE_NOT_PAYABLE", "This invoice isn't open for payment. Only issued, unpaid invoices can be paid or credited."],
    ["INVOICE_LOCKED", "This invoice has been issued and can't be changed. Use a credit note instead."],
    ["INVALID_METHOD", "Choose how the patient paid."],
    ["INVALID_AMOUNT", "Enter an amount greater than zero, with at most two decimals."],
    ["AMOUNT_EXCEEDS_BALANCE", "That is more than the amount still owed on this invoice."],
    ["CASHIER_SESSION_REQUIRED", "Open your cash drawer (Billing → Cashier) before taking a cash payment."],
    ["ALREADY_VOIDED", "This payment has already been voided."],
    ["SESSION_CLOSED", "That cash drawer has been closed. Ask a manager to correct it with a credit note."],
    ["INVALID_ENCOUNTER", "That consultation belongs to a different patient."],
    ["tariff_items_practice_id_code_key", "A price with that code already exists."],
    ["tariff_items_code_check", "Use a code of up to 20 letters, digits, dots or dashes."],
    ["invoice_lines_icd10_code_fkey", "That ICD-10 code isn't in the practice's code list."],
    ["uq_cashier_one_open", "You already have an open cash drawer at this site."],
    ["CROSS_PRACTICE_REFERENCE", "Those records belong to different practices."],
    ["NOT_ALLOWED", "Your role doesn't allow this."],
    ["NOT_SIGNED_IN", "Please sign in again."],
    ["patients_phone_e164_check", "That phone number isn't valid."],
    ["duplicate key", "That already exists."],
  ];
  return map.find(([code]) => m.includes(code))?.[1] ?? fallback;
};

export const SEX_LABELS: Record<string, string> = {
  female: "Female",
  male: "Male",
  other: "Other",
  unknown: "Not recorded",
};
