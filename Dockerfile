FROM node:20

# Install Python and system dependencies
RUN apt-get update && apt-get install -y \
    python3 \
    python3-pip \
    python3-dev \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy dependency files
COPY package*.json ./
COPY requirements.txt ./

# Install Node dependencies
RUN npm install

# Install Python dependencies
RUN pip3 install --no-cache-dir -r requirements.txt

# Download NLTK data
RUN python3 -c "import nltk; nltk.download('punkt'); nltk.download('punkt_tab'); nltk.download('stopwords')"

# Copy application files
COPY . .

# Build the application
RUN npm run build

# Verify build output exists
RUN ls -la dist/

# Expose the port
EXPOSE 10000

# Set NODE_ENV
ENV NODE_ENV=production

# Start the application
CMD ["node", "dist/index.js"]
