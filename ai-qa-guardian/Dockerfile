FROM mcr.microsoft.com/playwright:v1.48.0-jammy

WORKDIR /app

RUN apt-get update && apt-get install -y \
    git \
    curl \
    wget \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci --only=production || npm install

COPY tsconfig.json ./
COPY playwright.config.ts ./
COPY .env.example ./.env
COPY src/ ./src/
COPY visual-baseline/ ./visual-baseline/ 2>/dev/null || true

RUN npx playwright install chromium || true

RUN npm install && npx playwright install chromium

RUN mkdir -p screenshots visual-current visual-diff reports logs allure-results playwright-report

RUN npx playwright test --list 2>/dev/null || echo "No tests configured yet"

ENV HEADLESS=true
ENV BASE_URL=https://example.com
ENV NODE_ENV=production

VOLUME ["/app/screenshots", "/app/reports", "/app/visual-current", "/app/visual-diff"]

CMD ["npx", "playwright", "test", "--config=playwright.config.ts"]
