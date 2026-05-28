# DataGuard-QA

> **Automated Data Quality, Reconciliation, and KPI Validation Platform**

---

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        DataGuard-QA                              │
├──────────────┬───────────────┬──────────────┬───────────────────┤
│ Source Layer │   ETL Layer   │ KPI Layer    │  Validation Layer │
├──────────────┼───────────────┼──────────────┼───────────────────┤
│ SQLite DB    │ CSV Exports   │ Aggregations  │ Source Validator  │
│ Customers    │ Region Aggr.  │ Revenue       │ Recon Validator   │
│ Products     │ Daily Aggr.   │ Rates         │ KPI Validator     │
│ Transactions │ Status Counts │ Volumes       │ Rules Engine      │
│ Regions      │               │ Fraud Rate    │ Drift Detector    │
├──────────────┴───────────────┴──────────────┼───────────────────┤
│          AI Analysis (OpenAI/Rules)          │   Reports         │
│          Data Drift Detection                │   HTML/JSON/MD    │
│          Trend Analysis                      │   AI Report       │
└─────────────────────────────────────────────┴───────────────────┘
```

## Business Problem

Executives make decisions using dashboards. Incorrect KPIs can cause:
- Wrong financial decisions
- Compliance violations
- Incorrect reporting
- Lost revenue

**DataGuard-QA** detects dashboard inaccuracies automatically by validating source systems, ETL pipelines, KPI calculations, and dashboard outputs.

## How Data Testing Works

1. **Source Validation** - Validates raw data integrity (nulls, duplicates, referential integrity, status values, dates, amounts)
2. **Reconciliation** - Compares data across SQLite → CSV → Dashboard JSON to ensure consistency
3. **KPI Validation** - Verifies calculated metrics (approval rate, revenue, fraud rate) match expected values
4. **AI Analysis** - Generates intelligent defect reports with business impact and recommended fixes
5. **Data Drift** - Detects metric drift over time and analyzes trends

## How Dashboard Testing Works

The framework simulates a complete data pipeline:
1. **Source System** (SQLite) - Raw transaction data
2. **ETL Process** (CSV) - Aggregated exports
3. **Semantic Layer** - Business logic applied
4. **Dashboard Output** (JSON) - Final KPI presentation
5. **Validation** - Each layer is compared and verified

## How Power BI / Azure Data Factory / Fabric Testing Works

### Power BI
- Validate data source connections and refresh status
- Compare Power BI measure calculations against source SQL
- Verify row-level security filters produce correct results
- Test DAX formulas against known expected values

### Azure Data Factory
- Validate pipeline execution status and row counts
- Compare source vs sink data completeness
- Verify data type mappings and transformations
- Test schedule triggers and dependency chains

### Microsoft Fabric
- Validate Lakehouse tables against source systems
- Verify Notebook transformations produce correct results
- Compare semantic model measures with calculated KPIs
- Test Dataflow Gen2 transformation logic

## How This Works in Banking

- Validate daily transaction reconciliation between core banking and data warehouse
- Verify KPI calculations for NIM (Net Interest Margin), ROA, NPA ratios
- Detect drift in customer acquisition metrics
- Ensure regulatory compliance reporting accuracy (Basel III, IFRS 9)
- Validate fraud detection model output against expected thresholds

## Quick Start

```bash
pip install -r requirements.txt

# Seed test data
python src/source/seed_data.py

# Run all validations
python -m pytest tests/ -v

# Run specific test suites
python -m pytest tests/test_source_validation.py -v
python -m pytest tests/test_reconciliation.py -v
python -m pytest tests/test_kpi_validation.py -v

# Run full pipeline with reports
python -m pytest tests/test_full_pipeline.py -v

# Generate AI report
python src/ai/generate_report.py
```

### Docker

```bash
docker build -t data-guard-qa .
docker run --rm data-guard-qa
```

## Project Structure

```
data-guard-qa/
├── src/
│   ├── source/           # Data seeding and source management
│   ├── validation/       # Validation engines
│   │   ├── source_validator.py      # Source data checks
│   │   ├── reconciliation_validator.py  # Cross-source comparison
│   │   ├── kpi_validator.py         # KPI verification
│   │   ├── rules_engine.py          # YAML-driven rules
│   │   ├── drift_detector.py        # Data drift & trends
│   │   └── report_generator.py      # HTML/JSON reports
│   ├── ai/               # AI quality report generation
│   └── dashboard/        # Dashboard simulation
├── tests/                # Test suites
├── data/                 # Generated data
├── reports/              # Generated reports
├── config/               # YAML validation rules
├── Dockerfile
├── .gitlab-ci.yml
└── requirements.txt
```

## Data Flow

```
Source SQLite DB
      │
      ├── CSV Export (Source Layer)
      │         │
      │         ├── Region Aggregation (ETL Layer)
      │         └── Daily Aggregation (ETL Layer)
      │
      ├── Dashboard JSON (Dashboard Layer)
      │         │
      │         ├── Summary KPIs
      │         ├── Region Breakdown
      │         ├── Status Breakdown
      │         └── Daily Volume
      │
      └── Validation Engine
                │
                ├── Source Validator  →  Null/Duplicate/FK/Status/Date/Amount
                ├── Recon Validator   →  Row counts/Totals/Region/Status
                ├── KPI Validator     →  Rates/Revenue/Volume/Fraud
                ├── Rules Engine      →  YAML-configured checks
                └── Drift Detector    →  Trend analysis/Historical comparison
```

## CI/CD Pipeline

1. **Setup** - Install dependencies
2. **Seed** - Generate test data
3. **Source Validation** - Data integrity checks
4. **Reconciliation** - Cross-source comparison
5. **KPI Validation** - Metric verification
6. **AI Report** - Intelligent analysis
7. **Report** - Consolidate artifacts
8. **Pages** - Publish reports

---

*Built by Senior Data QA Architects for enterprise-grade data quality assurance.*
