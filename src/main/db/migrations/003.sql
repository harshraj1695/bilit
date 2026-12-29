CREATE TABLE contacts(business_id TEXT REFERENCES businesses(id),id TEXT,kind TEXT CHECK(kind IN ('customer','supplier')),name TEXT,mobile TEXT,address TEXT,gstin TEXT,active INTEGER,PRIMARY KEY(business_id,id));
CREATE TABLE purchases(business_id TEXT,contact_id TEXT,source_id TEXT,reference TEXT,PRIMARY KEY(business_id,source_id),FOREIGN KEY(business_id,contact_id) REFERENCES contacts(business_id,id));
CREATE TABLE tax_config(business_id TEXT PRIMARY KEY REFERENCES businesses(id),gstin TEXT,inclusive INTEGER);
CREATE TABLE rates(business_id TEXT REFERENCES businesses(id),hsn TEXT,effective TEXT,bps INTEGER,PRIMARY KEY(business_id,hsn,effective));
CREATE TABLE tax_sales(business_id TEXT,invoice_id TEXT,snapshot TEXT,PRIMARY KEY(business_id,invoice_id),FOREIGN KEY(business_id,invoice_id) REFERENCES invoices(business_id,id));
CREATE TABLE recovery(owner_id TEXT PRIMARY KEY REFERENCES installation_owners(id),digest TEXT);
CREATE TABLE print_config(business_id TEXT REFERENCES businesses(id),kind TEXT,profile TEXT,PRIMARY KEY(business_id,kind));
