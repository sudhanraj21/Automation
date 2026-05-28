"""Data reconciliation validation tests."""
import pytest
from pathlib import Path
from validation.reconciliation_validator import ReconciliationValidator
from validation.report_generator import save_results_json


@pytest.mark.reconciliation
class TestReconciliation:
    def test_row_count_comparison(self, db_path: str, source_dir: Path, etl_dir: Path, dashboard_dir: Path):
        validator = ReconciliationValidator(db_path, source_dir, etl_dir, dashboard_dir)
        results = validator.validate_all()

        row_count_results = [r for r in results if r.check_name == 'row_count']
        assert len(row_count_results) > 0

        mismatches = [r for r in row_count_results if r.status == 'MISMATCH']
        assert len(mismatches) == 0, f"Found {len(mismatches)} row count mismatches"

    def test_total_amount_comparison(self, db_path: str, source_dir: Path, etl_dir: Path, dashboard_dir: Path):
        validator = ReconciliationValidator(db_path, source_dir, etl_dir, dashboard_dir)
        results = validator.validate_all()

        amount_results = [r for r in results if r.check_name == 'total_amount']
        mismatches = [r for r in amount_results if r.status == 'MISMATCH']
        assert len(mismatches) == 0, f"Found {len(mismatches)} amount mismatches"

    def test_region_total_comparison(self, db_path: str, source_dir: Path, etl_dir: Path, dashboard_dir: Path):
        validator = ReconciliationValidator(db_path, source_dir, etl_dir, dashboard_dir)
        results = validator.validate_all()

        region_results = [r for r in results if r.check_name == 'region_total']
        assert len(region_results) > 0

        mismatches = [r for r in region_results if r.status == 'MISMATCH']
        if mismatches:
            for m in mismatches:
                print(f"  Region mismatch: {m.metric} - {m.message}")

    def test_status_count_comparison(self, db_path: str, source_dir: Path, etl_dir: Path, dashboard_dir: Path):
        validator = ReconciliationValidator(db_path, source_dir, etl_dir, dashboard_dir)
        results = validator.validate_all()

        status_results = [r for r in results if r.check_name == 'status_count']
        assert len(status_results) > 0

        mismatches = [r for r in status_results if r.status == 'MISMATCH']
        assert len(mismatches) == 0, f"Found {len(mismatches)} status count mismatches"

    def test_daily_volume_comparison(self, db_path: str, source_dir: Path, etl_dir: Path, dashboard_dir: Path):
        validator = ReconciliationValidator(db_path, source_dir, etl_dir, dashboard_dir)
        results = validator.validate_all()

        volume_results = [r for r in results if r.check_name == 'daily_volume']
        assert len(volume_results) > 0

        mismatches = [r for r in volume_results if r.status == 'MISMATCH']
        if mismatches:
            for m in mismatches:
                print(f"  Volume mismatch: {m.message}")

    def test_all_reconciliation(self, db_path: str, source_dir: Path, etl_dir: Path, dashboard_dir: Path, reports_dir: Path):
        validator = ReconciliationValidator(db_path, source_dir, etl_dir, dashboard_dir)
        results = validator.validate_all()
        summary = validator.get_summary()

        save_results_json(results, reports_dir / 'reconciliation-results.json', 'Reconciliation results')

        print(f"\nReconciliation Summary:")
        print(f"  Total checks: {summary['total_checks']}")
        print(f"  Matches: {summary['matches']}")
        print(f"  Mismatches: {summary['mismatches']}")
        print(f"  Match rate: {summary['match_rate']}%")

        assert summary['total_checks'] > 0
