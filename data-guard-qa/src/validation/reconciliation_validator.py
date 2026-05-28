"""Data reconciliation validation engine.
Compares data across SQLite, CSV, and Dashboard JSON sources.
"""
import sqlite3
import json
import csv
import pandas as pd
from typing import List, Dict, Any, Optional
from pathlib import Path
from datetime import datetime
from pydantic import BaseModel


class MismatchResult(BaseModel):
    check_name: str
    source_a: str
    source_b: str
    metric: str
    status: str  # MATCH / MISMATCH / ERROR
    value_a: Optional[Any] = None
    value_b: Optional[Any] = None
    difference: Optional[float] = None
    tolerance: Optional[float] = None
    message: str
    timestamp: str = None

    def __init__(self, **data):
        if 'timestamp' not in data or data['timestamp'] is None:
            data['timestamp'] = datetime.now().isoformat()
        super().__init__(**data)


class ReconciliationValidator:
    def __init__(self, db_path: str, source_dir: Path, etl_dir: Path, dashboard_dir: Path):
        self.db_path = db_path
        self.source_dir = source_dir
        self.etl_dir = etl_dir
        self.dashboard_dir = dashboard_dir
        self.results: List[MismatchResult] = []

    def validate_all(self) -> List[MismatchResult]:
        self.results = []
        self._compare_row_counts()
        self._compare_total_amounts()
        self._compare_region_totals()
        self._compare_status_counts()
        self._compare_daily_volumes()
        return self.results

    def _query_db(self, query: str) -> Any:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(query)
        result = cursor.fetchall()
        conn.close()
        return result

    def _compare_row_counts(self):
        db_count = self._query_db("SELECT COUNT(*) FROM transactions")[0][0]
        csv_path = self.source_dir / "transactions_export.csv"
        csv_count = 0
        if csv_path.exists():
            with open(csv_path) as f:
                csv_count = sum(1 for _ in f.readlines()) - 1  # minus header

        self.results.append(self._make_result(
            'row_count', 'SQLite', 'CSV', 'Transaction Count',
            db_count, csv_count,
            "Row count match" if db_count == csv_count else f"Row count mismatch DB={db_count} vs CSV={csv_count}"
        ))

        with open(self.dashboard_dir / "sales_dashboard.json") as f:
            dashboard = json.load(f)
        dash_count = dashboard['summary']['total_transactions']

        self.results.append(self._make_result(
            'row_count', 'SQLite', 'Dashboard', 'Transaction Count',
            db_count, dash_count,
            "Row count match" if db_count == dash_count else f"Row count mismatch DB={db_count} vs Dashboard={dash_count}"
        ))

    def _compare_total_amounts(self):
        db_total = self._query_db("SELECT COALESCE(SUM(amount), 0) FROM transactions")[0][0]

        csv_path = self.source_dir / "transactions_export.csv"
        csv_total = 0
        if csv_path.exists():
            df = pd.read_csv(csv_path)
            csv_total = df['amount'].sum()

        csv_total = round(float(csv_total), 2)
        db_total = round(float(db_total), 2)

        self.results.append(self._make_result(
            'total_amount', 'SQLite', 'CSV', 'Total Revenue',
            db_total, csv_total,
            "Total amount matches" if abs(db_total - csv_total) < 0.01 else f"Amount mismatch DB={db_total} vs CSV={csv_total}"
        ))

        with open(self.dashboard_dir / "sales_dashboard.json") as f:
            dashboard = json.load(f)
        dash_total = dashboard['summary']['total_revenue']

        self.results.append(self._make_result(
            'total_amount', 'SQLite', 'Dashboard', 'Total Revenue',
            db_total, dash_total,
            "Total amount matches" if abs(db_total - dash_total) < 0.01 else f"Amount mismatch DB={db_total} vs Dashboard={dash_total}"
        ))

    def _compare_region_totals(self):
        db_regions = self._query_db("""
            SELECT r.name, COALESCE(SUM(t.amount), 0)
            FROM regions r
            LEFT JOIN transactions t ON r.region_id = t.region_id
            GROUP BY r.name ORDER BY r.name
        """)

        etl_path = self.etl_dir / "region_aggregation.csv"
        etl_regions = {}
        if etl_path.exists():
            df = pd.read_csv(etl_path)
            for _, row in df.iterrows():
                etl_regions[row['region']] = float(row['total_amount'])

        for region_name, db_amount in db_regions:
            db_amount = round(float(db_amount), 2)
            etl_amount = round(etl_regions.get(region_name, 0), 2)
            self.results.append(self._make_result(
                'region_total', 'SQLite', 'ETL', f'Region: {region_name}',
                db_amount, etl_amount,
                "Region total matches" if abs(db_amount - etl_amount) < 0.01 else f"Mismatch DB={db_amount} vs ETL={etl_amount}"
            ))

        with open(self.dashboard_dir / "sales_dashboard.json") as f:
            dashboard = json.load(f)
        dash_regions = {r['region']: r['total'] for r in dashboard['region_breakdown']}

        for region_name, db_amount in db_regions:
            db_amount = round(float(db_amount), 2)
            dash_amount = round(float(dash_regions.get(region_name, 0)), 2)
            self.results.append(self._make_result(
                'region_total', 'SQLite', 'Dashboard', f'Region: {region_name}',
                db_amount, dash_amount,
                "Region total matches" if abs(db_amount - dash_amount) < 0.01 else f"Mismatch DB={db_amount} vs Dashboard={dash_amount}"
            ))

    def _compare_status_counts(self):
        db_status = {r[0]: r[1] for r in self._query_db("""
            SELECT status, COUNT(*) FROM transactions GROUP BY status
        """)}

        csv_path = self.source_dir / "transactions_export.csv"
        csv_status = {}
        if csv_path.exists():
            df = pd.read_csv(csv_path)
            csv_status = df['status'].value_counts().to_dict()

        for status in set(list(db_status.keys()) + list(csv_status.keys())):
            db_count = db_status.get(status, 0)
            csv_count = csv_status.get(status, 0)
            self.results.append(self._make_result(
                'status_count', 'SQLite', 'CSV', f'Status: {status}',
                db_count, csv_count,
                "Status count matches" if db_count == csv_count else f"Mismatch DB={db_count} vs CSV={csv_count}",
                tolerance=0
            ))

        with open(self.dashboard_dir / "sales_dashboard.json") as f:
            dashboard = json.load(f)
        dash_status = dashboard['status_breakdown']

        for status in set(list(db_status.keys()) + list(dash_status.keys())):
            db_count = db_status.get(status, 0)
            dash_count = dash_status.get(status, 0)
            self.results.append(self._make_result(
                'status_count', 'SQLite', 'Dashboard', f'Status: {status}',
                db_count, dash_count,
                "Status count matches" if db_count == dash_count else f"Mismatch DB={db_count} vs Dashboard={dash_count}",
                tolerance=0
            ))

    def _compare_daily_volumes(self):
        db_daily = {r[0]: r[2] for r in self._query_db("""
            SELECT DATE(transaction_date), COUNT(*), COALESCE(SUM(amount), 0)
            FROM transactions
            GROUP BY DATE(transaction_date)
        """)}

        with open(self.dashboard_dir / "daily_volume.json") as f:
            dash_volumes = json.load(f)
        dash_daily = {v['date']: v['volume'] for v in dash_volumes}

        all_dates = set(list(db_daily.keys()) + list(dash_daily.keys()))
        mismatch_count = 0
        for date in sorted(all_dates):
            db_vol = db_daily.get(date, 0)
            dash_vol = dash_daily.get(date, 0)
            if db_vol != dash_vol:
                mismatch_count += 1

        if mismatch_count > 0:
            self.results.append(MismatchResult(
                check_name='daily_volume',
                source_a='SQLite',
                source_b='Dashboard',
                metric='Daily Transaction Volume',
                status='MISMATCH',
                value_a=f"{len(all_dates)} dates",
                value_b=f"{len(all_dates)} dates",
                difference=mismatch_count,
                message=f"Found {mismatch_count} date mismatches in daily volumes out of {len(all_dates)} dates",
            ))
        else:
            self.results.append(MismatchResult(
                check_name='daily_volume',
                source_a='SQLite',
                source_b='Dashboard',
                metric='Daily Transaction Volume',
                status='MATCH',
                value_a=f"{len(all_dates)} dates",
                value_b=f"{len(all_dates)} dates",
                message=f"All {len(all_dates)} daily volumes match",
            ))

    def _make_result(self, check_name, source_a, source_b, metric, value_a, value_b, message, tolerance=None):
        is_match = value_a == value_b
        if tolerance is not None and isinstance(value_a, (int, float)) and isinstance(value_b, (int, float)):
            is_match = abs(value_a - value_b) <= tolerance

        return MismatchResult(
            check_name=check_name,
            source_a=source_a,
            source_b=source_b,
            metric=metric,
            status='MATCH' if is_match else 'MISMATCH',
            value_a=value_a,
            value_b=value_b,
            difference=abs(value_a - value_b) if isinstance(value_a, (int, float)) and isinstance(value_b, (int, float)) else None,
            tolerance=tolerance,
            message=message,
        )

    def get_summary(self) -> Dict[str, Any]:
        total = len(self.results)
        matches = sum(1 for r in self.results if r.status == 'MATCH')
        mismatches = sum(1 for r in self.results if r.status == 'MISMATCH')
        return {
            'total_checks': total,
            'matches': matches,
            'mismatches': mismatches,
            'match_rate': round((matches / total * 100) if total > 0 else 0, 2),
        }
