-- Migration: Add discount & tax columns to fee_payments table
-- Date: 2026-03-15

-- Add new columns (all nullable with defaults for backward compatibility)
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'fee_payments' AND COLUMN_NAME = 'discount_type')
    ALTER TABLE fee_payments ADD discount_type NVARCHAR(10) NULL;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'fee_payments' AND COLUMN_NAME = 'discount_value')
    ALTER TABLE fee_payments ADD discount_value FLOAT NULL DEFAULT 0;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'fee_payments' AND COLUMN_NAME = 'discount_amount')
    ALTER TABLE fee_payments ADD discount_amount FLOAT NULL DEFAULT 0;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'fee_payments' AND COLUMN_NAME = 'tax_percent')
    ALTER TABLE fee_payments ADD tax_percent FLOAT NULL DEFAULT 0;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'fee_payments' AND COLUMN_NAME = 'tax_amount')
    ALTER TABLE fee_payments ADD tax_amount FLOAT NULL DEFAULT 0;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'fee_payments' AND COLUMN_NAME = 'gross_amount')
    ALTER TABLE fee_payments ADD gross_amount FLOAT NULL;

IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'fee_payments' AND COLUMN_NAME = 'net_amount')
    ALTER TABLE fee_payments ADD net_amount FLOAT NULL;

-- Back-fill existing rows: gross = net = amount_paid (no discount/tax)
UPDATE fee_payments
SET gross_amount = amount_paid,
    net_amount   = amount_paid,
    discount_value = 0,
    discount_amount = 0,
    tax_percent = 0,
    tax_amount = 0
WHERE gross_amount IS NULL;

PRINT 'Migration complete: discount & tax columns added to fee_payments';
