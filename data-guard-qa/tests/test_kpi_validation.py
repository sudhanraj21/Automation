"""KPI validation tests."""
import pytest
from pathlib import Path
from validation.kpi_validator import KpiValidator
from validation.report_generator import save_results_json


@pytest.mark.kpi
class TestKpiValidation:
    def test_approval_rate(self, db_path: str, dashboard_dir: Path):
        validator = KpiValidator(db_path, dashboard_dir)
        results = validator.validate_all()

        kpi = next((r for r in results if r.kpi_name == 'Approval Rate'), None)
        assert kpi is not None
        assert kpi.status == 'PASS', f"Approval Rate mismatch: {kpi.message}"
        print(f"  Approval Rate: expected={kpi.expected_value}%, actual={kpi.actual_value}%")

    def test_success_rate(self, db_path: str, dashboard_dir: Path):
        validator = KpiValidator(db_path, dashboard_dir)
        results = validator.validate_all()

        kpi = next((r for r in results if r.kpi_name == 'Success Rate'), None)
        assert kpi is not None
        assert kpi.status == 'PASS', f"Success Rate mismatch: {kpi.message}"

    def test_failure_rate(self, db_path: str, dashboard_dir: Path):
        validator = KpiValidator(db_path, dashboard_dir)
        results = validator.validate_all()

        kpi = next((r for r in results if r.kpi_name == 'Failure Rate'), None)
        assert kpi is not None
        assert kpi.status == 'PASS', f"Failure Rate mismatch: {kpi.message}"

    def test_average_transaction_value(self, db_path: str, dashboard_dir: Path):
        validator = KpiValidator(db_path, dashboard_dir)
        results = validator.validate_all()

        kpi = next((r for r in results if r.kpi_name == 'Average Transaction Value'), None)
        assert kpi is not None
        assert kpi.status == 'PASS', f"Avg Transaction mismatch: {kpi.message}"

    def test_total_revenue(self, db_path: str, dashboard_dir: Path):
        validator = KpiValidator(db_path, dashboard_dir)
        results = validator.validate_all()

        kpi = next((r for r in results if r.kpi_name == 'Total Revenue'), None)
        assert kpi is not None
        assert kpi.status == 'PASS', f"Total Revenue mismatch: {kpi.message}"

    def test_transaction_volume(self, db_path: str, dashboard_dir: Path):
        validator = KpiValidator(db_path, dashboard_dir)
        results = validator.validate_all()

        kpi = next((r for r in results if r.kpi_name == 'Transaction Volume'), None)
        assert kpi is not None
        assert kpi.status == 'PASS', f"Transaction Volume mismatch: {kpi.message}"

    def test_fraud_rate(self, db_path: str, dashboard_dir: Path):
        validator = KpiValidator(db_path, dashboard_dir)
        results = validator.validate_all()

        kpi = next((r for r in results if r.kpi_name == 'Fraud Rate'), None)
        assert kpi is not None
        assert kpi.status == 'PASS', f"Fraud Rate mismatch: {kpi.message}"

    def test_all_kpis(self, db_path: str, dashboard_dir: Path, reports_dir: Path):
        validator = KpiValidator(db_path, dashboard_dir)
        results = validator.validate_all()
        summary = validator.get_summary()

        save_results_json(results, reports_dir / 'kpi-results.json', 'KPI results')

        print(f"\nKPI Validation Summary:")
        print(f"  Total KPIs: {summary['total_kpis']}")
        print(f"  Passed: {summary['passed']}")
        print(f"  Failed: {summary['failed']}")
        print(f"  Pass rate: {summary['pass_rate']}%")

        assert summary['total_kpis'] > 0

        for r in results:
            status_icon = '✓' if r.status == 'PASS' else '✗'
            print(f"  {status_icon} {r.kpi_name}: {r.expected_value} vs {r.actual_value}")
