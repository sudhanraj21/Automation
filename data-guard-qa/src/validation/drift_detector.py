"""Data drift detection and trend analysis engine."""
import sqlite3
import json
import pandas as pd
import numpy as np
from typing import List, Dict, Any, Optional
from pathlib import Path
from datetime import datetime, timedelta
from pydantic import BaseModel


class DriftResult(BaseModel):
    metric: str
    current_value: float
    historical_value: float
    drift_percentage: float
    threshold: float
    status: str  # DRIFT / STABLE / INSUFFICIENT_DATA
    direction: str  # increase / decrease / stable
    message: str
    timestamp: str = None

    def __init__(self, **data):
        if 'timestamp' not in data or data['timestamp'] is None:
            data['timestamp'] = datetime.now().isoformat()
        super().__init__(**data)


class TrendResult(BaseModel):
    metric: str
    values: List[float]
    mean: float
    std: float
    min_val: float
    max_val: float
    trend: str  # increasing / decreasing / stable / volatile
    slope: float
    timestamp: str = None

    def __init__(self, **data):
        if 'timestamp' not in data or data['timestamp'] is None:
            data['timestamp'] = datetime.now().isoformat()
        super().__init__(**data)


class DataDriftDetector:
    def __init__(self, db_path: str, dashboard_dir: Path, threshold: float = 0.1):
        self.db_path = db_path
        self.dashboard_dir = dashboard_dir
        self.threshold = threshold
        self.historical_dir = Path(os.getenv('HISTORICAL_DATA_DIR', str(Path(db_path).parent / 'historical')))

    def detect_drift(self) -> List[DriftResult]:
        results = []

        current_metrics = self._get_current_metrics()
        historical_metrics = self._load_historical_metrics()

        if not historical_metrics:
            self._save_historical_snapshot(current_metrics)
            return [DriftResult(
                metric='baseline',
                current_value=0,
                historical_value=0,
                drift_percentage=0,
                threshold=self.threshold,
                status='INSUFFICIENT_DATA',
                direction='stable',
                message='Baseline snapshot created. Run again after data accumulation.',
            )]

        for metric, current_val in current_metrics.items():
            historical_val = historical_metrics.get(metric, current_val)
            if historical_val == 0:
                continue

            drift = abs(current_val - historical_val) / abs(historical_val)
            direction = 'increase' if current_val > historical_val else 'decrease' if current_val < historical_val else 'stable'
            status = 'DRIFT' if drift > self.threshold else 'STABLE'

            results.append(DriftResult(
                metric=metric,
                current_value=round(float(current_val), 4),
                historical_value=round(float(historical_val), 4),
                drift_percentage=round(float(drift * 100), 2),
                threshold=self.threshold,
                status=status,
                direction=direction,
                message=f"{metric}: {drift*100:.2f}% drift ({direction})",
            ))

        self._save_historical_snapshot(current_metrics)
        return results

    def analyze_trend(self, metric: str, days: int = 30) -> TrendResult:
        conn = sqlite3.connect(self.db_path)
        cutoff = (datetime.now() - timedelta(days=days)).isoformat()

        if metric == 'daily_volume':
            query = f"""
                SELECT DATE(transaction_date) as date, COUNT(*) as volume
                FROM transactions
                WHERE transaction_date >= '{cutoff}'
                GROUP BY DATE(transaction_date)
                ORDER BY date
            """
        elif metric == 'daily_revenue':
            query = f"""
                SELECT DATE(transaction_date) as date, COALESCE(SUM(amount), 0) as revenue
                FROM transactions
                WHERE transaction_date >= '{cutoff}'
                GROUP BY DATE(transaction_date)
                ORDER BY date
            """
        else:
            conn.close()
            return TrendResult(metric=metric, values=[], mean=0, std=0, min_val=0, max_val=0, trend='stable', slope=0)

        df = pd.read_sql_query(query, conn)
        conn.close()

        if df.empty or len(df) < 3:
            return TrendResult(metric=metric, values=[], mean=0, std=0, min_val=0, max_val=0, trend='insufficient_data', slope=0)

        values = df.iloc[:, 1].values.astype(float)
        x = np.arange(len(values))
        slope, _ = np.polyfit(x, values, 1)

        if abs(slope) < 0.1:
            trend = 'stable'
        elif slope > 0:
            trend = 'increasing'
        else:
            trend = 'decreasing'

        cv = np.std(values) / np.mean(values) if np.mean(values) > 0 else 0
        if cv > 0.5:
            trend = 'volatile'

        return TrendResult(
            metric=metric,
            values=values.tolist(),
            mean=round(float(np.mean(values)), 2),
            std=round(float(np.std(values)), 2),
            min_val=round(float(np.min(values)), 2),
            max_val=round(float(np.max(values)), 2),
            trend=trend,
            slope=round(float(slope), 4),
        )

    def _get_current_metrics(self) -> Dict[str, float]:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()

        cursor.execute("SELECT COUNT(*), COALESCE(SUM(amount), 0), COALESCE(AVG(amount), 0) FROM transactions")
        total, revenue, avg_amt = cursor.fetchone()
        cursor.execute("SELECT COUNT(*) FROM transactions WHERE status='completed'")
        completed = cursor.fetchone()[0]

        cursor.execute("SELECT COUNT(DISTINCT customer_id) FROM transactions")
        unique_customers = cursor.fetchone()[0]

        conn.close()

        return {
            'total_transactions': float(total),
            'total_revenue': float(revenue),
            'avg_transaction_value': float(avg_amt),
            'completion_rate': float(completed / total * 100) if total > 0 else 0,
            'unique_customers': float(unique_customers),
        }

    def _load_historical_metrics(self) -> Dict[str, float]:
        self.historical_dir.mkdir(parents=True, exist_ok=True)
        path = self.historical_dir / 'metrics_snapshot.json'
        if path.exists():
            with open(path) as f:
                return json.load(f)
        return {}

    def _save_historical_snapshot(self, metrics: Dict[str, float]):
        self.historical_dir.mkdir(parents=True, exist_ok=True)
        path = self.historical_dir / 'metrics_snapshot.json'
        with open(path, 'w') as f:
            json.dump(metrics, f, indent=2)

    def compare_historical_kpis(self, days: int = 30) -> Dict[str, Any]:
        conn = sqlite3.connect(self.db_path)
        cutoff = (datetime.now() - timedelta(days=days)).isoformat()

        current_query = f"""
            SELECT COUNT(*), COALESCE(SUM(amount), 0), COALESCE(AVG(amount), 0)
            FROM transactions WHERE transaction_date >= '{cutoff}'
        """
        previous_query = f"""
            SELECT COUNT(*), COALESCE(SUM(amount), 0), COALESCE(AVG(amount), 0)
            FROM transactions WHERE transaction_date < '{cutoff}'
            AND transaction_date >= '{(datetime.now() - timedelta(days=days*2)).isoformat()}'
        """

        current = pd.read_sql_query(current_query, conn)
        previous = pd.read_sql_query(previous_query, conn)
        conn.close()

        if current.empty or previous.empty:
            return {'error': 'Insufficient data for comparison'}

        return {
            'comparison_period': f'Last {days} days vs previous {days} days',
            'metrics': {
                'transaction_count': {
                    'current': int(current.iloc[0, 0]),
                    'previous': int(previous.iloc[0, 0]),
                    'change_pct': round(
                        ((current.iloc[0, 0] - previous.iloc[0, 0]) / previous.iloc[0, 0] * 100)
                        if previous.iloc[0, 0] > 0 else 0, 2
                    ),
                },
                'total_revenue': {
                    'current': round(float(current.iloc[0, 1]), 2),
                    'previous': round(float(previous.iloc[0, 1]), 2),
                    'change_pct': round(
                        ((current.iloc[0, 1] - previous.iloc[0, 1]) / previous.iloc[0, 1] * 100)
                        if previous.iloc[0, 1] > 0 else 0, 2
                    ),
                },
                'avg_transaction': {
                    'current': round(float(current.iloc[0, 2]), 2),
                    'previous': round(float(previous.iloc[0, 2]), 2),
                    'change_pct': round(
                        ((current.iloc[0, 2] - previous.iloc[0, 2]) / previous.iloc[0, 2] * 100)
                        if previous.iloc[0, 2] > 0 else 0, 2
                    ),
                },
            },
        }


import os
