# DOSSIER - Database VM Documentation

## Oceanna George

**Database Administrator (DB VM)**

Responsibilities included:

- PostgreSQL installation and configuration
- Database creation and management
- User and permission management
- Backend connectivity support
- Database security configuration
- Logging implementation
- Database schema creation for DOSSIER

---

# Database Creation

Connected to PostgreSQL:

```bash
sudo -u postgres psql
```

Created the project database:

```sql
CREATE DATABASE milstone2;
```

Connected to the database:

```sql
\c milstone2
```

---

# Database User Creation

Created the backend application account:

```sql
CREATE USER appuser
WITH PASSWORD '********';
```

Granted database access:

```sql
GRANT CONNECT ON DATABASE milstone2 TO appuser;
```

---

# Users Table

Purpose:

Stores all registered DOSSIER users.

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(30) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

Milestone 3 additions:

```sql
ALTER TABLE users
ADD COLUMN is_verified BOOLEAN DEFAULT FALSE;
```

```sql
ALTER TABLE users
ADD COLUMN verification_token TEXT;
```

Purpose:

- User registration
- Login authentication
- Email verification
- Secure password storage

---

# Portfolios Table

Purpose:

Stores portfolio information created by users.

```sql
CREATE TABLE portfolios (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    title VARCHAR(100) NOT NULL,
    bio TEXT,
    linkedin_url TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

Purpose:

- User portfolio pages
- Career information
- LinkedIn profile references

---

# Comments Table

Purpose:

Stores user comments and portfolio reviews.

```sql
CREATE TABLE comments (
    id SERIAL PRIMARY KEY,
    portfolio_id INTEGER REFERENCES portfolios(id),
    user_id INTEGER REFERENCES users(id),
    comment_text TEXT NOT NULL,
    rating INTEGER CHECK (rating BETWEEN 1 AND 5),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

Purpose:

- Portfolio feedback
- Review system
- User engagement

---

# Audit Logs Table

Purpose:

Stores custom application logs.

```sql
CREATE TABLE audit_logs (
    id SERIAL PRIMARY KEY,
    username VARCHAR(30),
    action TEXT,
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

Examples:

- User Registered
- User Login
- Comment Added
- Portfolio Created
- Portfolio Exported
- Portfolio Imported

---

# Exported Portfolios Table

Purpose:

Tracks portfolio exports.

```sql
CREATE TABLE exported_portfolios (
    id SERIAL PRIMARY KEY,
    portfolio_id INTEGER REFERENCES portfolios(id),
    export_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    filename TEXT
);
```

Purpose:

- Export tracking
- Portfolio backup support
- Import/export functionality

---

# Permission Management

Granted application access:

```sql
GRANT ALL PRIVILEGES
ON ALL TABLES IN SCHEMA public
TO appuser;
```

```sql
GRANT ALL PRIVILEGES
ON ALL SEQUENCES IN SCHEMA public
TO appuser;
```

Configured default future permissions:

```sql
ALTER DEFAULT PRIVILEGES IN SCHEMA public
GRANT ALL PRIVILEGES ON TABLES TO appuser;
```

```sql
ALTER DEFAULT PRIVILEGES IN SCHEMA public
GRANT ALL PRIVILEGES ON SEQUENCES TO appuser;
```

---

# Network Connectivity

Database hosted on Oceanna's Database VM.

Connectivity established using:
- Tailscale private network
- Backend VM access control
- PostgreSQL remote connection support

PostgreSQL verification:

```bash
sudo ss -tulpn | grep 5432
```

---

# Firewall Configuration

Implemented UFW firewall.

Default policy:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
```

Allowed Backend VM database access:

```bash
sudo ufw allow from BACKEND_IP to any port 5432 proto tcp
```

Security objective:

- Least privilege principle
- Backend-only database access
- Protected database services

---

# Password Security

Passwords are never stored in plaintext.

Backend stores:

```text
bcrypt password hashes
```

Database stores:

```text
$2b$10...
```

Password hashing helps protect user accounts in the event of database compromise.

---

# Logging

System Logs:

```bash
journalctl -u postgresql
```

Custom Logs:

```bash
~/logs/dossier-db.log
```

Example:

```text
2026-11-20 14:10:00 - Database Started
2026-11-20 14:20:00 - Backend Connected
2026-11-20 15:05:00 - Portfolios Table Created
```

Log forwarding configured through:

```bash
rsyslog
```

Forwarded to centralized Logging VM.
---

# Database Verification Commands

Show databases:

```sql
\l
```

Show users:

```sql
\du
```

Show tables:

```sql
\dt
```

View users:

```sql
SELECT * FROM users;
```

View portfolios:

```sql
SELECT * FROM portfolios;
```

View comments:

```sql
SELECT * FROM comments;
```

View audit logs:

```sql
SELECT * FROM audit_logs;
```