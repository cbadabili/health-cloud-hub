export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "appointments_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_room_id_fkey"
            columns: ["room_id"]
            isOneToOne: false
            referencedRelation: "rooms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "appointments_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_events: {
        Row: {
          action: string
          actor_user_id: string | null
          id: number
          metadata: NonNullable<Json>
          occurred_at: string
          outcome: string
          practice_id: string | null
          target_id: string | null
          target_table: string | null
          tenant_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          id?: number
          metadata?: NonNullable<Json>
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
          metadata?: NonNullable<Json>
          occurred_at?: string
          outcome?: string
          practice_id?: string | null
          target_id?: string | null
          target_table?: string | null
          tenant_id?: string | null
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "availability_exceptions_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "availability_exceptions_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "cashier_sessions_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cashier_sessions_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "credit_notes_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "credit_notes_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        ComputedFields: never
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "encounter_diagnoses_code_fkey"
            columns: ["code"]
            isOneToOne: false
            referencedRelation: "icd10_codes"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "encounter_diagnoses_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "encounter_diagnoses_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "encounter_notes_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "encounter_notes_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "encounter_vitals_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "encounter_vitals_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "encounters_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "encounters_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "encounters_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "encounters_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "encounters_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      icd10_codes: {
        Row: {
          code: string
          description: string
          updated_at: string
        }
        ComputedFields: never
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
      invoice_counters: {
        Row: {
          last_credit_note: number
          last_invoice: number
          last_receipt: number
          practice_id: string
        }
        ComputedFields: never
        Insert: {
          last_credit_note?: number
          last_invoice?: number
          last_receipt?: number
          practice_id: string
        }
        Update: {
          last_credit_note?: number
          last_invoice?: number
          last_receipt?: number
          practice_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_counters_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: true
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_lines: {
        Row: {
          code: string | null
          created_at: string
          description: string
          icd10_code: string | null
          id: string
          invoice_id: string
          line_total: number | null
          practice_id: string
          quantity: number
          tariff_item_id: string | null
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: string | null
          created_at?: string
          description: string
          icd10_code?: string | null
          id?: string
          invoice_id: string
          line_total?: never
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
          line_total?: never
          practice_id?: string
          quantity?: number
          tariff_item_id?: string | null
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoice_lines_icd10_code_fkey"
            columns: ["icd10_code"]
            isOneToOne: false
            referencedRelation: "icd10_codes"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "invoice_lines_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_lines_tariff_item_id_fkey"
            columns: ["tariff_item_id"]
            isOneToOne: false
            referencedRelation: "tariff_items"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "invoices_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "medical_records_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: false
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "medical_records_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_sites: {
        Row: {
          membership_id: string
          practice_id: string
          site_id: string
        }
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "membership_sites_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "staff_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_sites_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_sites_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "patient_allergies_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_allergies_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "patient_contacts_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_contacts_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "patient_documents_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_documents_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_documents_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "patient_portal_links_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patient_portal_links_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "patients_merged_into_fkey"
            columns: ["merged_into"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "patients_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "payments_cashier_session_id_fkey"
            columns: ["cashier_session_id"]
            isOneToOne: false
            referencedRelation: "cashier_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_invoice_id_fkey"
            columns: ["invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "practices_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      pre_visit_summaries: {
        Row: {
          appointment_id: string
          concerns: string
          created_at: string
          created_by: string
          id: string
          patient_id: string
          practice_id: string
          shared_at: string | null
          site_id: string
          status: string
          summary: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          appointment_id: string
          concerns: string
          created_at?: string
          created_by: string
          id?: string
          patient_id: string
          practice_id: string
          shared_at?: string | null
          site_id: string
          status?: string
          summary: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          appointment_id?: string
          concerns?: string
          created_at?: string
          created_by?: string
          id?: string
          patient_id?: string
          practice_id?: string
          shared_at?: string | null
          site_id?: string
          status?: string
          summary?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pre_visit_summaries_appointment_id_fkey"
            columns: ["appointment_id"]
            isOneToOne: true
            referencedRelation: "appointments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pre_visit_summaries_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pre_visit_summaries_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pre_visit_summaries_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "prescriptions_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_medical_record_id_fkey"
            columns: ["medical_record_id"]
            isOneToOne: false
            referencedRelation: "medical_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_patient_id_fkey"
            columns: ["patient_id"]
            isOneToOne: false
            referencedRelation: "patients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "prescriptions_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "provider_availability_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_availability_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "provider_availability_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "providers_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: true
            referencedRelation: "staff_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "providers_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "rooms_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rooms_site_id_fkey"
            columns: ["site_id"]
            isOneToOne: false
            referencedRelation: "sites"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "sites_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "staff_invitations_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "staff_memberships_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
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
        ComputedFields: never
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
        Relationships: [
          {
            foreignKeyName: "tariff_items_practice_id_fkey"
            columns: ["practice_id"]
            isOneToOne: false
            referencedRelation: "practices"
            referencedColumns: ["id"]
          },
        ]
      }
      tenants: {
        Row: {
          country: Database["public"]["Enums"]["country_code"]
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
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
        ComputedFields: never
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
      accept_invitation: { Args: { _token: string }; Returns: string }
      amend_encounter: {
        Args: { _body: string; _encounter_id: string }
        Returns: string
      }
      book_appointment: {
        Args: { _provider_id: string; _reason: string; _starts_at: string }
        Returns: string
      }
      can_access_row: {
        Args: {
          _practice_id: string
          _roles?: Database["public"]["Enums"]["practice_role"][]
          _site_id: string
        }
        Returns: boolean
      }
      can_access_site: {
        Args: {
          _roles?: Database["public"]["Enums"]["practice_role"][]
          _site_id: string
        }
        Returns: boolean
      }
      can_bill_invoice: { Args: { _invoice_id: string }; Returns: boolean }
      can_read_encounter: { Args: { _encounter_id: string }; Returns: boolean }
      can_record_vitals: { Args: { _encounter_id: string }; Returns: boolean }
      can_use_clinical_folder: { Args: { _name: string }; Returns: boolean }
      cancel_my_appointment: {
        Args: { _appointment_id: string }
        Returns: undefined
      }
      cashier_daily_summary: {
        Args: { _date: string; _practice_id: string; _site_id?: string }
        Returns: Json
      }
      cashier_session_summary: { Args: { _session_id: string }; Returns: Json }
      close_cashier_session: {
        Args: { _counted_cash: number; _notes?: string; _session_id: string }
        Returns: Json
      }
      create_invoice: {
        Args: {
          _encounter_id?: string
          _idempotency_key?: string
          _patient_id: string
          _site_id: string
        }
        Returns: string
      }
      create_practice: {
        Args: {
          _country: Database["public"]["Enums"]["country_code"]
          _name: string
          _site_name?: string
        }
        Returns: string
      }
      credit_invoice: {
        Args: { _amount: number; _invoice_id: string; _reason: string }
        Returns: string
      }
      deactivate_staff: { Args: { _membership_id: string }; Returns: undefined }
      discard_draft_invoice: {
        Args: { _invoice_id: string }
        Returns: undefined
      }
      encounter_is_signed: { Args: { _encounter_id: string }; Returns: boolean }
      encounter_print_details: {
        Args: { _encounter_id: string }
        Returns: Json
      }
      find_patient_duplicates: {
        Args: {
          _date_of_birth: string
          _exclude?: string
          _first_name: string
          _id_number: string
          _id_type: Database["public"]["Enums"]["national_id_type"]
          _last_name: string
          _phone_e164: string
          _practice_id: string
        }
        Returns: {
          date_of_birth: string
          first_name: string
          last_name: string
          patient_id: string
          phone_e164: string
          reason: string
        }[]
      }
      has_practice_role: {
        Args: {
          _practice_id: string
          _roles?: Database["public"]["Enums"]["practice_role"][]
        }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      invitation_preview: {
        Args: { _token: string }
        Returns: {
          country: Database["public"]["Enums"]["country_code"]
          email: string
          practice_name: string
          role: Database["public"]["Enums"]["practice_role"]
          status: string
        }[]
      }
      invite_staff: {
        Args: {
          _all_sites?: boolean
          _email: string
          _practice_id: string
          _role: Database["public"]["Enums"]["practice_role"]
          _site_ids?: string[]
        }
        Returns: string
      }
      invoice_balance: { Args: { _invoice_id: string }; Returns: number }
      invoice_for_appointment: {
        Args: { _appointment_id: string }
        Returns: string
      }
      invoice_print_details: { Args: { _invoice_id: string }; Returns: Json }
      is_encounter_clinician: {
        Args: { _encounter_id: string }
        Returns: boolean
      }
      is_merge_move: { Args: { _new: Json; _old: Json }; Returns: boolean }
      is_portal_patient: { Args: { _patient_id: string }; Returns: boolean }
      is_portal_signed_encounter: {
        Args: { _encounter_id: string }
        Returns: boolean
      }
      is_practice_clinician: {
        Args: { _practice_id: string }
        Returns: boolean
      }
      is_staff_mfa_ok: { Args: { _practice_id: string }; Returns: boolean }
      is_verified_doctor: { Args: { _user_id: string }; Returns: boolean }
      issue_invoice: { Args: { _invoice_id: string }; Returns: string }
      list_bookable_providers: {
        Args: Record<PropertyKey, never>
        Returns: {
          consultation_fee: number
          country: Database["public"]["Enums"]["country_code"]
          currency: Database["public"]["Enums"]["currency_code"]
          display_name: string
          practice_id: string
          practice_name: string
          provider_id: string
          specialization: string
          telehealth_enabled: boolean
          timezone: string
        }[]
      }
      list_patient_practices: {
        Args: Record<PropertyKey, never>
        Returns: {
          country: Database["public"]["Enums"]["country_code"]
          locations: Json
          practice_id: string
          practice_name: string
          timezone: string
        }[]
      }
      lock_and_check_appointment_slot: {
        Args: {
          _ends_at: string
          _exclude_id: string
          _provider_id: string
          _room_id: string
          _starts_at: string
        }
        Returns: undefined
      }
      log_document_view: { Args: { _document_id: string }; Returns: string }
      log_patient_view: { Args: { _patient_id: string }; Returns: undefined }
      merge_patients: {
        Args: { _keep_id: string; _merge_id: string; _reason: string }
        Returns: undefined
      }
      my_invoices: {
        Args: Record<PropertyKey, never>
        Returns: {
          amount: number
          balance: number
          currency: Database["public"]["Enums"]["currency_code"]
          description: string
          id: string
          invoice_number: string
          issued_at: string
          practice_name: string
          provider_name: string
          status: string
          timezone: string
        }[]
      }
      my_portal_provider_details: {
        Args: Record<PropertyKey, never>
        Returns: {
          display_name: string
          practice_name: string
          provider_id: string
          timezone: string
        }[]
      }
      my_practices: {
        Args: Record<PropertyKey, never>
        Returns: {
          all_sites: boolean
          country: Database["public"]["Enums"]["country_code"]
          currency: Database["public"]["Enums"]["currency_code"]
          name: string
          practice_id: string
          provider_id: string
          require_mfa: boolean
          roles: Database["public"]["Enums"]["practice_role"][]
          timezone: string
        }[]
      }
      my_provider_id: { Args: { _practice_id: string }; Returns: string }
      my_signed_encounters: {
        Args: Record<PropertyKey, never>
        Returns: {
          diagnoses: Json
          id: string
          opened_at: string
          practice_name: string
          prescriptions: Json
          provider_name: string
          reason: string
          signed_at: string
          timezone: string
          treatment_plan: string
        }[]
      }
      next_billing_number: {
        Args: { _kind: string; _practice_id: string }
        Returns: string
      }
      open_cashier_session: {
        Args: { _opening_float?: number; _site_id: string }
        Returns: string
      }
      platform_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      practice_diary: {
        Args: {
          _from: string
          _practice_id: string
          _site_id?: string
          _to: string
        }
        Returns: {
          appointment_date: string
          appointment_type: string
          cancelled_reason: string
          checked_in_at: string
          completed_at: string
          ends_at: string
          id: string
          in_room_at: string
          patient_id: string
          patient_name: string
          provider_id: string
          provider_name: string
          reason_for_visit: string
          room_id: string
          room_name: string
          site_id: string
          site_name: string
          status: string
        }[]
      }
      practice_encounters: {
        Args: {
          _limit?: number
          _open_only?: boolean
          _patient_id?: string
          _practice_id: string
        }
        Returns: {
          appointment_id: string
          id: string
          opened_at: string
          patient_id: string
          patient_name: string
          provider_id: string
          provider_name: string
          reason: string
          signed_at: string
          site_id: string
          site_name: string
          status: string
        }[]
      }
      practice_invoices: {
        Args: {
          _limit?: number
          _patient_id?: string
          _practice_id: string
          _status?: string
        }
        Returns: {
          amount: number
          balance: number
          created_at: string
          currency: Database["public"]["Enums"]["currency_code"]
          id: string
          invoice_number: string
          issued_at: string
          medical_aid_scheme: string
          patient_id: string
          patient_name: string
          site_id: string
          status: string
        }[]
      }
      practice_staff_directory: {
        Args: { _practice_id: string }
        Returns: {
          active: boolean
          all_sites: boolean
          created_at: string
          email: string
          first_name: string
          last_name: string
          membership_id: string
          provider_id: string
          role: Database["public"]["Enums"]["practice_role"]
          site_ids: string[]
          user_id: string
        }[]
      }
      provider_booked_slots: {
        Args: { _from: string; _provider_id: string; _to: string }
        Returns: string[]
      }
      provider_is_available: {
        Args: {
          _ends_at: string
          _provider_id: string
          _site_id: string
          _starts_at: string
        }
        Returns: boolean
      }
      record_payment: {
        Args: {
          _amount: number
          _idempotency_key?: string
          _invoice_id: string
          _method: string
          _reference?: string
        }
        Returns: string
      }
      refresh_invoice_status: {
        Args: { _invoice_id: string }
        Returns: undefined
      }
      register_patient: {
        Args: {
          _address?: string
          _confirm_new?: boolean
          _date_of_birth?: string
          _email?: string
          _first_name: string
          _id_number?: string
          _id_type?: Database["public"]["Enums"]["national_id_type"]
          _last_name: string
          _phone_e164?: string
          _practice_id: string
          _sex?: string
        }
        Returns: Json
      }
      reschedule_appointment: {
        Args: {
          _id: string
          _minutes: number
          _room_id: string
          _starts_at: string
        }
        Returns: undefined
      }
      revoke_invitation: {
        Args: { _invitation_id: string }
        Returns: undefined
      }
      save_pre_visit_summary: {
        Args: {
          _appointment_id: string
          _concerns: string
          _share?: boolean
          _summary: Json
        }
        Returns: {
          appointment_id: string
          concerns: string
          created_at: string
          created_by: string
          id: string
          patient_id: string
          practice_id: string
          shared_at: string | null
          site_id: string
          status: string
          summary: NonNullable<Json>
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "pre_visit_summaries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      search_icd10: {
        Args: { _limit?: number; _query: string }
        Returns: {
          code: string
          description: string
        }[]
      }
      set_appointment_status: {
        Args: { _id: string; _reason?: string; _status: string }
        Returns: undefined
      }
      set_staff_sites: {
        Args: {
          _all_sites: boolean
          _membership_id: string
          _site_ids?: string[]
        }
        Returns: undefined
      }
      sign_encounter: { Args: { _encounter_id: string }; Returns: undefined }
      staff_book_appointment: {
        Args: {
          _force?: boolean
          _minutes: number
          _patient_id: string
          _provider_id: string
          _reason: string
          _room_id: string
          _site_id: string
          _starts_at: string
          _type: string
        }
        Returns: string
      }
      start_encounter: { Args: { _appointment_id: string }; Returns: string }
      start_walk_in_encounter: {
        Args: { _patient_id: string; _reason?: string; _site_id: string }
        Returns: string
      }
      try_uuid: { Args: { _value: string }; Returns: string }
      verify_portal_link: { Args: { _link_id: string }; Returns: undefined }
      void_payment: {
        Args: { _payment_id: string; _reason: string }
        Returns: undefined
      }
      write_audit_event: {
        Args: {
          _action: string
          _metadata?: Json
          _outcome?: string
          _practice_id: string
          _target_id: string
          _target_table: string
        }
        Returns: undefined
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
      practice_role:
        | "owner"
        | "manager"
        | "receptionist"
        | "nurse"
        | "clinician"
        | "biller"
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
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
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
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
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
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
      practice_role: [
        "owner",
        "manager",
        "receptionist",
        "nurse",
        "clinician",
        "biller",
      ],
      registration_council: ["HPCSA", "BHPC"],
      verification_status: ["not_submitted", "pending", "approved", "rejected"],
    },
  },
} as const
