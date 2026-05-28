"""Full pipeline integration test - runs all validations and generates reports."""
import pytest
from pathlib import Path
from validation.source_validator import SourceValidator
from validation.reconciliation_validator import ReconciliationValidator
from validation.kpi_validator import KpiValidator
from validation.report_generator import save_results_json, generate_html_report
from ai.quality_report import AiQualityReport
from validation.drift_detector import DataDriftDetector


@pytest.mark.slow
class TestFullPipeline:
    def test_full_validation_pipeline(self, db_path: str, source_dir: Path, etl_dir: Path, dashboard_dir: Path, reports_dir: Path):
        print("\n" + "=" * 50)
        print("  DataGuard-QA: Full Validation Pipeline")
        print("=" * 50)

        print("\n[1/5] Source Validation...")
        source_validator = SourceValidator(db_path)
        source_results = source_validator.validate_all()
        source_summary = source_validator.get_summary()
        save_results_json(source_results, reports_dir / 'source-validation-results.json', 'Source results')
        print(f"  Pass rate: {source_summary['pass_rate']}%")

        print("\n[2/5] Reconciliation Validation...")
        recon_validator = ReconciliationValidator(db_path, source_dir, etl_dir, dashboard_dir)
        recon_results = recon_validator.validate_all()
        recon_summary = recon_validator.get_summary()
        save_results_json(recon_results, reports_dir / 'reconciliation-results.json', 'Reconciliation results')
        print(f"  Match rate: {recon_summary['match_rate']}%")

        print("\n[3/5] KPI Validation...")
        kpi_validator = KpiValidator(db_path, dashboard_dir)
        kpi_results = kpi_validator.validate_all()
        kpi_summary = kpi_validator.get_summary()
        save_results_json(kpi_results, reports_dir / 'kpi-results.json', 'KPI results')
        print(f"  Pass rate: {kpi_summary['pass_rate']}%")

        print("\n[4/5] HTML Report...")
        generate_html_report(source_results, recon_results, kpi_results, reports_dir / 'full-validation-report.html')

        print("\n[5/5] AI Data Quality Report...")
        analyzer = AiQualityReport()
        source_dicts = [r.model_dump() if hasattr(r, 'model_dump') else r for r in source_results]
        recon_dicts = [r.model_dump() if hasattr(r, 'model_dump') else r for r in recon_results]
        kpi_dicts = [r.model_dump() if hasattr(r, 'model_dump') else r for r in kpi_results]

        ai_report = analyzer.generate_report(source_dicts, recon_dicts, kpi_dicts)
        analyzer.save_markdown_report(ai_report, reports_dir / 'AI_Data_Quality_Report.md')

        print("\n" + "=" * 50)
        print("  Pipeline Complete")
        print(f"  Reports: {reports_dir}")
        print("=" * 50)

        assert source_summary['total_checks'] > 0
        assert recon_summary['total_checks'] > 0
        assert kpi_summary['total_kpis'] > 0
