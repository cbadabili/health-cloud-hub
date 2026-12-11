#!/usr/bin/env bash
# Lovable Cloud applies the migrations in drizzle/migrations; our tests run supabase/migrations.
# This keeps the two in step:
#   - every drizzle migration must match its supabase/migrations source exactly, or, for the
#     few that Lovable adapted, match supabase/cloud-adapted/ and differ from the source only
#     by creating a storage bucket with Lovable's tool instead of SQL;
#   - a drizzle migration with no source fails (back-port it to supabase/migrations and add
#     it to the list below);
#   - a supabase migration with no drizzle copy is listed as a reminder, not a failure.
set -euo pipefail
cd "$(dirname "$0")/.."

# drizzle file | supabase/migrations source | cloud-adapted copy (optional)
PAIRS=(
  "0000_initial_schema.sql|20250708151353-2f6070b4-0101-4d07-9d35-520ee9664812.sql|"
  "0001_recreate_new_user_trigger.sql|20250711072229-6f876801-0476-40fb-9178-afeb603d7bca.sql|"
  "0002_restrict_signup_roles.sql|20261123180000-restrict-signup-roles.sql|"
  "0003_doctor_verification.sql|20261123200000-doctor-verification.sql|"
  "0004_doctor_certificates.sql|20261123210000-doctor-certificates.sql|doctor-certificates.sql"
  "0005_patient_booking.sql|20261124090000-patient-booking.sql|"
  "0006_doctor_patient_names.sql|20261124110000-doctor-patient-names.sql|"
  "0007_tenancy_foundation.sql|20261125090000-tenancy-foundation.sql|"
  "0008_platform_stats.sql|20261208090000-platform-stats.sql|"
  "0009_front_desk.sql|20261210090000-front-desk.sql|"
  "0010_encounters.sql|20261211090000-encounters.sql|encounters.sql"
  "0011_billing.sql|20261212090000-billing.sql|"
  "0012_harden_has_role_and_icd10.sql|20261213090000-harden-has-role-and-icd10.sql|"
  "0013_pre_visit_summaries.sql||20261211170000-pre-visit-summaries.sql"
  "0014_pre_visit_summary_performance.sql||20261211173000-pre-visit-summary-performance.sql"
  "0015_patient_onboarding_directory.sql||20261213170000-patient-onboarding.sql"
)
# Superseded early migrations that Lovable Cloud never needed.
SKIPPED_SOURCES=(
  20250711070631-0885e4ca-c178-4d5b-aece-b6119cde3bc0.sql
  20250711071655-41a461f2-ebec-4e4f-8321-ae5255ca4974.sql
)

D=drizzle/migrations S=supabase/migrations A=supabase/cloud-adapted
fail=0
bad() { echo "FAIL: $*" >&2; fail=1; }

# The source minus its "INSERT INTO storage.buckets ...;" statements, and the adapted copy minus
# the comment that replaces them, must be identical.
strip_bucket_sql() { awk '/^INSERT INTO storage\.buckets/{skip=1} !skip{print} skip && /;[[:space:]]*$/{skip=0}' "$1"; }
strip_bucket_note() { grep -v '^-- Bucket created with the Lovable Cloud storage tool instead\.$' "$1"; }

declare -A mapped_drizzle mapped_source
for pair in "${PAIRS[@]}"; do
  IFS='|' read -r dz src adapted <<<"$pair"
  mapped_drizzle[$dz]=1
  [[ -n $src ]] && mapped_source[$src]=1
  [[ -f $D/$dz ]] || { bad "$D/$dz is listed but missing"; continue; }
  # An empty source marks a Cloud-first migration whose canonical SQL is in cloud-adapted.
  if [[ -z $src ]]; then
    [[ -n $adapted && -f $A/$adapted ]] || { bad "$D/$dz has no cloud-adapted source"; continue; }
    cmp -s "$D/$dz" "$A/$adapted" || bad "$D/$dz differs from $A/$adapted"
    continue
  fi
  [[ -f $S/$src ]] || { bad "$S/$src is listed but missing"; continue; }
  if [[ -z $adapted ]]; then
    cmp -s "$D/$dz" "$S/$src" || bad "$D/$dz differs from $S/$src"
  else
    cmp -s "$D/$dz" "$A/$adapted" || bad "$D/$dz differs from $A/$adapted"
    diff -q <(strip_bucket_sql "$S/$src") <(strip_bucket_note "$A/$adapted") >/dev/null \
      || bad "$A/$adapted differs from $S/$src by more than the storage bucket"
  fi
done
for s in "${SKIPPED_SOURCES[@]}"; do mapped_source[$s]=1; done

for f in "$D"/*.sql; do
  [[ -n ${mapped_drizzle[$(basename "$f")]:-} ]] \
    || bad "$f has no source in $S: back-port it and add it to scripts/check-migration-copies.sh"
done
for f in "$S"/*.sql; do
  [[ -n ${mapped_source[$(basename "$f")]:-} ]] \
    || echo "Not yet applied on Lovable Cloud: $f (ask Lovable to apply it, then add the pair here)"
done

[[ $fail -eq 0 ]] && echo "Migration copies match."
exit $fail
