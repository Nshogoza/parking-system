# Parking Management System

A full-stack parking management platform built with a microservices architecture. It supports two user roles — **Admin** and **Attendant** — and handles everything from car entry/exit tracking to billing and reporting.

---

## Architecture

```
parking-system/
├── api-gateway/       # Single entry point — proxies requests (Port 5000)
├── auth-service/      # User authentication & OTP verification (Port 5001)
├── parking-service/   # Parking spaces, entries, exits & billing (Port 5002)
├── frontend/          # React SPA (Port 3000)
├── install-all.bat    # One-command dependency installer
├── start-all.bat      # One-command service launcher
└── ROUTES.md          # Full API reference
```

**Request flow:**

```
Browser (3000) → API Gateway (5000) → Auth Service (5001)
                                    → Parking Service (5002)
```

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, React Router 6, Axios, Tailwind CSS |
| API Gateway | Node.js, Express, express-http-proxy |
| Auth Service | Node.js, Express, PostgreSQL, JWT, bcryptjs, Nodemailer |
| Parking Service | Node.js, Express, PostgreSQL, UUID |
| API Docs | Swagger / OpenAPI |
| Dev Tools | Nodemon |

---

## Features

### Admin
- Register new parking spaces (code, name, location, capacity, hourly rate)
- Manage and view all parking spaces
- View entry/exit reports with date-range filtering and pagination
- Register car entries and process exits

### Attendant
- Browse available parking spaces
- Register car entries (generates unique ticket numbers)
- Process car exits (calculates and displays billing)

### Authentication
- Signup with email OTP verification (10-minute expiry)
- JWT-based sessions (24-hour tokens)
- Role-based access control (ADMIN / ATTENDANT)
- Automatic logout on token expiry

### Billing Logic
| Duration | Charged As |
|---|---|
| < 30 minutes | 0.5 hours (minimum) |
| 30 min – < 60 min | 1 hour |
| Exact multiples of 60 min | Exact hours |
| > 60 min with remainder ≥ 30 min | Rounded up to next hour |
| > 60 min with remainder < 30 min | 0.5 hours added |

---

## Database Schema

### Auth Service (`users`)
```sql
CREATE TABLE users (
  id            SERIAL PRIMARY KEY,
  first_name    VARCHAR(100) NOT NULL,
  last_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(255) UNIQUE NOT NULL,
  password      VARCHAR(255) NOT NULL,
  role          VARCHAR(50) DEFAULT 'ATTENDANT',
  is_verified   BOOLEAN DEFAULT FALSE,
  otp_code      VARCHAR(10),
  otp_expires_at TIMESTAMP,
  created_at    TIMESTAMP DEFAULT NOW()
);
```

### Parking Service (`parking_spaces`, `car_entries`)
```sql
CREATE TABLE parking_spaces (
  id               SERIAL PRIMARY KEY,
  code             VARCHAR(50) UNIQUE NOT NULL,
  name             VARCHAR(255) NOT NULL,
  total_spaces     INTEGER NOT NULL CHECK (total_spaces > 0),
  available_spaces INTEGER NOT NULL CHECK (available_spaces >= 0),
  location         VARCHAR(255),
  fee_per_hour     DECIMAL(10,2) NOT NULL CHECK (fee_per_hour >= 0),
  created_at       TIMESTAMP DEFAULT NOW()
);

CREATE TABLE car_entries (
  id             SERIAL PRIMARY KEY,
  plate_number   VARCHAR(20) NOT NULL,
  parking_code   VARCHAR(50) NOT NULL,
  entry_time     TIMESTAMP DEFAULT NOW(),
  exit_time      TIMESTAMP,
  charged_amount DECIMAL(10,2),
  ticket_number  UUID UNIQUE NOT NULL,
  created_at     TIMESTAMP DEFAULT NOW()
);
CREATE INDEX idx_car_entries_entry_time ON car_entries(entry_time);
```

---

## API Reference

Full API documentation is available at:
- Auth Service Swagger: `http://localhost:5001/api-docs`
- Parking Service Swagger: `http://localhost:5002/api-docs`

### Key Endpoints

| Method | Path | Role | Description |
|---|---|---|---|
| POST | `/api/auth/signup` | Public | Register a new user |
| POST | `/api/auth/verify-otp` | Public | Verify email with OTP |
| POST | `/api/auth/login` | Public | Login and receive JWT |
| POST | `/api/parking/register` | ADMIN | Create a parking space |
| GET | `/api/parking/available` | Any | List available spaces (paginated) |
| POST | `/api/parking/entry` | Any | Register a car entry |
| POST | `/api/parking/exit` | Any | Process car exit and billing |
| GET | `/api/parking/reports` | ADMIN | Reports with date filtering |

See [`ROUTES.md`](./ROUTES.md) for full request/response examples.

---

## Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [PostgreSQL](https://www.postgresql.org/) v14+
- An SMTP email account for OTP delivery

### 1. Clone the repository

```bash
git clone https://github.com/Nshogoza/parking-system.git
cd parking-system
```

### 2. Create the database

```sql
CREATE DATABASE parking_db;
```

### 3. Configure environment variables

Each service has its own `.env` file. Create them from the examples below:

**`api-gateway/.env`**
```env
PORT=5000
AUTH_SERVICE_URL=http://localhost:5001
PARKING_SERVICE_URL=http://localhost:5002
```

**`auth-service/.env`**
```env
PORT=5001
DB_HOST=localhost
DB_PORT=5432
DB_NAME=parking_db
DB_USER=your_db_user
DB_PASSWORD=your_db_password
JWT_SECRET=your_jwt_secret
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_email_app_password
```

**`parking-service/.env`**
```env
PORT=5002
DB_HOST=localhost
DB_PORT=5432
DB_NAME=parking_db
DB_USER=your_db_user
DB_PASSWORD=your_db_password
JWT_SECRET=your_jwt_secret
```

### 4. Install dependencies

```bash
# Windows — run the batch script
install-all.bat

# Or manually
cd api-gateway && npm install
cd ../auth-service && npm install
cd ../parking-service && npm install
cd ../frontend && npm install
```

### 5. Start the services

```bash
# Windows — run the batch script (starts all 3 backend services)
start-all.bat

# Then start the frontend in a separate terminal
cd frontend && npm start
```

Or start each service individually:

```bash
# Terminal 1
cd api-gateway && npm run dev

# Terminal 2
cd auth-service && npm run dev

# Terminal 3
cd parking-service && npm run dev

# Terminal 4
cd frontend && npm start
```

### 6. Open the app

- **Frontend:** http://localhost:3000
- **Auth API Docs:** http://localhost:5001/api-docs
- **Parking API Docs:** http://localhost:5002/api-docs
- **Gateway Health:** http://localhost:5000/health

---

## Security

- Passwords hashed with bcryptjs (12 salt rounds)
- JWT tokens expire after 24 hours
- OTP codes expire after 10 minutes
- Input validation via express-validator on all endpoints
- ACID transactions with row-level locking prevent race conditions on concurrent entries/exits

---

## Project Structure Detail

```
api-gateway/
└── server.js              # Proxy routing + CORS + health check

auth-service/
├── server.js              # Express setup + Swagger
├── routes/auth.js         # Signup, verify-otp, login
├── middleware/auth.js     # JWT verification + role check
└── db/init.js             # users table schema

parking-service/
├── server.js              # Express setup + Swagger
├── routes/parking.js      # Spaces, entry, exit, reports
├── middleware/auth.js     # JWT verification + role check
└── db/init.js             # parking_spaces + car_entries schema

frontend/
├── src/
│   ├── App.jsx            # Route definitions
│   ├── context/
│   │   ├── AuthContext.jsx  # Global auth state
│   │   └── ToastContext.jsx # Toast notifications
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── Register.jsx
│   │   ├── VerifyOTP.jsx
│   │   └── Dashboard.jsx  # Main app with role-based tabs
│   ├── components/        # RegisterParking, ManageSpaces, Reports, CarEntry, CarExit, AvailableSpaces
│   └── utils/api.js       # Axios instance with JWT interceptor
└── public/index.html
```

---

## License

MIT
