FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    git curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

RUN mkdir -p reports data/source_data data/etl_data data/dashboard_data data/seed

ENV PYTHONPATH=/app/src
ENV PYTHONDONTWRITEBYTECODE=1

RUN python -m pytest tests/ --collect-only 2>/dev/null || echo "Collection check done"

CMD ["python", "-m", "pytest", "tests/", "--html=reports/test-report.html", "--self-contained-html", "-v"]
