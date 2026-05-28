"""AI-powered data quality report generator."""
import os
import json
from typing import List, Dict, Any, Optional
from pathlib import Path
from datetime import datetime


class AiQualityReport:
    def __init__(self):
        self.use_openai = bool(os.getenv('OPENAI_API_KEY'))
        self.api_key = os.getenv('OPENAI_API_KEY', '')

    def generate_report(
        self,
        source_results: List[Dict[str, Any]],
        reconciliation_results: List[Dict[str, Any]],
        kpi_results: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        if self.use_openai:
            return self._generate_with_openai(source_results, reconciliation_results, kpi_results)
        return self._generate_with_rules(source_results, reconciliation_results, kpi_results)

    def _generate_with_rules(
        self,
        source_results: List[Dict[str, Any]],
        reconciliation_results: List[Dict[str, Any]],
        kpi_results: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        defects = []

        for r in source_results:
            if r.get('status') == 'FAIL':
                severity = r.get('severity', 'medium')
                defects.append({
                    'area': 'Source Data',
                    'severity': severity.upper(),
                    'check': r.get('check_name', ''),
                    'table': r.get('table', ''),
                    'message': r.get('message', ''),
                    'business_impact': self._get_business_impact('source', severity),
                    'root_cause': self._analyze_root_cause('source', r),
                    'recommended_fix': self._get_recommended_fix('source', r),
                })

        for r in reconciliation_results:
            if r.get('status') == 'MISMATCH':
                defects.append({
                    'area': 'Reconciliation',
                    'severity': 'HIGH',
                    'check': r.get('check_name', ''),
                    'metric': r.get('metric', ''),
                    'message': r.get('message', ''),
                    'business_impact': 'Inconsistent data across systems may lead to incorrect business decisions',
                    'root_cause': f"Mismatch between {r.get('source_a')} and {r.get('source_b')} for {r.get('metric')}",
                    'recommended_fix': 'Investigate ETL pipeline and data synchronization process',
                })

        for r in kpi_results:
            if r.get('status') == 'FAIL':
                defects.append({
                    'area': 'KPI',
                    'severity': 'CRITICAL',
                    'kpi': r.get('kpi_name', ''),
                    'message': r.get('message', ''),
                    'business_impact': f"KPI {r.get('kpi_name')} is inaccurate, may lead to incorrect business decisions",
                    'root_cause': f"KPI {r.get('kpi_name')} mismatch: expected {r.get('expected_value')}, actual {r.get('actual_value')}",
                    'recommended_fix': 'Recalculate KPI metric, verify data pipeline integrity',
                })

        critical_count = sum(1 for d in defects if d['severity'] == 'CRITICAL')
        high_count = sum(1 for d in defects if d['severity'] == 'HIGH')

        return {
            'timestamp': datetime.now().isoformat(),
            'summary': f"Found {len(defects)} data quality issues: {critical_count} critical, {high_count} high",
            'overall_health': 'CRITICAL' if critical_count > 0 else 'WARNING' if high_count > 0 else 'HEALTHY',
            'defects': defects,
            'recommendations': self._generate_recommendations(defects),
        }

    def _generate_with_openai(
        self,
        source_results: List[Dict[str, Any]],
        reconciliation_results: List[Dict[str, Any]],
        kpi_results: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        try:
            from openai import OpenAI
            client = OpenAI(api_key=self.api_key)

            prompt = f"""
            Analyze the following data quality validation results and generate a structured defect report:

            Source Validation Results:
            {json.dumps(source_results, indent=2)}

            Reconciliation Results:
            {json.dumps(reconciliation_results, indent=2)}

            KPI Validation Results:
            {json.dumps(kpi_results, indent=2)}

            For each issue, provide: severity (CRITICAL/HIGH/MEDIUM/LOW), root cause, business impact, and recommended fix.
            """

            response = client.chat.completions.create(
                model=os.getenv('OPENAI_MODEL', 'gpt-4'),
                messages=[
                    {
                        'role': 'system',
                        'content': 'You are a Senior Data QA Engineer. Analyze data quality issues and generate structured reports with business impact analysis.',
                    },
                    {'role': 'user', 'content': prompt},
                ],
                temperature=0.3,
                max_tokens=2000,
            )

            content = response.choices[0].message.content
            return {
                'timestamp': datetime.now().isoformat(),
                'summary': 'AI-powered analysis complete',
                'overall_health': 'REVIEW_REQUIRED',
                'defects': [{
                    'area': 'AI Analysis',
                    'severity': 'MEDIUM',
                    'message': content[:500] if content else 'Analysis available',
                    'root_cause': 'See AI analysis details',
                    'business_impact': 'Review recommended',
                    'recommended_fix': 'Review AI recommendations',
                }],
                'recommendations': ['Review AI analysis for detailed recommendations'],
            }
        except Exception as e:
            return self._generate_with_rules(source_results, reconciliation_results, kpi_results)

    def _get_business_impact(self, area: str, severity: str) -> str:
        impacts = {
            'source': {
                'critical': 'Data integrity issue may cause cascading failures in downstream systems',
                'high': 'Data quality issue may affect reporting accuracy',
                'medium': 'Minor data quality issue, limited business impact',
                'low': 'Cosmetic issue, no immediate business impact',
            }
        }
        return impacts.get(area, {}).get(severity, 'Data quality issue detected')

    def _analyze_root_cause(self, area: str, result: Dict[str, Any]) -> str:
        if result.get('check_name') == 'null_check':
            return f"NULL values found in {result.get('table')}.{result.get('details', {}).get('column', 'unknown')}"
        if result.get('check_name') == 'duplicate_check':
            return f"Duplicate records found in {result.get('table')}"
        if result.get('check_name') == 'referential_integrity':
            return f"Orphan records found in {result.get('table')}"
        if result.get('check_name') == 'status_values':
            return f"Invalid status values in {result.get('table')}"
        return f"Validation check failed: {result.get('message', 'Unknown error')}"

    def _get_recommended_fix(self, area: str, result: Dict[str, Any]) -> str:
        if result.get('check_name') == 'null_check':
            return f"Update source system to enforce NOT NULL constraint on {result.get('details', {}).get('column', 'column')}"
        if result.get('check_name') == 'duplicate_check':
            return f"Add unique constraint on primary key in {result.get('table')} and remove duplicates"
        if result.get('check_name') == 'referential_integrity':
            return f"Add foreign key constraints and clean up orphan records in {result.get('table')}"
        if result.get('check_name') == 'status_values':
            return f"Add CHECK constraint for valid status values in {result.get('table')}"
        return 'Review data pipeline and apply data quality fixes'

    def _generate_recommendations(self, defects: List[Dict[str, Any]]) -> List[str]:
        recs = set()
        for d in defects:
            recs.add(d.get('recommended_fix', ''))
        if any(d['severity'] == 'CRITICAL' for d in defects):
            recs.add('Critical data quality issues detected - immediate remediation required')
        if any(d['area'] == 'Reconciliation' for d in defects):
            recs.add('Review ETL pipelines for data synchronization issues')
        return list(recs)

    def save_markdown_report(self, report: Dict[str, Any], output_path: Path):
        severity_icons = {'CRITICAL': '🔴', 'HIGH': '🟠', 'MEDIUM': '🟡', 'LOW': '🟢'}

        md = f"""# AI Data Quality Report

**Generated:** {report['timestamp']}

## Summary

{report['summary']}

**Overall Health:** {report['overall_health']}

## Defect Details

"""
        for defect in report.get('defects', []):
            icon = severity_icons.get(defect.get('severity', 'MEDIUM'), '⚪')
            md += f"""### {icon} [{defect['severity']}] {defect['area']}

| Field | Value |
|-------|-------|
| **Root Cause** | {defect.get('root_cause', 'N/A')} |
| **Business Impact** | {defect.get('business_impact', 'N/A')} |
| **Recommended Fix** | {defect.get('recommended_fix', 'N/A')} |

"""

        if report.get('recommendations'):
            md += """## Recommendations

"""
            for rec in report['recommendations']:
                md += f"- {rec}\n"

        md += "\n---\n*Generated by DataGuard-QA AI Analysis Engine*\n"

        output_path.parent.mkdir(parents=True, exist_ok=True)
        with open(output_path, 'w') as f:
            f.write(md)

        print(f"AI data quality report saved: {output_path}")


def generate_report():
    """CLI entry point for AI report generation."""
    import json
    from pathlib import Path

    base_dir = Path(__file__).resolve().parent.parent.parent
    reports_dir = base_dir / "reports"
    reports_dir.mkdir(parents=True, exist_ok=True)

    source_results = []
    recon_results = []
    kpi_results = []

    for path in [
        (base_dir / "reports" / "source-validation-results.json", source_results),
        (base_dir / "reports" / "reconciliation-results.json", recon_results),
        (base_dir / "reports" / "kpi-results.json", kpi_results),
    ]:
        if path[0].exists():
            with open(path[0]) as f:
                path[1].extend(json.load(f))

    if not any([source_results, recon_results, kpi_results]):
        print("No validation results found. Run tests first to generate results.")
        return

    analyzer = AiQualityReport()
    report = analyzer.generate_report(source_results, recon_results, kpi_results)
    analyzer.save_markdown_report(report, reports_dir / "AI_Data_Quality_Report.md")

    with open(reports_dir / "ai-report.json", "w") as f:
        json.dump(report, f, indent=2)

    print("AI report generation complete.")


if __name__ == "__main__":
    generate_report()
