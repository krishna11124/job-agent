FROM node:18-slim

# Install sqlite3 and native dependencies
RUN apt-get update && apt-get install -y python3 build-essential pkg-config && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
# Force rebuild of native modules for target platform
RUN npm install --build-from-source

COPY . .

# Create data directory
RUN mkdir -p /app/data

EXPOSE 8080

CMD ["node", "server.js"]
