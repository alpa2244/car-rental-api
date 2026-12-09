CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL CHECK (length(trim(name)) > 0),
  email VARCHAR(254) NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash TEXT NOT NULL,
  role VARCHAR(10) NOT NULL DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE categories (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL UNIQUE CHECK (length(trim(name)) > 0)
);
CREATE TABLE cars (
  id SERIAL PRIMARY KEY,
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  brand VARCHAR(80) NOT NULL,
  model VARCHAR(80) NOT NULL,
  plate_number VARCHAR(20) NOT NULL UNIQUE,
  year INTEGER NOT NULL CHECK (year BETWEEN 1950 AND 2200),
  daily_rate NUMERIC(12,2) NOT NULL CHECK (daily_rate BETWEEN 1 AND 10000000),
  status VARCHAR(20) NOT NULL DEFAULT 'available' CHECK (status IN ('available','maintenance')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX cars_category_idx ON cars(category_id);
CREATE TABLE rentals (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  car_id INTEGER NOT NULL REFERENCES cars(id) ON DELETE RESTRICT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  daily_rate NUMERIC(12,2) NOT NULL CHECK (daily_rate > 0),
  total_price NUMERIC(14,2) NOT NULL CHECK (total_price > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','cancelled','completed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date > start_date AND end_date - start_date <= 365),
  CHECK (total_price = daily_rate * (end_date - start_date))
);
CREATE INDEX rentals_user_idx ON rentals(user_id);
CREATE INDEX rentals_active_car_idx ON rentals(car_id, start_date, end_date) WHERE status='active';
