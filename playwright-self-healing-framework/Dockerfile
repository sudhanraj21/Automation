FROM mcr.microsoft.com/playwright:v1.48.0-jammy

WORKDIR /app

RUN apt-get update && apt-get install -y \
    git curl wget \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm ci || npm install

COPY tsconfig.json ./
COPY playwright.config.ts ./
COPY .env.example ./.env
COPY src/ ./src/
COPY sample-app/ ./sample-app/

RUN npx playwright install chromium

RUN mkdir -p screenshots reports patches logs allure-results playwright-report

EXPOSE 3001 3002

ENV HEADLESS=true
ENV BASE_URL=http://localhost:3001
ENV HEALING_ENABLED=true

CMD npx serve sample-app/original -p 3001 -s & \
    npx serve sample-app/modified -p 3002 -s & \
    sleep 2 && \
    npx playwright test --config=playwright.config.ts
