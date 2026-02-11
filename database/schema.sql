-- ============================================================
-- Solar Proposal Generator - Supabase PostgreSQL Schema
-- Embassy Solar Installations - Washington, DC
-- ============================================================

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================
-- Clients Table
-- ============================================================
CREATE TABLE clients (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  address TEXT NOT NULL,
  city VARCHAR(100) DEFAULT 'Washington',
  state VARCHAR(2) DEFAULT 'DC',
  zip VARCHAR(10),
  latitude DECIMAL(10, 7),
  longitude DECIMAL(10, 7),
  contact_name VARCHAR(255),
  contact_email VARCHAR(255),
  contact_phone VARCHAR(20),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Proposals Table
-- Stores all proposal data as JSONB for maximum flexibility
-- ============================================================
CREATE TABLE proposals (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID REFERENCES clients(id) ON DELETE CASCADE,
  status VARCHAR(50) DEFAULT 'draft',  -- draft, pending, approved, archived

  -- Site Assessment
  site_data JSONB,

  -- System Design
  system_design JSONB,

  -- Production Estimates
  production_data JSONB,

  -- Financial Analysis
  financial_data JSONB,

  -- PDF
  pdf_url TEXT,
  pdf_generated_at TIMESTAMPTZ,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Proposal History (Audit Log)
-- ============================================================
CREATE TABLE proposal_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  proposal_id UUID REFERENCES proposals(id) ON DELETE CASCADE,
  action VARCHAR(50) NOT NULL,  -- created, updated, status_changed, pdf_generated, etc.
  changes JSONB,
  performed_by VARCHAR(255),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Indexes
-- ============================================================
CREATE INDEX idx_proposals_client_id ON proposals(client_id);
CREATE INDEX idx_proposals_status ON proposals(status);
CREATE INDEX idx_proposal_history_proposal_id ON proposal_history(proposal_id);
CREATE INDEX idx_clients_name ON clients(name);

-- ============================================================
-- Updated_at Trigger Function
-- ============================================================
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply updated_at triggers
CREATE TRIGGER clients_updated_at
  BEFORE UPDATE ON clients
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER proposals_updated_at
  BEFORE UPDATE ON proposals
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- Row Level Security (Supabase)
-- ============================================================
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE proposal_history ENABLE ROW LEVEL SECURITY;

-- Default policies: allow all for authenticated users (adjust per deployment)
CREATE POLICY "Allow all for authenticated users" ON clients
  FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Allow all for authenticated users" ON proposals
  FOR ALL USING (auth.role() = 'authenticated');

CREATE POLICY "Allow all for authenticated users" ON proposal_history
  FOR ALL USING (auth.role() = 'authenticated');

-- ============================================================
-- Helpful Comments on JSONB Structures
-- ============================================================
COMMENT ON COLUMN proposals.site_data IS '
{
  "roofType": "flat/pitched",
  "roofArea": 15000,
  "roofMaterial": "TPO/EPDM/metal",
  "shading": "none/minimal/moderate",
  "structuralNotes": "...",
  "electricalPanel": "...",
  "utilityMeter": "...",
  "photos": ["url1", "url2"]
}';

COMMENT ON COLUMN proposals.system_design IS '
{
  "systemSize": 300,
  "systemSizeDC": 300,
  "systemSizeAC": 250,
  "dcAcRatio": 1.20,
  "panelManufacturer": "...",
  "panelModel": "...",
  "panelWattage": 400,
  "panelCount": 750,
  "inverterManufacturer": "...",
  "inverterModel": "...",
  "inverterRating": 50,
  "inverterCount": 5,
  "mountingType": "ballasted/attached",
  "tiltAngle": 10,
  "azimuth": 180,
  "roofCoverage": 12500
}';

COMMENT ON COLUMN proposals.production_data IS '
{
  "annualProduction": 427400,
  "monthlyProduction": [24800, 28900, ...],
  "specificYield": 1425,
  "performanceRatio": 82,
  "degradationRate": 0.5,
  "ghi": 4.52,
  "dni": 4.89,
  "losses": 14.08
}';

COMMENT ON COLUMN proposals.financial_data IS '
{
  "totalCost": 750000,
  "costPerWatt": 2.50,
  "itcRate": 30,
  "itcAmount": 225000,
  "netCost": 525000,
  "paybackYears": 7.2,
  "npv25": 485000,
  "irr": 18.5,
  "lcoe": 0.062,
  "totalSavings25": 1850000,
  "electricityRate": 0.14,
  "utilityEscalation": 2.5,
  "srecPrice": 400,
  "cashFlow": [...]
}';
