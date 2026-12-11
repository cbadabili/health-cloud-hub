"""Turn a "code,description" ICD-10 CSV into SQL files for Lovable Cloud's SQL editor.

Used by scripts/import-icd10.sh --emit-sql. It applies the same checks as the direct
import: codes are upper-cased and must look like ICD-10 codes, descriptions are 1-500
characters, and the first row for a code wins. Each file holds at most 2,000 codes and
is safe to run again.
"""
import csv
import os
import re
import sys

BATCH = 2000
CODE = re.compile(r"^[A-Z][0-9][0-9A-Z](\.[0-9A-Z]{1,4})?$")


def quote(value: str) -> str:
    return "'" + value.replace("'", "''") + "'"


def main(src: str, out: str) -> None:
    codes: dict[str, str] = {}
    rows = 0
    with open(src, newline="", encoding="utf-8-sig") as f:
        reader = csv.reader(f)
        next(reader)  # header, already checked by the shell script
        for rec in reader:
            if len(rec) < 2:
                continue
            rows += 1
            code, desc = rec[0].strip().upper(), rec[1].strip()
            if CODE.match(code) and 1 <= len(desc) <= 500 and code not in codes:
                codes[code] = desc

    items = sorted(codes.items())
    batches = [items[i:i + BATCH] for i in range(0, len(items), BATCH)] or [[]]
    os.makedirs(out, exist_ok=True)
    for n, batch in enumerate(batches, 1):
        path = os.path.join(out, f"icd10-{n:03d}-of-{len(batches):03d}.sql")
        with open(path, "w", encoding="utf-8") as f:
            f.write(f"-- ICD-10 import, part {n} of {len(batches)}. Safe to run again.\n")
            if batch:
                f.write("INSERT INTO public.icd10_codes (code, description) VALUES\n")
                f.write(",\n".join(f"  ({quote(c)}, {quote(d)})" for c, d in batch))
                f.write(
                    "\nON CONFLICT (code) DO UPDATE SET description = EXCLUDED.description, updated_at = now()\n"
                    "  WHERE public.icd10_codes.description IS DISTINCT FROM EXCLUDED.description;\n"
                )
            f.write("SELECT count(*) AS codes_in_database FROM public.icd10_codes;\n")
    print(f"rows in file: {rows}, distinct valid codes: {len(items)}, files written: {len(batches)} in {out}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
