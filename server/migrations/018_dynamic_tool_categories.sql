-- Widen only: existing keys, indexes, constraints and rows remain intact.
-- New keys are category-<id>; save validation checks the actual category and series.
-- Do not narrow back to ENUM after custom classifications have been saved.
ALTER TABLE product_classifications MODIFY COLUMN tool_group VARCHAR(64) NOT NULL;
