export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instanciate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          appointment_date: string
          appointment_type: string
          booked_by: string | null
          cancelled_reason: string | null
          checked_in_at: string | null
          completed_at: string | null
          created_at: string
          ends_at: string
          id: string
          in_room_at: string | null
          notes: string | null
          patient_id: string
          practice_id: string
          provider_id: string
          reason_for_visit: string | null
          room_id: string | null
          site_id: string
          status: string
          updated_at: string
        }
        Insert: {
          appointment_date: string
          appointment_type: string
          booked_by?: string | null
          cancelled_reason?: string | null
          checked_in_at?: string | null
          completed_at?: string | null
          created_at?: string
          ends_at: string
          id?: string
          in_room_at?: string | null
          notes?: string | null
          patient_id: string
          practice_id: string
          provider_id: string
          reason_for_visit?: string | null
          room_id?: string | null
          site_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          appointment_date?: string
          appointment_type?: string
          booked_by?: string | null
          cancelled_reason?: string | null
          checked_in_at?: string | null
          completed_at?: string | null
          created_at?: string
          ends_at?: string
          id?: string
          in_room_at?: string | null
          notes?: string | null
          patient_id?: string
          practice_id?: string
          provider_id?: string
          reason_for_visit?: string | null
          room_id?: string | null
          site_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      availability_exceptions: {
        Row: {
          created_at: string
          date: string
          end_time: string | null
          id: string
          practice_id: string
          provider_id: string
          reason: string
          start_time: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          date: string
          end_time?: string | null
          id?: string
          practice_id: string
          provider_id: string
          reason: string
          start_time?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          date?: string
          end_time?: string | null
          id?: string
          practice_id?: string
          provider_id?: string
          reason?: string
          start_time?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      audit_events: {
        Row: {
          action: string
          actor_user_id: string | null
          id: number
          metadata: Json
          occurred_at: string
          outcome: string
          practice_id: string | null
          target_id: string | null
          target_table: string | null
          tenant_id: string | null
        }
        Insert: {
          action: string
          actor_user_id?: string | null
          id?: number
          metadata?: Json
          occurred_at?: string
          outcome?: string
          practice_id?: string | null
          target_id?: string | null
          target_table?: string | null
          tenant_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          id?: number
          metadata?: Json
          occurred_at?: string
          outcome?: string
          practice_id?: string | null
          target_id?: string | null
          target_table?: string | null
          tenant_id?: string | null
        }
        Relationships: []
      }
      doctor_profiles: {
        Row: {
          available_hours: Json | null
          consultation_fee: number | null
          created_at: string
          experience_years: number | null
          id: string
          license_number: string | null
          qualifications: string | null
          specialization: string | null
          telehealth_enabled: boolean | null
          updated_at: string
          user_id: string
        }
        Insert: {
          available_hours?: Json | null
          consultation_fee?: number | null
          created_at?: string
          experience_years?: number | null
          id?: string
          license_number?: string | null
          qualifications?: string | null
          specialization?: string | null
          telehealth_enabled?: boolean | null
          updated_at?: string
          user_id: string
        }
        Update: {
          available_hours?: Json | null
          consultation_fee?: number | null
          created_at?: string
          experience_years?: number | null
          id?: string
          license_number?: string | null
          qualifications?: string | null
          specialization?: string | null
          telehealth_enabled?: boolean | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      doctor_verifications: {
        Row: {
          certificate_path: string | null
          council: Database["public"]["Enums"]["registration_council"] | null
          created_at: string
          doctor_id: string
          registration_number: string | null
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database["public"]["Enums"]["verification_status"]
          submitted_at: string | null
          updated_at: string
        }
        Insert: {
          certificate_path?: string | null
          council?: Database["public"]["Enums"]["registration_council"] | null
          created_at?: string
          doctor_id: string
          registration_number?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          certificate_path?: string | null
          council?: Database["public"]["Enums"]["registration_council"] | null
          created_at?: string
          doctor_id?: string
          registration_number?: string | null
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      encounter_diagnoses: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          encounter_id: string
          id: string
          is_primary: boolean
          note: string | null
          practice_id: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          encounter_id: string
          id?: string
          is_primary?: boolean
          note?: string | null
          practice_id: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          encounter_id?: string
          id?: string
          is_primary?: boolean
          note?: string | null
          practice_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      encounter_notes: {
        Row: {
          author_id: string
          body: string
          created_at: string
          encounter_id: string
          id: string
          kind: string
          practice_id: string
          signed_at: string | null
          updated_at: string
        }
        Insert: {
          author_id: string
          body: string
          created_at?: string
          encounter_id: string
          id?: string
          kind?: string
          practice_id: string
          signed_at?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          body?: string
          created_at?: string
          encounter_id?: string
          id?: string
          kind?: string
          practice_id?: string
          signed_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      encounter_vitals: {
        Row: {
          created_at: string
          diastolic: number | null
          encounter_id: string
          glucose_mmol: number | null
          height_cm: number | null
          id: string
          practice_id: string
          pulse: number | null
          recorded_at: string
          recorded_by: string | null
          respiratory_rate: number | null
          spo2: number | null
          systolic: number | null
          temperature_c: number | null
          updated_at: string
          weight_kg: number | null
        }
        Insert: {
          created_at?: string
          diastolic?: number | null
          encounter_id: string
          glucose_mmol?: number | null
          height_cm?: number | null
          id?: string
          practice_id: string
          pulse?: number | null
          recorded_at?: string
          recorded_by?: string | null
          respiratory_rate?: number | null
          spo2?: number | null
          systolic?: number | null
          temperature_c?: number | null
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          created_at?: string
          diastolic?: number | null
          encounter_id?: string
          glucose_mmol?: number | null
          height_cm?: number | null
          id?: string
          practice_id?: string
          pulse?: number | null
          recorded_at?: string
          recorded_by?: string | null
          respiratory_rate?: number | null
          spo2?: number | null
          systolic?: number | null
          temperature_c?: number | null
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      encounters: {
        Row: {
          appointment_id: string | null
          created_at: string
          id: string
          opened_at: string
          opened_by: string | null
          patient_id: string
          practice_id: string
          provider_id: string
          reason: string | null
          signed_at: string | null
          signed_by: string | null
          site_id: string
          status: string
          treatment_plan: string | null
          updated_at: string
        }
        Insert: {
          appointment_id?: string | null
          created_at?: string
          id?: string
          opened_at?: string
          opened_by?: string | null
          patient_id: string
          practice_id: string
          provider_id: string
          reason?: string | null
          signed_at?: string | null
          signed_by?: string | null
          site_id: string
          status?: string
          treatment_plan?: string | null
          updated_at?: string
        }
        Update: {
          appointment_id?: string | null
          created_at?: string
          id?: string
          opened_at?: string
          opened_by?: string | null
          patient_id?: string
          practice_id?: string
          provider_id?: string
          reason?: string | null
          signed_at?: string | null
          signed_by?: string | null
          site_id?: string
          status?: string
          treatment_plan?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      icd10_codes: {
        Row: {
          code: string
          description: string
          updated_at: string
        }
        Insert: {
          code: string
          description: string
          updated_at?: string
        }
        Update: {
          code?: string
          description?: string
          updated_at?: string
        }
        Relationships: []
      }
      patient_allergies: {
        Row: {
          created_at: string
          id: string
          patient_id: string
          practice_id: string
          reaction: string | null
          recorded_at: string
          recorded_by: string | null
          severity: string
          status: string
          substance: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          patient_id: string
          practice_id: string
          reaction?: string | null
          recorded_at?: string
          recorded_by?: string | null
          severity?: string
          status?: string
          substance: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          patient_id?: string
          practice_id?: string
          reaction?: string | null
          recorded_at?: string
          recorded_by?: string | null
          severity?: string
          status?: string
          substance?: string
          updated_at?: string
        }
        Relationships: []
      }
      patient_documents: {
        Row: {
          content_type: string
          created_at: string
          encounter_id: string | null
          file_name: string
          id: string
          patient_id: string
          practice_id: string
          size_bytes: number
          storage_path: string
          title: string | null
          updated_at: string
          uploaded_by: string | null
        }
        Insert: {
          content_type: string
          created_at?: string
          encounter_id?: string | null
          file_name: string
          id?: string
          patient_id: string
          practice_id: string
          size_bytes: number
          storage_path: string
          title?: string | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Update: {
          content_type?: string
          created_at?: string
          encounter_id?: string | null
          file_name?: string
          id?: string
          patient_id?: string
          practice_id?: string
          size_bytes?: number
          storage_path?: string
          title?: string | null
          updated_at?: string
          uploaded_by?: string | null
        }
        Relationships: []
      }
      invoices: {
        Row: {
          amount: number
          appointment_id: string | null
          cancelled_reason: string | null
          created_at: string
          created_by: string | null
          currency: Database["public"]["Enums"]["currency_code"] | null
          description: string | null
          due_date: string | null
          encounter_id: string | null
          id: string
          idempotency_key: string | null
          invoice_number: string | null
          issued_at: string | null
          issued_by: string | null
          medical_aid_scheme: string | null
          member_number: string | null
          paid_date: string | null
          patient_id: string
          practice_id: string
          provider_id: string | null
          site_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          amount?: number
          appointment_id?: string | null
          cancelled_reason?: string | null
          created_at?: string
          created_by?: string | null
          currency?: Database["public"]["Enums"]["currency_code"] | null
          description?: string | null
          due_date?: string | null
          encounter_id?: string | null
          id?: string
          idempotency_key?: string | null
          invoice_number?: string | null
          issued_at?: string | null
          issued_by?: string | null
          medical_aid_scheme?: string | null
          member_number?: string | null
          paid_date?: string | null
          patient_id: string
          practice_id: string
          provider_id?: string | null
          site_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          amount?: number
          appointment_id?: string | null
          cancelled_reason?: string | null
          created_at?: string
          created_by?: string | null
          currency?: Database["public"]["Enums"]["currency_code"] | null
          description?: string | null
          due_date?: string | null
          encounter_id?: string | null
          id?: string
          idempotency_key?: string | null
          invoice_number?: string | null
          issued_at?: string | null
          issued_by?: string | null
          medical_aid_scheme?: string | null
          member_number?: string | null
          paid_date?: string | null
          patient_id?: string
          practice_id?: string
          provider_id?: string | null
          site_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      cashier_sessions: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          counted_cash: number | null
          created_at: string
          expected_cash: number | null
          id: string
          notes: string | null
          opened_at: string
          opened_by: string
          opening_float: number
          practice_id: string
          site_id: string
          updated_at: string
          variance: number | null
        }
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          counted_cash?: number | null
          created_at?: string
          expected_cash?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by: string
          opening_float?: number
          practice_id: string
          site_id: string
          updated_at?: string
          variance?: number | null
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          counted_cash?: number | null
          created_at?: string
          expected_cash?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string
          opening_float?: number
          practice_id?: string
          site_id?: string
          updated_at?: string
          variance?: number | null
        }
        Relationships: []
      }
      credit_notes: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          credit_number: string
          id: string
          invoice_id: string
          practice_id: string
          reason: string
          updated_at: string
        }
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          credit_number: string
          id?: string
          invoice_id: string
          practice_id: string
          reason: string
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          credit_number?: string
          id?: string
          invoice_id?: string
          practice_id?: string
          reason?: string
          updated_at?: string
        }
        Relationships: []
      }
      invoice_lines: {
        Row: {
          code: string | null
          created_at: string
          description: string
          icd10_code: string | null
          id: string
          invoice_id: string
          line_total: number
          practice_id: string
          quantity: number
          tariff_item_id: string | null
          unit_price: number
          updated_at: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          description: string
          icd10_code?: string | null
          id?: string
          invoice_id: string
          line_total?: number
          practice_id: string
          quantity?: number
          tariff_item_id?: string | null
          unit_price: number
          updated_at?: string
        }
        Update: {
          code?: string | null
          created_at?: string
          description?: string
          icd10_code?: string | null
          id?: string
          invoice_id?: string
          line_total?: number
          practice_id?: string
          quantity?: number
          tariff_item_id?: string | null
          unit_price?: number
          updated_at?: string
        }
        Relationships: []
      }
      medical_records: {
        Row: {
          appointment_id: string | null
          consultation_notes: string | null
          created_at: string
          diagnosis: string | null
          id: string
          patient_id: string
          practice_id: string
          provider_id: string
          site_id: string | null
          treatment_plan: string | null
          updated_at: string
          vital_signs: Json | null
        }
        Insert: {
          appointment_id?: string | null
          consultation_notes?: string | null
          created_at?: string
          diagnosis?: string | null
          id?: string
          patient_id: string
          practice_id: string
          provider_id: string
          site_id?: string | null
          treatment_plan?: string | null
          updated_at?: string
          vital_signs?: Json | null
        }
        Update: {
          appointment_id?: string | null
          consultation_notes?: string | null
          created_at?: string
          diagnosis?: string | null
          id?: string
          patient_id?: string
          practice_id?: string
          provider_id?: string
          site_id?: string | null
          treatment_plan?: string | null
          updated_at?: string
          vital_signs?: Json | null
        }
        Relationships: []
      }
      membership_sites: {
        Row: {
          membership_id: string
          practice_id: string
          site_id: string
        }
        Insert: {
          membership_id: string
          practice_id: string
          site_id: string
        }
        Update: {
          membership_id?: string
          practice_id?: string
          site_id?: string
        }
        Relationships: []
      }
      patient_contacts: {
        Row: {
          created_at: string
          email: string | null
          id: string
          is_authorized_rep: boolean
          is_responsible_party: boolean
          name: string
          patient_id: string
          phone_e164: string | null
          practice_id: string
          relationship: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email?: string | null
          id?: string
          is_authorized_rep?: boolean
          is_responsible_party?: boolean
          name: string
          patient_id: string
          phone_e164?: string | null
          practice_id: string
          relationship: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          is_authorized_rep?: boolean
          is_responsible_party?: boolean
          name?: string
          patient_id?: string
          phone_e164?: string | null
          practice_id?: string
          relationship?: string
          updated_at?: string
        }
        Relationships: []
      }
      patient_portal_links: {
        Row: {
          created_at: string
          id: string
          patient_id: string
          practice_id: string
          status: Database["public"]["Enums"]["portal_link_status"]
          updated_at: string
          user_id: string
          verified_at: string | null
          verified_by: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          patient_id: string
          practice_id: string
          status?: Database["public"]["Enums"]["portal_link_status"]
          updated_at?: string
          user_id: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          patient_id?: string
          practice_id?: string
          status?: Database["public"]["Enums"]["portal_link_status"]
          updated_at?: string
          user_id?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: []
      }
      patient_profiles: {
        Row: {
          allergies: string | null
          blood_type: string | null
          created_at: string
          current_medications: string | null
          date_of_birth: string | null
          emergency_contact_name: string | null
          emergency_contact_phone: string | null
          gender: string | null
          id: string
          insurance_policy_number: string | null
          insurance_provider: string | null
          medical_history: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          allergies?: string | null
          blood_type?: string | null
          created_at?: string
          current_medications?: string | null
          date_of_birth?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          gender?: string | null
          id?: string
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          medical_history?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          allergies?: string | null
          blood_type?: string | null
          created_at?: string
          current_medications?: string | null
          date_of_birth?: string | null
          emergency_contact_name?: string | null
          emergency_contact_phone?: string | null
          gender?: string | null
          id?: string
          insurance_policy_number?: string | null
          insurance_provider?: string | null
          medical_history?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      patients: {
        Row: {
          address: string | null
          created_at: string
          created_by: string | null
          date_of_birth: string | null
          email: string | null
          first_name: string
          id: string
          id_number: string | null
          id_type: Database["public"]["Enums"]["national_id_type"]
          last_name: string
          merged_into: string | null
          phone_e164: string | null
          practice_id: string
          preferred_language: string
          sex: string | null
          source: Database["public"]["Enums"]["patient_source"]
          status: Database["public"]["Enums"]["patient_status"]
          updated_at: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          email?: string | null
          first_name: string
          id?: string
          id_number?: string | null
          id_type?: Database["public"]["Enums"]["national_id_type"]
          last_name: string
          merged_into?: string | null
          phone_e164?: string | null
          practice_id: string
          preferred_language?: string
          sex?: string | null
          source?: Database["public"]["Enums"]["patient_source"]
          status?: Database["public"]["Enums"]["patient_status"]
          updated_at?: string
        }
        Update: {
          address?: string | null
          created_at?: string
          created_by?: string | null
          date_of_birth?: string | null
          email?: string | null
          first_name?: string
          id?: string
          id_number?: string | null
          id_type?: Database["public"]["Enums"]["national_id_type"]
          last_name?: string
          merged_into?: string | null
          phone_e164?: string | null
          practice_id?: string
          preferred_language?: string
          sex?: string | null
          source?: Database["public"]["Enums"]["patient_source"]
          status?: Database["public"]["Enums"]["patient_status"]
          updated_at?: string
        }
        Relationships: []
      }
      practices: {
        Row: {
          country: Database["public"]["Enums"]["country_code"]
          created_at: string
          created_by: string | null
          currency: Database["public"]["Enums"]["currency_code"]
          id: string
          legal_name: string | null
          name: string
          registration_no: string | null
          require_mfa: boolean
          tenant_id: string
          timezone: string
          updated_at: string
        }
        Insert: {
          country: Database["public"]["Enums"]["country_code"]
          created_at?: string
          created_by?: string | null
          currency: Database["public"]["Enums"]["currency_code"]
          id?: string
          legal_name?: string | null
          name: string
          registration_no?: string | null
          require_mfa?: boolean
          tenant_id: string
          timezone: string
          updated_at?: string
        }
        Update: {
          country?: Database["public"]["Enums"]["country_code"]
          created_at?: string
          created_by?: string | null
          currency?: Database["public"]["Enums"]["currency_code"]
          id?: string
          legal_name?: string | null
          name?: string
          registration_no?: string | null
          require_mfa?: boolean
          tenant_id?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      prescriptions: {
        Row: {
          created_at: string
          dosage: string
          duration: string
          encounter_id: string | null
          frequency: string
          id: string
          instructions: string | null
          medical_record_id: string | null
          medication_name: string
          patient_id: string
          practice_id: string
          provider_id: string
          site_id: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          dosage: string
          duration: string
          encounter_id?: string | null
          frequency: string
          id?: string
          instructions?: string | null
          medical_record_id?: string | null
          medication_name: string
          patient_id: string
          practice_id: string
          provider_id: string
          site_id?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          dosage?: string
          duration?: string
          encounter_id?: string | null
          frequency?: string
          id?: string
          instructions?: string | null
          medical_record_id?: string | null
          medication_name?: string
          patient_id?: string
          practice_id?: string
          provider_id?: string
          site_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount: number
          cashier_session_id: string | null
          created_at: string
          id: string
          idempotency_key: string | null
          invoice_id: string
          method: string
          practice_id: string
          receipt_number: string
          received_at: string
          received_by: string | null
          reference: string | null
          updated_at: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        Insert: {
          amount: number
          cashier_session_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string | null
          invoice_id: string
          method: string
          practice_id: string
          receipt_number: string
          received_at?: string
          received_by?: string | null
          reference?: string | null
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          cashier_session_id?: string | null
          created_at?: string
          id?: string
          idempotency_key?: string | null
          invoice_id?: string
          method?: string
          practice_id?: string
          receipt_number?: string
          received_at?: string
          received_by?: string | null
          reference?: string | null
          updated_at?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: []
      }
      tariff_items: {
        Row: {
          active: boolean
          code: string
          created_at: string
          description: string
          id: string
          practice_id: string
          unit_price: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          description: string
          id?: string
          practice_id: string
          unit_price: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          description?: string
          id?: string
          practice_id?: string
          unit_price?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          address: string | null
          created_at: string
          email: string
          first_name: string | null
          id: string
          last_name: string | null
          phone: string | null
          profile_photo_url: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          address?: string | null
          created_at?: string
          email: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          phone?: string | null
          profile_photo_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address?: string | null
          created_at?: string
          email?: string
          first_name?: string | null
          id?: string
          last_name?: string | null
          phone?: string | null
          profile_photo_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      providers: {
        Row: {
          active: boolean
          created_at: string
          display_name: string
          id: string
          membership_id: string
          practice_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          display_name: string
          id?: string
          membership_id: string
          practice_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          display_name?: string
          id?: string
          membership_id?: string
          practice_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      provider_availability: {
        Row: {
          created_at: string
          end_time: string
          id: string
          practice_id: string
          provider_id: string
          site_id: string
          start_time: string
          updated_at: string
          weekday: number
        }
        Insert: {
          created_at?: string
          end_time: string
          id?: string
          practice_id: string
          provider_id: string
          site_id: string
          start_time: string
          updated_at?: string
          weekday: number
        }
        Update: {
          created_at?: string
          end_time?: string
          id?: string
          practice_id?: string
          provider_id?: string
          site_id?: string
          start_time?: string
          updated_at?: string
          weekday?: number
        }
        Relationships: []
      }
      rooms: {
        Row: {
          active: boolean
          created_at: string
          exclusive: boolean
          id: string
          name: string
          practice_id: string
          site_id: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          exclusive?: boolean
          id?: string
          name: string
          practice_id: string
          site_id: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          exclusive?: boolean
          id?: string
          name?: string
          practice_id?: string
          site_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      sites: {
        Row: {
          active: boolean
          address: string | null
          created_at: string
          id: string
          name: string
          phone_e164: string | null
          practice_id: string
          timezone: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          address?: string | null
          created_at?: string
          id?: string
          name: string
          phone_e164?: string | null
          practice_id: string
          timezone: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          created_at?: string
          id?: string
          name?: string
          phone_e164?: string | null
          practice_id?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      staff_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          all_sites: boolean
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          practice_id: string
          revoked_at: string | null
          role: Database["public"]["Enums"]["practice_role"]
          site_ids: string[]
          token_hash: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          all_sites?: boolean
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by?: string | null
          practice_id: string
          revoked_at?: string | null
          role: Database["public"]["Enums"]["practice_role"]
          site_ids?: string[]
          token_hash: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          all_sites?: boolean
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          practice_id?: string
          revoked_at?: string | null
          role?: Database["public"]["Enums"]["practice_role"]
          site_ids?: string[]
          token_hash?: string
          updated_at?: string
        }
        Relationships: []
      }
      staff_memberships: {
        Row: {
          active: boolean
          all_sites: boolean
          created_at: string
          created_by: string | null
          deactivated_at: string | null
          deactivated_by: string | null
          id: string
          practice_id: string
          role: Database["public"]["Enums"]["practice_role"]
          updated_at: string
          user_id: string
        }
        Insert: {
          active?: boolean
          all_sites?: boolean
          created_at?: string
          created_by?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          id?: string
          practice_id: string
          role: Database["public"]["Enums"]["practice_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          all_sites?: boolean
          created_at?: string
          created_by?: string | null
          deactivated_at?: string | null
          deactivated_by?: string | null
          id?: string
          practice_id?: string
          role?: Database["public"]["Enums"]["practice_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      tenants: {
        Row: {
          country: Database["public"]["Enums"]["country_code"]
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          country: Database["public"]["Enums"]["country_code"]
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          country?: Database["public"]["Enums"]["country_code"]
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _user_id: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: boolean
      }
      is_verified_doctor: {
        Args: {
          _user_id: string
        }
        Returns: boolean
      }
      my_practices: {
        Args: Record<PropertyKey, never>
        Returns: {
          practice_id: string
          name: string
          country: Database["public"]["Enums"]["country_code"]
          currency: Database["public"]["Enums"]["currency_code"]
          timezone: string
          require_mfa: boolean
          roles: Database["public"]["Enums"]["practice_role"][]
          all_sites: boolean
          provider_id: string | null
        }[]
      }
      practice_staff_directory: {
        Args: {
          _practice_id: string
        }
        Returns: {
          membership_id: string
          user_id: string
          role: Database["public"]["Enums"]["practice_role"]
          active: boolean
          all_sites: boolean
          site_ids: string[]
          first_name: string | null
          last_name: string | null
          email: string | null
          provider_id: string | null
          created_at: string
        }[]
      }
      create_practice: {
        Args: {
          _name: string
          _country: Database["public"]["Enums"]["country_code"]
          _site_name?: string
        }
        Returns: string
      }
      invite_staff: {
        Args: {
          _practice_id: string
          _email: string
          _role: Database["public"]["Enums"]["practice_role"]
          _all_sites?: boolean
          _site_ids?: string[]
        }
        Returns: string
      }
      revoke_invitation: {
        Args: {
          _invitation_id: string
        }
        Returns: undefined
      }
      accept_invitation: {
        Args: {
          _token: string
        }
        Returns: string
      }
      invitation_preview: {
        Args: {
          _token: string
        }
        Returns: {
          practice_name: string
          country: Database["public"]["Enums"]["country_code"]
          role: Database["public"]["Enums"]["practice_role"]
          email: string
          status: string
        }[]
      }
      deactivate_staff: {
        Args: {
          _membership_id: string
        }
        Returns: undefined
      }
      set_staff_sites: {
        Args: {
          _membership_id: string
          _all_sites: boolean
          _site_ids?: string[]
        }
        Returns: undefined
      }
      find_patient_duplicates: {
        Args: {
          _practice_id: string
          _first_name: string
          _last_name: string
          _date_of_birth: string | null
          _id_type: Database["public"]["Enums"]["national_id_type"]
          _id_number: string | null
          _phone_e164: string | null
          _exclude?: string
        }
        Returns: {
          patient_id: string
          first_name: string
          last_name: string
          date_of_birth: string | null
          phone_e164: string | null
          reason: string
        }[]
      }
      register_patient: {
        Args: {
          _practice_id: string
          _first_name: string
          _last_name: string
          _date_of_birth?: string | null
          _sex?: string | null
          _id_type?: Database["public"]["Enums"]["national_id_type"]
          _id_number?: string | null
          _phone_e164?: string | null
          _email?: string | null
          _address?: string | null
          _confirm_new?: boolean
        }
        Returns: Json
      }
      merge_patients: {
        Args: {
          _keep_id: string
          _merge_id: string
          _reason: string
        }
        Returns: undefined
      }
      verify_portal_link: {
        Args: {
          _link_id: string
        }
        Returns: undefined
      }
      log_patient_view: {
        Args: {
          _patient_id: string
        }
        Returns: undefined
      }
      list_bookable_providers: {
        Args: Record<PropertyKey, never>
        Returns: {
          provider_id: string
          practice_id: string
          practice_name: string
          country: Database["public"]["Enums"]["country_code"]
          currency: Database["public"]["Enums"]["currency_code"]
          timezone: string
          display_name: string
          specialization: string | null
          consultation_fee: number | null
          telehealth_enabled: boolean | null
        }[]
      }
      provider_booked_slots: {
        Args: {
          _provider_id: string
          _from: string
          _to: string
        }
        Returns: string[]
      }
      book_appointment: {
        Args: {
          _provider_id: string
          _starts_at: string
          _reason: string
        }
        Returns: string
      }
      cancel_my_appointment: {
        Args: {
          _appointment_id: string
        }
        Returns: undefined
      }
      staff_book_appointment: {
        Args: {
          _patient_id: string
          _provider_id: string
          _site_id: string
          _room_id: string | null
          _starts_at: string
          _minutes: number
          _type: string
          _reason: string
          _force?: boolean
        }
        Returns: string
      }
      reschedule_appointment: {
        Args: {
          _id: string
          _starts_at: string
          _minutes: number
          _room_id: string | null
        }
        Returns: undefined
      }
      set_appointment_status: {
        Args: {
          _id: string
          _status: string
          _reason?: string | null
        }
        Returns: undefined
      }
      practice_diary: {
        Args: {
          _practice_id: string
          _from: string
          _to: string
          _site_id?: string | null
        }
        Returns: {
          id: string
          patient_id: string
          patient_name: string
          provider_id: string
          provider_name: string
          site_id: string
          site_name: string
          room_id: string | null
          room_name: string | null
          appointment_date: string
          ends_at: string
          appointment_type: string
          status: string
          reason_for_visit: string | null
          checked_in_at: string | null
          in_room_at: string | null
          completed_at: string | null
          cancelled_reason: string | null
        }[]
      }
      platform_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      my_portal_provider_details: {
        Args: Record<PropertyKey, never>
        Returns: {
          provider_id: string
          display_name: string
          practice_name: string
          timezone: string
        }[]
      }
      start_encounter: {
        Args: { _appointment_id: string }
        Returns: string
      }
      start_walk_in_encounter: {
        Args: { _patient_id: string; _site_id: string; _reason?: string | null }
        Returns: string
      }
      sign_encounter: {
        Args: { _encounter_id: string }
        Returns: undefined
      }
      amend_encounter: {
        Args: { _encounter_id: string; _body: string }
        Returns: string
      }
      search_icd10: {
        Args: { _query: string; _limit?: number }
        Returns: { code: string; description: string }[]
      }
      log_document_view: {
        Args: { _document_id: string }
        Returns: string
      }
      encounter_print_details: {
        Args: { _encounter_id: string }
        Returns: Json
      }
      my_signed_encounters: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          opened_at: string
          signed_at: string
          practice_name: string
          timezone: string
          provider_name: string
          reason: string | null
          treatment_plan: string | null
          diagnoses: Json
          prescriptions: Json
        }[]
      }
      practice_encounters: {
        Args: { _practice_id: string; _patient_id?: string | null; _open_only?: boolean; _limit?: number }
        Returns: {
          id: string
          patient_id: string
          patient_name: string
          provider_id: string
          provider_name: string
          site_id: string
          site_name: string
          appointment_id: string | null
          status: string
          reason: string | null
          opened_at: string
          signed_at: string | null
        }[]
      }
      create_invoice: {
        Args: { _patient_id: string; _site_id: string; _encounter_id?: string | null; _idempotency_key?: string | null }
        Returns: string
      }
      invoice_for_appointment: {
        Args: { _appointment_id: string }
        Returns: string
      }
      issue_invoice: {
        Args: { _invoice_id: string }
        Returns: string
      }
      record_payment: {
        Args: { _invoice_id: string; _amount: number; _method: string; _reference?: string | null; _idempotency_key?: string | null }
        Returns: string
      }
      void_payment: {
        Args: { _payment_id: string; _reason: string }
        Returns: undefined
      }
      credit_invoice: {
        Args: { _invoice_id: string; _amount: number; _reason: string }
        Returns: string
      }
      discard_draft_invoice: {
        Args: { _invoice_id: string }
        Returns: undefined
      }
      invoice_balance: {
        Args: { _invoice_id: string }
        Returns: number
      }
      open_cashier_session: {
        Args: { _site_id: string; _opening_float?: number }
        Returns: string
      }
      close_cashier_session: {
        Args: { _session_id: string; _counted_cash: number; _notes?: string | null }
        Returns: Json
      }
      cashier_session_summary: {
        Args: { _session_id: string }
        Returns: Json
      }
      cashier_daily_summary: {
        Args: { _practice_id: string; _date: string; _site_id?: string | null }
        Returns: Json
      }
      practice_invoices: {
        Args: { _practice_id: string; _status?: string | null; _patient_id?: string | null; _limit?: number }
        Returns: {
          id: string
          invoice_number: string | null
          status: string
          patient_id: string
          patient_name: string
          site_id: string | null
          amount: number
          balance: number
          currency: Database["public"]["Enums"]["currency_code"] | null
          created_at: string
          issued_at: string | null
          medical_aid_scheme: string | null
        }[]
      }
      invoice_print_details: {
        Args: { _invoice_id: string }
        Returns: Json
      }
      my_invoices: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          invoice_number: string | null
          status: string
          amount: number
          balance: number
          currency: Database["public"]["Enums"]["currency_code"] | null
          issued_at: string
          practice_name: string
          timezone: string
          provider_name: string | null
          description: string | null
        }[]
      }
    }
    Enums: {
      app_role: "super_admin" | "doctor" | "patient"
      country_code: "BW" | "ZA"
      currency_code: "BWP" | "ZAR"
      national_id_type: "omang" | "sa_id" | "passport" | "other" | "none"
      patient_source: "staff" | "portal" | "import"
      patient_status: "active" | "merged"
      portal_link_status: "pending" | "verified"
      practice_role: "owner" | "manager" | "receptionist" | "nurse" | "clinician" | "biller"
      registration_council: "HPCSA" | "BHPC"
      verification_status: "not_submitted" | "pending" | "approved" | "rejected"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["super_admin", "doctor", "patient"],
      country_code: ["BW", "ZA"],
      currency_code: ["BWP", "ZAR"],
      national_id_type: ["omang", "sa_id", "passport", "other", "none"],
      patient_source: ["staff", "portal", "import"],
      patient_status: ["active", "merged"],
      portal_link_status: ["pending", "verified"],
      practice_role: ["owner", "manager", "receptionist", "nurse", "clinician", "biller"],
      registration_council: ["HPCSA", "BHPC"],
      verification_status: ["not_submitted", "pending", "approved", "rejected"],
    },
  },
} as const
