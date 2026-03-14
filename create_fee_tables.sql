-- =====================================================
-- Fee Management Tables Migration Script
-- Run this script on your SQL Server database to create
-- the tables required for the Fee Management module.
-- =====================================================

USE SMSdb;
GO

-- 1. Fee Structures Table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'fee_structures')
BEGIN
    CREATE TABLE fee_structures (
        id              INT IDENTITY(1,1) PRIMARY KEY,
        academic_year_id INT NOT NULL,
        class_name_id   INT NOT NULL,
        fee_type        NVARCHAR(100) NOT NULL,
        amount          FLOAT NOT NULL,
        frequency       NVARCHAR(30) DEFAULT 'yearly',
        description     NVARCHAR(255) NULL,
        is_mandatory    BIT DEFAULT 1,
        is_active       BIT DEFAULT 1,
        created_at      DATETIME DEFAULT GETUTCDATE(),
        updated_at      DATETIME DEFAULT GETUTCDATE(),

        CONSTRAINT FK_fee_structures_academic_year
            FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
        CONSTRAINT FK_fee_structures_class_name
            FOREIGN KEY (class_name_id) REFERENCES class_names(id)
    );

    CREATE INDEX IX_fee_structures_academic_year ON fee_structures(academic_year_id);
    CREATE INDEX IX_fee_structures_class_name ON fee_structures(class_name_id);

    PRINT 'Created table: fee_structures';
END
ELSE
    PRINT 'Table fee_structures already exists – skipped.';
GO

-- 2. Fee Payments Table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'fee_payments')
BEGIN
    CREATE TABLE fee_payments (
        id                  INT IDENTITY(1,1) PRIMARY KEY,
        student_id          INT NOT NULL,
        academic_year_id    INT NOT NULL,
        fee_structure_id    INT NULL,
        amount_paid         FLOAT NOT NULL,
        payment_date        DATETIME DEFAULT GETUTCDATE(),
        payment_method      NVARCHAR(50) NOT NULL,
        transaction_id      NVARCHAR(255) NULL,
        razorpay_order_id   NVARCHAR(255) NULL,
        razorpay_signature  NVARCHAR(512) NULL,
        receipt_number      NVARCHAR(50) NULL,
        status              NVARCHAR(30) DEFAULT 'completed',
        remarks             NVARCHAR(255) NULL,
        created_by          INT NULL,
        created_at          DATETIME DEFAULT GETUTCDATE(),
        updated_at          DATETIME DEFAULT GETUTCDATE(),

        CONSTRAINT FK_fee_payments_student
            FOREIGN KEY (student_id) REFERENCES students(id),
        CONSTRAINT FK_fee_payments_academic_year
            FOREIGN KEY (academic_year_id) REFERENCES academic_years(id),
        CONSTRAINT FK_fee_payments_fee_structure
            FOREIGN KEY (fee_structure_id) REFERENCES fee_structures(id),
        CONSTRAINT FK_fee_payments_created_by
            FOREIGN KEY (created_by) REFERENCES users(id)
    );

    CREATE INDEX IX_fee_payments_student ON fee_payments(student_id);
    CREATE INDEX IX_fee_payments_academic_year ON fee_payments(academic_year_id);
    CREATE INDEX IX_fee_payments_transaction_id ON fee_payments(transaction_id);
    CREATE INDEX IX_fee_payments_razorpay_order ON fee_payments(razorpay_order_id);
    CREATE INDEX IX_fee_payments_receipt ON fee_payments(receipt_number);

    PRINT 'Created table: fee_payments';
END
ELSE
    PRINT 'Table fee_payments already exists – skipped.';
GO

-- 3. Payment Gateway Configs Table
IF NOT EXISTS (SELECT * FROM sys.tables WHERE name = 'payment_gateway_configs')
BEGIN
    CREATE TABLE payment_gateway_configs (
        id              INT IDENTITY(1,1) PRIMARY KEY,
        provider        NVARCHAR(50) NOT NULL DEFAULT 'razorpay',
        key_id          NVARCHAR(255) NOT NULL,
        key_secret      NVARCHAR(255) NOT NULL,
        webhook_secret  NVARCHAR(255) NULL,
        is_test_mode    BIT DEFAULT 1,
        is_active       BIT DEFAULT 1,
        created_at      DATETIME DEFAULT GETUTCDATE(),
        updated_at      DATETIME DEFAULT GETUTCDATE()
    );

    PRINT 'Created table: payment_gateway_configs';
END
ELSE
    PRINT 'Table payment_gateway_configs already exists – skipped.';
GO

PRINT '';
PRINT '=== Fee Management migration complete ===';
GO
