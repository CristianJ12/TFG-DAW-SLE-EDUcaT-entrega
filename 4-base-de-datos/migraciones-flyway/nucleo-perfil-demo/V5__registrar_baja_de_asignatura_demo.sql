ALTER TABLE academic_command_receipt DROP CONSTRAINT academic_command_receipt_operation_check;
ALTER TABLE academic_command_receipt
    ADD CONSTRAINT academic_command_receipt_operation_check CHECK (operation IN ('CREATE', 'UPDATE', 'DELETE'));
