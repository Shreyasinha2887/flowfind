-- FlowFind Supabase / PostgreSQL Database Schema
-- Menstrual Hygiene Facility Finder Schema

-- 1. Create enum for verification status & data status
CREATE TYPE verification_status_enum AS ENUM ('verified', 'unverified', 'needs_verification');
CREATE TYPE data_status_enum AS ENUM ('demo', 'community', 'civic_official');
CREATE TYPE pad_price_type AS ENUM ('free', 'paid', 'unknown', 'none');

-- 2. Places Table
CREATE TABLE IF NOT EXISTS places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(255) NOT NULL,
  category VARCHAR(100) NOT NULL DEFAULT 'Civic Facility',
  address TEXT NOT NULL,
  latitude NUMERIC(10, 7) NOT NULL,
  longitude NUMERIC(10, 7) NOT NULL,
  opening_time TIME NULL,
  closing_time TIME NULL,
  open_24_hours BOOLEAN NOT NULL DEFAULT FALSE,
  women_only BOOLEAN NOT NULL DEFAULT FALSE,
  accessible BOOLEAN NOT NULL DEFAULT FALSE,
  verification_status verification_status_enum NOT NULL DEFAULT 'unverified',
  data_status data_status_enum NOT NULL DEFAULT 'demo',
  last_verified_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for geospatial coordinate queries
CREATE INDEX IF NOT EXISTS idx_places_lat_lng ON places (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_places_status ON places (verification_status, data_status);

-- 3. Facilities Table (menstrual hygiene amenities)
CREATE TABLE IF NOT EXISTS facilities (
  place_id UUID PRIMARY KEY REFERENCES places(id) ON DELETE CASCADE,
  pads_available BOOLEAN NOT NULL DEFAULT FALSE,
  pads_free pad_price_type NOT NULL DEFAULT 'unknown',
  changing_space BOOLEAN NOT NULL DEFAULT FALSE,
  water_available BOOLEAN NOT NULL DEFAULT FALSE,
  disposal_available BOOLEAN NOT NULL DEFAULT FALSE,
  handwash_available BOOLEAN NOT NULL DEFAULT FALSE,
  pads_notes TEXT NULL,
  changing_notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Verifications Table (community verification records)
CREATE TABLE IF NOT EXISTS verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  user_id VARCHAR(255) NOT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'confirmed',
  notes TEXT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_place_user UNIQUE (place_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_verifications_place ON verifications (place_id);

-- 5. Reports Table (crowdsourced issue reports)
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  user_id VARCHAR(255) NULL,
  reason VARCHAR(100) NOT NULL,
  details TEXT NULL,
  status VARCHAR(50) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_reports_place ON reports (place_id);

-- 6. Helper Function: Haversine distance calculation in meters
CREATE OR REPLACE FUNCTION calculate_distance(
  lat1 NUMERIC, lon1 NUMERIC,
  lat2 NUMERIC, lon2 NUMERIC
) RETURNS NUMERIC AS $$
DECLARE
  R NUMERIC := 6371000; -- Earth's radius in meters
  dLat NUMERIC;
  dLon NUMERIC;
  a NUMERIC;
  c NUMERIC;
BEGIN
  dLat := RADIANS(lat2 - lat1);
  dLon := RADIANS(lon2 - lon1);
  a := SIN(dLat/2) * SIN(dLat/2) +
       COS(RADIANS(lat1)) * COS(RADIANS(lat2)) *
       SIN(dLon/2) * SIN(dLon/2);
  c := 2 * ATAN2(SQRT(a), SQRT(1-a));
  RETURN R * c;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 7. Row Level Security (RLS)
ALTER TABLE places ENABLE ROW LEVEL SECURITY;
ALTER TABLE facilities ENABLE ROW LEVEL SECURITY;
ALTER TABLE verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;

-- Allow public read access to places and facilities
CREATE POLICY "Public places are viewable by everyone" ON places FOR SELECT USING (true);
CREATE POLICY "Public facilities are viewable by everyone" ON facilities FOR SELECT USING (true);
CREATE POLICY "Public verifications are viewable by everyone" ON verifications FOR SELECT USING (true);

-- Allow authenticated or anonymous insert with moderation
CREATE POLICY "Anyone can submit a place for verification" ON places FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can submit facility info" ON facilities FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can submit verifications" ON verifications FOR INSERT WITH CHECK (true);
CREATE POLICY "Anyone can submit issue reports" ON reports FOR INSERT WITH CHECK (true);
