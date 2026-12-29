ALTER TABLE variants ADD COLUMN ean TEXT;
ALTER TABLE variants ADD COLUMN mrp INTEGER CHECK(mrp>=0);
ALTER TABLE variants ADD COLUMN category TEXT NOT NULL DEFAULT '';
CREATE UNIQUE INDEX manufacturer_code ON variants(business_id,ean);
