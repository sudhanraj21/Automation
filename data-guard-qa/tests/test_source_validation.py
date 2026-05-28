"""Source data validation tests."""
import pytest
from pathlib import Path
from validation.source_validator import SourceValidator
from validation.rules_engine import RulesEngine
from validation.report_generator import save_results_json


@pytest.mark.source
class TestSourceValidation:
    def test_null_checks(self, db_path: str, reports_dir: Path):
        validator = SourceValidator(db_path)
        results = validator.validate_all()

        null_results = [r for r in results if r.check_name == 'null_check']
        assert len(null_results) > 0

        failures = [r for r in null_results if r.status == 'FAIL']
        for f in failures:
            print(f"  NULL FAIL: {f.message}")

        save_results_json(results, reports_dir / 'source-validation-results.json', 'Source validation results')

    def test_duplicate_checks(self, db_path: str):
        validator = SourceValidator(db_path)
        results = validator.validate_all()

        dup_results = [r for r in results if r.check_name == 'duplicate_check']
        assert len(dup_results) > 0

        failures = [r for r in dup_results if r.status == 'FAIL']
        assert len(failures) == 0, f"Found {len(failures)} duplicate violations"

    def test_referential_integrity(self, db_path: str):
        validator = SourceValidator(db_path)
        results = validator.validate_all()

        ref_results = [r for r in results if r.check_name == 'referential_integrity']
        assert len(ref_results) > 0

        failures = [r for r in ref_results if r.status == 'FAIL']
        assert len(failures) == 0, f"Found {len(failures)} referential integrity violations"

    def test_status_values(self, db_path: str):
        validator = SourceValidator(db_path)
        results = validator.validate_all()

        status_results = [r for r in results if r.check_name == 'status_values']
        assert len(status_results) > 0

    def test_future_dates(self, db_path: str):
        validator = SourceValidator(db_path)
        results = validator.validate_all()

        date_results = [r for r in results if r.check_name == 'future_dates']
        assert len(date_results) > 0

        failures = [r for r in date_results if r.status == 'FAIL']
        assert len(failures) == 0, f"Found {len(failures)} future date violations"

    def test_negative_amounts(self, db_path: str):
        validator = SourceValidator(db_path)
        results = validator.validate_all()

        neg_results = [r for r in results if r.check_name == 'negative_amounts']
        assert len(neg_results) > 0

        failures = [r for r in neg_results if r.status == 'FAIL']
        assert len(failures) == 0, f"Found {len(failures)} negative amount violations"

    def test_all_source_validation(self, db_path: str):
        validator = SourceValidator(db_path)
        results = validator.validate_all()
        summary = validator.get_summary()

        print(f"\nSource Validation Summary:")
        print(f"  Total checks: {summary['total_checks']}")
        print(f"  Passed: {summary['passed']}")
        print(f"  Failed: {summary['failed']}")
        print(f"  Pass rate: {summary['pass_rate']}%")
        print(f"  Critical failures: {summary['critical_failures']}")

        assert summary['total_checks'] > 0
        assert summary['pass_rate'] >= 80

    def test_rules_engine_loading(self, db_path: str):
        rules_dir = Path(__file__).resolve().parent.parent / 'config'
        rules_dir.mkdir(parents=True, exist_ok=True)

        engine = RulesEngine(rules_dir)
        rules = engine.load_rules()

        assert len(rules) > 0
        print(f"Loaded {len(rules)} validation rules")

        for rule in rules[:3]:
            print(f"  Rule: {rule.name} ({rule.severity})")
