"""Data drift detection and trend analysis tests."""
import pytest
from pathlib import Path
from validation.drift_detector import DataDriftDetector


@pytest.mark.drift
class TestDriftDetection:
    def test_drift_detection(self, db_path: str, dashboard_dir: Path):
        detector = DataDriftDetector(db_path, dashboard_dir, threshold=0.1)
        results = detector.detect_drift()

        assert len(results) > 0
        assert results[0].status in ['DRIFT', 'STABLE', 'INSUFFICIENT_DATA']

        print(f"\nDrift Detection Results:")
        for r in results:
            print(f"  {r.metric}: {r.drift_percentage}% drift ({r.direction}) - {r.status}")

    def test_trend_analysis_daily_volume(self, db_path: str, dashboard_dir: Path):
        detector = DataDriftDetector(db_path, dashboard_dir)
        trend = detector.analyze_trend('daily_volume', days=365)

        assert trend.metric == 'daily_volume'
        assert trend.trend in ['increasing', 'decreasing', 'stable', 'volatile', 'insufficient_data']

        if trend.values:
            print(f"\nDaily Volume Trend:")
            print(f"  Trend: {trend.trend}")
            print(f"  Mean: {trend.mean}")
            print(f"  Std: {trend.std}")
            print(f"  Min: {trend.min_val}, Max: {trend.max_val}")
            print(f"  Slope: {trend.slope}")

    def test_trend_analysis_daily_revenue(self, db_path: str, dashboard_dir: Path):
        detector = DataDriftDetector(db_path, dashboard_dir)
        trend = detector.analyze_trend('daily_revenue', days=365)

        assert trend.metric == 'daily_revenue'
        if trend.values:
            print(f"\nDaily Revenue Trend:")
            print(f"  Trend: {trend.trend}")
            print(f"  Mean: ${trend.mean:,.2f}")

    def test_historical_kpi_comparison(self, db_path: str, dashboard_dir: Path):
        detector = DataDriftDetector(db_path, dashboard_dir)
        comparison = detector.compare_historical_kpis(days=30)

        assert 'metrics' in comparison or 'error' in comparison
        if 'metrics' in comparison:
            print(f"\nHistorical KPI Comparison (30 days):")
            for metric, data in comparison['metrics'].items():
                print(f"  {metric}: {data['current']} vs {data['previous']} ({data['change_pct']}% change)")
