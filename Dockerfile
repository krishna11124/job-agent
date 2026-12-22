FROM node:18-slim

# Install system dependencies for native builds
RUN apt-get update && apt-get install -y \
    python3 \
    build-essential \
    pkg-config \
    libc6 \
    libstdc++6 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy package files and install dependencies
COPY package*.json ./
# Clear node_modules to ensure no Mac binaries are copied
RUN rm -rf node_modules && npm install --build-from-source

COPY . .

# Ensure data directory exists
RUN mkdir -p /app/data

EXPOSE 8080

CMD ["node", "server.js"]
