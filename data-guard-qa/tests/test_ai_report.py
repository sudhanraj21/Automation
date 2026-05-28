"""AI Data Quality Report tests."""
import pytest
from pathlib import Path
from ai.quality_report import AiQualityReport


@pytest.mark.ai
class TestAiReport:
    def test_offline_report_generation(self):
        analyzer = AiQualityReport()
        assert analyzer.use_openai == False

        report = analyzer.generate_report(
            source_results=[
                {'check_name': 'null_check', 'table': 'customers', 'status': 'FAIL', 'severity': 'high', 'message': 'Found NULL values'},
                {'check_name': 'duplicate_check', 'table': 'transactions', 'status': 'PASS', 'severity': 'low', 'message': 'No duplicates'},
            ],
            reconciliation_results=[
                {'check_name': 'row_count', 'source_a': 'SQLite', 'source_b': 'CSV', 'metric': 'Count', 'status': 'MATCH', 'message': 'Match'},
                {'check_name': 'total_amount', 'source_a': 'SQLite', 'source_b': 'Dashboard', 'metric': 'Total', 'status': 'MISMATCH', 'message': 'Mismatch'},
            ],
            kpi_results=[
                {'kpi_name': 'Approval Rate', 'expected_value': 85.0, 'actual_value': 85.0, 'status': 'PASS', 'difference': 0},
                {'kpi_name': 'Total Revenue', 'expected_value': 100000.0, 'actual_value': 95000.0, 'status': 'FAIL', 'difference': 5000},
            ],
        )

        assert 'timestamp' in report
        assert 'summary' in report
        assert 'defects' in report
        assert len(report['defects']) > 0
        assert report['overall_health'] in ['HEALTHY', 'WARNING', 'CRITICAL']

        print(f"\nAI Report Summary: {report['summary']}")
        print(f"Overall Health: {report['overall_health']}")
        print(f"Defects found: {len(report['defects'])}")

    def test_report_markdown_output(self, tmp_path: Path, reports_dir: Path):
        analyzer = AiQualityReport()

        report = analyzer.generate_report(
            source_results=[
                {'check_name': 'null_check', 'table': 'transactions', 'status': 'FAIL', 'severity': 'critical', 'message': 'Null values found in amount'},
            ],
            reconciliation_results=[],
            kpi_results=[],
        )

        output_path = reports_dir / "AI_Data_Quality_Report.md"
        analyzer.save_markdown_report(report, output_path)

        assert output_path.exists()
        content = output_path.read_text()
        assert 'AI Data Quality Report' in content
        assert report['summary'] in content or report['summary'][:20] in content
        print(f"Markdown report generated: {output_path}")

    def test_report_offline_mode_details(self):
        analyzer = AiQualityReport()

        report = analyzer.generate_report(
            source_results=[
                {'check_name': 'null_check', 'table': 'customers', 'status': 'FAIL', 'severity': 'critical', 'message': 'NULL values in email'},
                {'check_name': 'referential_integrity', 'table': 'transactions', 'status': 'FAIL', 'severity': 'critical', 'message': 'Orphan records'},
            ],
            reconciliation_results=[
                {'check_name': 'row_count', 'source_a': 'SQLite', 'source_b': 'CSV', 'metric': 'Row Count', 'status': 'MATCH', 'message': 'Match'},
            ],
            kpi_results=[
                {'kpi_name': 'Fraud Rate', 'expected_value': 5.0, 'actual_value': 8.5, 'status': 'FAIL', 'difference': 3.5},
            ],
        )

        assert len(report['defects']) > 0
        assert len(report['recommendations']) > 0

        for defect in report['defects']:
            assert 'root_cause' in defect
            assert 'business_impact' in defect
            assert 'recommended_fix' in defect
            assert defect['severity'] in ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']

    def test_report_with_no_issues(self):
        analyzer = AiQualityReport()

        report = analyzer.generate_report(
            source_results=[{'check_name': 'null_check', 'table': 'customers', 'status': 'PASS', 'severity': 'low', 'message': 'No nulls'}],
            reconciliation_results=[{'check_name': 'row_count', 'status': 'MATCH', 'message': 'Match'}],
            kpi_results=[{'kpi_name': 'Test KPI', 'expected_value': 100, 'actual_value': 100, 'status': 'PASS', 'difference': 0}],
        )

        assert report['overall_health'] in ['HEALTHY', 'WARNING', 'CRITICAL']
