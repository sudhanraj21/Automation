# AI-QA-Guardian

> **AI-Powered Website Health Monitoring and QA Intelligence Platform**

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     AI-QA-Guardian                          │
├────────────┬──────────┬──────────┬──────────┬───────────────┤
│   Config   │  Pages   │ Services │  Tests   │      AI       │
│   Layer    │  (POM)   │  Layer   │  Layer   │  Analysis     │
├────────────┼──────────┼──────────┼──────────┼───────────────┤
│ .env       │ BasePage │ API      │ UI       │ Defect        │
│ playwright │ Home     │ Visual   │ API      │ Analyzer      │
│ tsconfig   │ Login    │ Perf     │ Visual   │ OpenAI/Rules  │
│ eslint     │ Cart     │ A11Y     │ Perf     │ Report Gen    │
├────────────┼──────────┼──────────┤ A11Y     ├───────────────┤
│ Docker     │ Checkout │ AI       │          │  Reports      │
│ GitLab CI  │ Product  │ Logger   │ AI       │ HTML/Allure   │
│            │ Search   │ Utils    │          │ JSON/MD       │
└────────────┴──────────┴──────────┴──────────┴───────────────┘
```

## Why It Was Built

Modern companies deploy code multiple times per day. Traditional QA processes cannot keep pace with continuous delivery. Issues like broken login pages, failed APIs, UI shifts, accessibility problems, and slow pages often go undetected until customers complain.

**AI-QA-Guardian** solves this by providing a comprehensive, automated quality monitoring platform that:

- Continuously validates live websites from UI, API, visual, accessibility, and performance perspectives
- Generates AI-powered defect analysis with root cause, business impact, and recommended fixes
- Provides enterprise-grade reporting for compliance and audit requirements
- Integrates seamlessly into CI/CD pipelines

## Real Business Value

| Area | Value |
|------|-------|
| **Cost Reduction** | Eliminates manual regression testing, saving 60-80% QA effort |
| **Speed** | Detects issues within minutes of deployment, not days |
| **Compliance** | Automated accessibility and visual regression for regulatory compliance |
| **Revenue Protection** | Catches checkout failures before customers encounter them |
| **Data-Driven** | Performance trends enable proactive capacity planning |

## Key Features

- **UI Automation** - Customer journey testing with Page Object Model
- **API Testing** - Contract validation, schema checks, health monitoring
- **Visual Regression** - Pixel-level screenshot comparison with diff generation
- **Performance Testing** - FCP, LCP, DOM content, slowest request tracking
- **Accessibility Testing** - axe-core integration for WCAG compliance
- **AI Defect Analysis** - OpenAI-powered or rules-based intelligent analysis
- **CI/CD Integration** - GitLab CI pipeline with artifact publishing
- **Docker Support** - Fully containerized for consistent execution

## Scalability

- **Horizontal**: Run tests in parallel across multiple workers/browsers
- **Vertical**: Add more test scenarios without framework changes
- **Multi-Environment**: Switch between dev/staging/prod via config
- **Multi-Site**: Extend to monitor multiple applications simultaneously
- **Extensible Plugin Architecture**: Add custom services and validators

## Quick Start

```bash
cp .env.example .env
# Edit .env with your target URLs

npm install
npx playwright install chromium

# Run all tests
npm run test:all

# Run specific suites
npm run test:ui
npm run test:api
npm run test:visual
npm run test:performance
npm run test:accessibility

# Generate AI defect report
npm run test:ai
```

### Docker

```bash
docker build -t ai-qa-guardian .
docker run --rm ai-qa-guardian
```

## Project Structure

```
ai-qa-guardian/
├── src/
│   ├── config/          # Configuration files
│   ├── pages/           # Page Object Models
│   ├── services/        # Business logic services
│   ├── tests/
│   │   ├── ui/         # UI automation tests
│   │   ├── api/        # API validation tests
│   │   ├── visual/     # Visual regression tests
│   │   ├── performance/ # Performance metrics tests
│   │   └── accessibility/ # Accessibility audit tests
│   ├── utils/          # Utilities and logger
│   └── ai/             # AI defect analysis engine
├── reports/            # Generated reports
├── visual-baseline/    # Baseline screenshots
├── visual-current/     # Current screenshots
├── visual-diff/        # Visual diff output
├── playwright.config.ts
├── Dockerfile
├── .gitlab-ci.yml
└── package.json
```

## How It Works in Banking

- Monitor online banking login flows for availability
- Validate transaction API responses against SLAs
- Detect visual regressions in account summary dashboards
- Ensure accessibility compliance for digital banking
- Track performance of payment processing pages
- AI analysis of failures with severity for incident response

## How It Works in Healthcare

- Validate patient portal login and authentication
- Monitor FHIR API endpoints for data integrity
- Ensure HIPAA compliance through accessibility standards
- Detect UI changes in electronic health record systems
- Performance monitoring of critical lab result pages

## How It Works in SaaS

- Multi-tenant login flow validation
- API contract monitoring for integrations
- Visual regression for UI component library
- Performance SLA tracking for customer-facing dashboards
- Accessibility compliance for enterprise customers
- AI-driven defect triage and prioritization

## Reports

The platform generates multiple report types:

- **HTML Report**: Interactive Playwright HTML report with traces and videos
- **Allure Report**: Rich test reporting with trends and categories
- **Performance Report**: JSON with page load metrics and trends
- **Accessibility Report**: HTML/JSON with WCAG violations details
- **AI Defect Report**: Markdown with severity, root cause, and recommendations

## CI/CD Pipeline

The GitLab CI pipeline runs in stages:

1. **Setup** - Install dependencies
2. **Lint** - Code quality checks
3. **UI Tests** - Customer journey validation
4. **API Tests** - API contract and health checks
5. **Visual Tests** - Screenshot comparison
6. **Accessibility Tests** - WCAG compliance audit
7. **Performance Tests** - Load time metrics
8. **AI Analysis** - Intelligent defect report
9. **Report** - Consolidate artifacts
10. **Pages** - Publish reports (main branch only)

---

*Built by Principal QA Architects for enterprise-grade quality assurance.*
