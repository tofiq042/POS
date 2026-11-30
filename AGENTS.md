# Production Data Safety Rules & Directives

## Critical Data Protection Guidelines
1. **Firestore as Primary Source of Truth**: `localStorage` is purely a fallback read cache. Never let `localStorage` overwrite, replace, or delete Firestore collections. Never assume `localStorage` contains newer data than Firestore or replace Firestore data with `localStorage`.
2. **Never Delete or Reset Production Data**: Do NOT delete, reset, seed, migrate, overwrite, or bulk-update production collections unless explicitly instructed by the user.
   - Protected collections: `invoices`, `tables`, `daily_records`, `vendors`, `vendor_purchases`, `vendor_payments`, `counters`.
3. **Historical Data is Read-Only**: All existing historical invoice records (including the 197 legacy invoices without `businessDate`) must remain strictly read-only and un-mutated in Firestore. Never rewrite legacy invoices into new schemas in Firestore.
4. **Data Normalization in Memory Only**: Any fallback mapping for legacy data structures must occur strictly in-memory (e.g., via `normalizeInvoice()`) and MUST NEVER write normalized representations back to Firestore.
5. **No Silent Data Loss**:
   - Never clear active table orders (`tables/table_X`) until Firestore confirms the invoice save (`await saveOrUpdateInvoiceAsync(...)`).
   - If a Firestore write fails, preserve active order state and alert the user.
   - Never catch and silently swallow write errors for critical business operations.
6. **No Mock Data in Production**: Do not insert seed data or mock items into live Firestore collections. Never clear production data as part of initialization.
7. **Collision & Undefined Protection**:
   - Invoice IDs must be collision-safe and date-scoped (`inv_<businessDate>_<billNo>`).
   - Sanitize all payloads with `removeUndefinedValues()` before `setDoc()` or `updateDoc()`.
   - Always use `{ merge: true }` on partial updates to avoid removing unrelated fields.
8. **Floor Plan Arrangement**:
   - Always preserve `FLOOR_PLAN_ORDER = [6, 3, 5, 2, 4, 1]` in a 2-column layout (Table 6/3, Table 5/2, Table 4/1).
9. **Pre-Flight Audit Protocol**:
   - Before modifying `firestoreService.ts`, `billingStorage.ts`, `invoiceStorage.ts`, or schema logic, perform a full read-only audit first and explain affected collections to the user. Do not change collection names, document IDs, or field meanings without explicit user approval.

## Backup Policy
- Never assume Firestore backups exist.
- Unless Cloud Storage destination, scheduled exports, retention policy, execution logs, and test restorations are verified in Google Cloud, report: **"BACKUP STATUS UNVERIFIED."**

## Core Database Safety Principle
- NO SILENT DATA LOSS
- NO ACCIDENTAL OVERWRITE
- NO AUTOMATIC DELETE
- NO AUTOMATIC MIGRATION
- NO PRODUCTION MOCK DATA
- NO FIRESTORE → LOCALSTORAGE REPLACEMENT

