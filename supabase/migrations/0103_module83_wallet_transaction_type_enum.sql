-- =====================================================================
-- Hanna Japan Fulfillment OS — Module 83 (part 1 of 2): adds the new
-- wallet_transaction_type enum value in its own migration — Postgres
-- cannot use a newly-added enum value in the same transaction that
-- adds it. Applied proactively (Modules 68/69/81 already applied this
-- same lesson this session; Module 45 discovered it originally).
--
-- No existing wallet_transaction_type precisely fits a performance
-- guarantee credit. PROMOTIONAL_CREDIT would misrepresent it as a
-- marketing gesture, undermining Section 64's own point — the credit
-- exists specifically to show accountability for Hanna's own missed
-- commitment, and mislabeling it would quietly erase that honesty.
-- =====================================================================

alter type public.wallet_transaction_type add value 'PERFORMANCE_GUARANTEE_CREDIT';
