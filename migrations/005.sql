-- Orders carry the currency, livemode flag and billing period of the charge
-- they record, so a fulfilled checkout can be audited against the payment
-- platform (checkout/fulfillment contract, owner-accounts.md).
ALTER TABLE orders ADD COLUMN currency TEXT;
ALTER TABLE orders ADD COLUMN livemode INTEGER;
ALTER TABLE orders ADD COLUMN period TEXT;
