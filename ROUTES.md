# Parking Management System — API Route Documentation

All requests from the frontend go through the **API Gateway on Port 5000**.

---

## API Gateway (Port 5000)

| Route | Proxied To |
|-------|-----------|
| `/api/auth/*` | Auth Service (5001) |
| `/api/parking/*` | Parking Service (5002) |
| `/api/billing/*` | Parking Service (5002) |
| `GET /health` | Gateway health check |

---

## Auth Service (Port 5001) — Swagger: http://localhost:5001/api-docs

### POST `/api/auth/signup`
Register a new user account.

**Body (JSON):**
```json
{
  "firstName": "John",
  "lastName": "Doe",
  "email": "john@example.com",
  "password": "secret123",
  "role": "ATTENDANT"
}
```
- `role`: `"ADMIN"` or `"ATTENDANT"`
- Password is bcrypt-hashed (salt rounds: 12)

**Responses:**
- `201` — User created
- `400` — Validation errors
- `409` — Email already registered

---

### POST `/api/auth/login`
Authenticate and receive a signed JWT.

**Body (JSON):**
```json
{
  "email": "john@example.com",
  "password": "secret123"
}
```

**Response `200`:**
```json
{
  "token": "<JWT>",
  "user": { "id": 1, "firstName": "John", "lastName": "Doe", "email": "...", "role": "ATTENDANT" }
}
```
- JWT contains: `id`, `email`, `role`, `firstName`, `lastName`
- JWT expires in 24 hours

---

## Parking & Billing Service (Port 5002) — Swagger: http://localhost:5002/api-docs

All endpoints require `Authorization: Bearer <JWT>` header.

---

### POST `/api/parking/register`
**Role Required: ADMIN**  
Create a new parking space.

**Body (JSON):**
```json
{
  "code": "PKA-001",
  "name": "Main Lot A",
  "totalSpaces": 50,
  "location": "Downtown Kigali",
  "feePerHour": 500
}
```

**Responses:**
- `201` — Parking space registered
- `400` — Validation error
- `403` — Not an admin
- `409` — Code already exists

---

### GET `/api/parking/available`
**Role Required: Any (ADMIN or ATTENDANT)**  
Returns parking spaces with `available_spaces > 0`. Server-side paginated.

**Query Params:**
| Param | Default | Description |
|-------|---------|-------------|
| `page` | `1` | Page number |
| `limit` | `10` | Results per page |

**Response `200`:**
```json
{
  "data": [ { "id": 1, "code": "PKA-001", "available_spaces": 42, ... } ],
  "pagination": { "total": 5, "page": 1, "limit": 10, "totalPages": 1 }
}
```

---

### POST `/api/parking/entry`
**Role Required: Any**  
Register a car's entry. Decrements `available_spaces`. Generates a unique ticket.

**Body (JSON):**
```json
{
  "plateNumber": "RAA 123 A",
  "parkingCode": "PKA-001"
}
```

**Response `201`:**
```json
{
  "message": "Car entry registered...",
  "ticket": {
    "ticket_number": "TKT-A1B2C3D4",
    "plate_number": "RAA 123 A",
    "entry_time": "2026-05-28T08:00:00.000Z",
    "parkingName": "Main Lot A",
    "feePerHour": "500.00"
  }
}
```

---

### POST `/api/parking/exit`
**Role Required: Any**  
Process a car's exit. Computes `ceil(ms / 3600000)` hours, calculates `hours × feePerHour`. Increments `available_spaces`.

**Body (JSON):**
```json
{ "ticketNumber": "TKT-A1B2C3D4" }
```

**Response `200`:**
```json
{
  "bill": {
    "ticket_number": "TKT-A1B2C3D4",
    "plate_number": "RAA 123 A",
    "entry_time": "...",
    "exit_time": "...",
    "hoursParked": 3,
    "feePerHour": "500.00",
    "chargedAmount": "1500.00"
  }
}
```

---

### GET `/api/parking/reports`
**Role Required: ADMIN**  
Fetch all car entry/exit records with optional date filtering. Server-side paginated.

**Query Params:**
| Param | Type | Description |
|-------|------|-------------|
| `startDate` | `YYYY-MM-DD` | Filter entries from this date |
| `endDate` | `YYYY-MM-DD` | Filter entries up to this date |
| `page` | integer | Page number (default: 1) |
| `limit` | integer | Results per page (default: 10, max: 100) |

**Response `200`:**
```json
{
  "data": [ { "id": 1, "plate_number": "...", "charged_amount": "1500.00", ... } ],
  "pagination": { "total": 42, "page": 1, "limit": 10, "totalPages": 5 }
}
```

---

## Database Schema

```sql
-- Auth Service DB
CREATE TABLE users (
  id          SERIAL PRIMARY KEY,
  first_name  VARCHAR(100)  NOT NULL,
  last_name   VARCHAR(100)  NOT NULL,
  email       VARCHAR(255)  UNIQUE NOT NULL,
  password    VARCHAR(255)  NOT NULL,   -- bcrypt hash
  role        VARCHAR(20)   NOT NULL DEFAULT 'ATTENDANT'
                            CHECK (role IN ('ADMIN','ATTENDANT')),
  created_at  TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);

-- Parking Service DB
CREATE TABLE parking_spaces (
  id               SERIAL PRIMARY KEY,
  code             VARCHAR(50)    UNIQUE NOT NULL,
  name             VARCHAR(255)   NOT NULL,
  total_spaces     INTEGER        NOT NULL,
  available_spaces INTEGER        NOT NULL,
  location         VARCHAR(255)   NOT NULL,
  fee_per_hour     NUMERIC(12,2)  NOT NULL,
  created_at       TIMESTAMP      DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE car_entries (
  id              SERIAL PRIMARY KEY,
  plate_number    VARCHAR(30)    NOT NULL,
  parking_code    VARCHAR(50)    NOT NULL REFERENCES parking_spaces(code),
  entry_time      TIMESTAMP      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  exit_time       TIMESTAMP,
  charged_amount  NUMERIC(12,2)  DEFAULT 0,
  ticket_number   VARCHAR(60)    UNIQUE NOT NULL,
  created_at      TIMESTAMP      DEFAULT CURRENT_TIMESTAMP
);
```
