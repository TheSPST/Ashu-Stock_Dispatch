# Ashu Stock Dispatch System

A modern, responsive web application for managing stock inventory and dispatch challans. Built with React, TypeScript, Vite, Express, and SQLite.

## Features

- **Stock Management**: Track items, SKUs, HSN codes, GST rates, quantities, and reorder levels.
- **Dispatch Challan Creation**: Generate professional dispatch orders, calculate taxes automatically, and deduct stock levels.
- **Challan Numbering**: Automatic financial-year-based serial numbering (e.g. `DC/26-27/0001`).
- **Role-based Authentication**: Separate views and permissions for Admin and Guest accounts.
- **Persistent Storage**: Utilizes SQLite for secure, reliable data persistence.

---

## Getting Started

### Prerequisites

Make sure you have [Node.js](https://nodejs.org/) (v20+) or [Docker](https://www.docker.com/) installed on your machine.

### Option 1: Running with Docker (Recommended for Production)

Docker compiles the application and runs it in production mode. Glibc dependencies (e.g. for SQLite) are compiled from source inside the container automatically.

1. **Start the containers** in the background:
   ```bash
   docker compose up --build -d
   ```
2. **Access the application**:
   - URL: [http://localhost:8080](http://localhost:8080)
   - Admin Login: `admin` / `admin123`
   - Guest Login: `guest` / `guest123`
3. **Stop the container**:
   ```bash
   docker compose down
   ```
4. **View logs**:
   ```bash
   docker compose logs -f
   ```

Data is persisted on your host machine inside the `./data` folder.

---

### Option 2: Running Locally (For Development)

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Start the development servers** (runs Vite frontend and Express API concurrently):
   ```bash
   npm run dev
   ```
3. **Access the application**:
   - URL: [http://localhost:5173](http://localhost:5173) (Proxies `/api` requests to backend on port `8080`)
   - Credentials are the same as above.

---

## Project Structure

- `src/components/`: Shared React UI components
- `src/services/`: Frontend API service client integrations
- `src/backend/`: Express server, JWT authentication, and SQLite database migration scripts
- `data/`: SQLite database storage (`inventory.db`) and image uploads (ignored in Git)
