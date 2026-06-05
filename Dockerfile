# --- Build Stage ---
FROM node:20-slim AS builder
WORKDIR /app

# Install build tools for compiling native C/C++ modules
RUN apt-get update && apt-get install -y \
    python3 \
    make \
    g++ \
    && rm -rf /var/lib/apt/lists/*

# Copy package files and install all dependencies
COPY package*.json ./
RUN npm install

# Rebuild sqlite3 from source to match the container's glibc version
RUN npm rebuild sqlite3 --build-from-source

# Copy source code and build project (compiles backend and bundles frontend)
COPY . .
RUN npm run build

# Prune devDependencies to keep only production dependencies in node_modules
RUN npm prune --production

# --- Production Runner Stage ---
FROM node:20-slim AS runner
WORKDIR /app
ENV NODE_ENV=production

# Copy package files (needed for npm scripts if run, though we run node directly)
COPY package*.json ./

# Copy production node_modules from builder stage
COPY --from=builder /app/node_modules ./node_modules

# Copy compiled files and built frontend files from builder stage
COPY --from=builder /app/dist ./dist

# Create local data directory for persistent SQLite database and image uploads
RUN mkdir -p /app/data

# Environment configuration
ENV PORT=8080
ENV DB_PATH=/app/data/inventory.db
ENV UPLOAD_DIR=/app/data/uploads

# Expose port
EXPOSE 8080

# Run Express server directly using node
CMD ["node", "dist/backend/server.js"]


