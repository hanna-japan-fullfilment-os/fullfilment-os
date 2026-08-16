-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 41 (bugfix): CREATE OR REPLACE
-- FUNCTION does not replace a function whose parameter list changed —
-- Postgres identifies functions by name AND parameter types, so
-- appending new parameters (even with defaults) to create_quotation
-- created a second overload rather than replacing the original.
-- With both the old 10-parameter and new 16-parameter (10 required +
-- 6 defaulted) signatures present, a call with exactly 10 arguments
-- became ambiguous — Postgres could not tell which one was meant and
-- rejected every such call, including the existing
-- createQuotation TS service function's call, which had not been
-- updated yet. Caught immediately by testing the exact old-style call
-- shape, not by review.
-- =====================================================================

drop function public.create_quotation(uuid, integer, integer, integer, integer, numeric, numeric, numeric, date, date);
