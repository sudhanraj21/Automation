"""KPI validation engine. Validates calculated KPIs against expected values."""
import sqlite3
import json
import pandas as pd
from typing import List, Dict, Any, Optional
from pathlib import Path
from datetime import datetime
from pydantic import BaseModel


class KpiResult(BaseModel):
    kpi_name: str
    expected_value: Optional[float]
    actual_value: Optional[float]
    tolerance: float
    status: str  # PASS / FAIL / ERROR
    difference: Optional[float] = None
    message: str
    timestamp: str = None

    def __init__(self, **data):
        if 'timestamp' not in data or data['timestamp'] is None:
            data['timestamp'] = datetime.now().isoformat()
        super().__init__(**data)


class KpiValidator:
    def __init__(self, db_path: str, dashboard_dir: Path):
        self.db_path = db_path
        self.dashboard_dir = dashboard_dir
        self.results: List[KpiResult] = []

    def validate_all(self) -> List[KpiResult]:
        self.results = []
        self._validate_approval_rate()
        self._validate_success_rate()
        self._validate_failure_rate()
        self._validate_avg_transaction_value()
        self._validate_total_revenue()
        self._validate_transaction_volume()
        self._validate_fraud_rate()
        return self.results

    def _query_db(self, query: str) -> Any:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(query)
        result = cursor.fetchall()
        conn.close()
        return result

    def _get_dashboard_kpi(self, key: str) -> float:
        path = self.dashboard_dir / "sales_dashboard.json"
        with open(path) as f:
            dashboard = json.load(f)
        return dashboard['summary'].get(key, 0)

    def _check_kpi(self, kpi_name: str, expected: float, actual: float, tolerance: float = 0.01):
        diff = abs(expected - actual)
        status = 'PASS' if diff <= tolerance else 'FAIL'
        self.results.append(KpiResult(
            kpi_name=kpi_name,
            expected_value=expected,
            actual_value=actual,
            tolerance=tolerance,
            status=status,
            difference=round(diff, 4),
            message=f"{kpi_name}: expected={expected}, actual={actual}, diff={diff:.4f}, tolerance={tolerance}",
        ))

    def _validate_approval_rate(self):
        total = self._query_db("SELECT COUNT(*) FROM transactions")[0][0]
        completed = self._query_db("SELECT COUNT(*) FROM transactions WHERE status='completed'")[0][0]
        db_rate = round((completed / total * 100) if total > 0 else 0, 2)
        dash_rate = self._get_dashboard_kpi('approval_rate')
        self._check_kpi('Approval Rate', db_rate, dash_rate, tolerance=0.1)

    def _validate_success_rate(self):
        total = self._query_db("SELECT COUNT(*) FROM transactions")[0][0]
        successful = self._query_db("SELECT COUNT(*) FROM transactions WHERE status IN ('completed', 'pending')")[0][0]
        db_rate = round((successful / total * 100) if total > 0 else 0, 2)
        dash_rate = self._get_dashboard_kpi('success_rate')
        self._check_kpi('Success Rate', db_rate, dash_rate, tolerance=0.1)

    def _validate_failure_rate(self):
        total = self._query_db("SELECT COUNT(*) FROM transactions")[0][0]
        failed = self._query_db("SELECT COUNT(*) FROM transactions WHERE status IN ('failed', 'refunded')")[0][0]
        db_rate = round((failed / total * 100) if total > 0 else 0, 2)
        dash_rate = self._get_dashboard_kpi('failure_rate')
        self._check_kpi('Failure Rate', db_rate, dash_rate, tolerance=0.1)

    def _validate_avg_transaction_value(self):
        db_avg = self._query_db("SELECT COALESCE(AVG(amount), 0) FROM transactions")[0][0]
        db_avg = round(float(db_avg), 2)
        dash_avg = self._get_dashboard_kpi('average_transaction_value')
        self._check_kpi('Average Transaction Value', db_avg, dash_avg, tolerance=0.01)

    def _validate_total_revenue(self):
        db_total = self._query_db("SELECT COALESCE(SUM(amount), 0) FROM transactions")[0][0]
        db_total = round(float(db_total), 2)
        dash_total = self._get_dashboard_kpi('total_revenue')
        self._check_kpi('Total Revenue', db_total, dash_total, tolerance=0.01)

    def _validate_transaction_volume(self):
        db_count = self._query_db("SELECT COUNT(*) FROM transactions")[0][0]
        dash_volume = self._get_dashboard_kpi('total_transactions')
        self._check_kpi('Transaction Volume', float(db_count), float(dash_volume), tolerance=0)

    def _validate_fraud_rate(self):
        total = self._query_db("SELECT COUNT(*) FROM transactions")[0][0]
        failed = self._query_db("SELECT COUNT(*) FROM transactions WHERE status='failed'")[0][0]
        db_rate = round((failed / total * 100) if total > 0 else 0, 2)
        with open(self.dashboard_dir / "sales_dashboard.json") as f:
            dashboard = json.load(f)
        dash_rate = dashboard.get('fraud_rate', 0)
        self._check_kpi('Fraud Rate', db_rate, dash_rate, tolerance=0.1)

    def get_summary(self) -> Dict[str, Any]:
        total = len(self.results)
        passed = sum(1 for r in self.results if r.status == 'PASS')
        failed = sum(1 for r in self.results if r.status == 'FAIL')
        return {
            'total_kpis': total,
            'passed': passed,
            'failed': failed,
            'pass_rate': round((passed / total * 100) if total > 0 else 0, 2),
        }
