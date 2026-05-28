"""Source data validation engine."""
import sqlite3
from typing import List, Dict, Any, Optional
from datetime import datetime
from pydantic import BaseModel


class ValidationResult(BaseModel):
    check_name: str
    table: str
    status: str  # PASS / FAIL / WARN
    severity: str  # critical / high / medium / low
    message: str
    details: Optional[Dict[str, Any]] = None
    timestamp: str = None

    def __init__(self, **data):
        if 'timestamp' not in data or data['timestamp'] is None:
            data['timestamp'] = datetime.now().isoformat()
        super().__init__(**data)


class SourceValidator:
    def __init__(self, db_path: str):
        self.db_path = db_path
        self.results: List[ValidationResult] = []

    def validate_all(self) -> List[ValidationResult]:
        self.results = []
        self._validate_null_checks()
        self._validate_duplicate_checks()
        self._validate_referential_integrity()
        self._validate_status_values()
        self._validate_future_dates()
        self._validate_negative_amounts()
        return self.results

    def _execute_query(self, query: str) -> List[tuple]:
        conn = sqlite3.connect(self.db_path)
        cursor = conn.cursor()
        cursor.execute(query)
        rows = cursor.fetchall()
        conn.close()
        return rows

    def _validate_null_checks(self):
        tables_columns = {
            'customers': ['name', 'email', 'status'],
            'products': ['name', 'price', 'status'],
            'transactions': ['customer_id', 'product_id', 'region_id', 'amount', 'status'],
            'regions': ['name', 'code'],
        }

        for table, columns in tables_columns.items():
            for column in columns:
                query = f"SELECT COUNT(*) FROM {table} WHERE {column} IS NULL"
                count = self._execute_query(query)[0][0]
                if count > 0:
                    self.results.append(ValidationResult(
                        check_name='null_check',
                        table=table,
                        status='FAIL',
                        severity='high',
                        message=f"Found {count} NULL values in {table}.{column}",
                        details={'column': column, 'null_count': count},
                    ))
                else:
                    self.results.append(ValidationResult(
                        check_name='null_check',
                        table=table,
                        status='PASS',
                        severity='low',
                        message=f"No NULL values in {table}.{column}",
                    ))

    def _validate_duplicate_checks(self):
        pk_columns = {
            'customers': 'customer_id',
            'products': 'product_id',
            'transactions': 'transaction_id',
            'regions': 'region_id',
        }

        for table, pk in pk_columns.items():
            query = f"SELECT {pk}, COUNT(*) FROM {table} GROUP BY {pk} HAVING COUNT(*) > 1"
            duplicates = self._execute_query(query)
            if duplicates:
                self.results.append(ValidationResult(
                    check_name='duplicate_check',
                    table=table,
                    status='FAIL',
                    severity='critical',
                    message=f"Found {len(duplicates)} duplicate PK values in {table}.{pk}",
                    details={'duplicate_count': len(duplicates), 'examples': duplicates[:5]},
                ))
            else:
                self.results.append(ValidationResult(
                    check_name='duplicate_check',
                    table=table,
                    status='PASS',
                    severity='low',
                    message=f"No duplicate PK values in {table}.{pk}",
                ))

        unique_checks = [
            ('products', 'name'),
            ('regions', 'name'),
            ('regions', 'code'),
        ]
        for table, column in unique_checks:
            query = f"SELECT {column}, COUNT(*) FROM {table} GROUP BY {column} HAVING COUNT(*) > 1"
            duplicates = self._execute_query(query)
            if duplicates:
                self.results.append(ValidationResult(
                    check_name='duplicate_check',
                    table=table,
                    status='FAIL',
                    severity='high',
                    message=f"Found {len(duplicates)} duplicate values in {table}.{column}",
                ))

    def _validate_referential_integrity(self):
        checks = [
            ('transactions', 'customer_id', 'customers', 'customer_id'),
            ('transactions', 'product_id', 'products', 'product_id'),
            ('transactions', 'region_id', 'regions', 'region_id'),
        ]

        for fk_table, fk_column, pk_table, pk_column in checks:
            query = f"""
                SELECT COUNT(*) FROM {fk_table} t
                LEFT JOIN {pk_table} p ON t.{fk_column} = p.{pk_column}
                WHERE p.{pk_column} IS NULL
            """
            orphans = self._execute_query(query)[0][0]
            if orphans > 0:
                self.results.append(ValidationResult(
                    check_name='referential_integrity',
                    table=fk_table,
                    status='FAIL',
                    severity='critical',
                    message=f"Found {orphans} orphan records in {fk_table}.{fk_column}",
                    details={'orphan_count': orphans, 'fk_column': fk_column, 'references': f"{pk_table}.{pk_column}"},
                ))
            else:
                self.results.append(ValidationResult(
                    check_name='referential_integrity',
                    table=fk_table,
                    status='PASS',
                    severity='low',
                    message=f"All FK references valid: {fk_table}.{fk_column} -> {pk_table}.{pk_column}",
                ))

    def _validate_status_values(self):
        status_checks = [
            ('customers', 'status', ['active', 'inactive', 'suspended']),
            ('products', 'status', ['active', 'discontinued', 'pending']),
            ('transactions', 'status', ['completed', 'pending', 'failed', 'refunded']),
        ]

        for table, column, valid_values in status_checks:
            placeholders = ','.join(f"'{v}'" for v in valid_values)
            query = f"""
                SELECT DISTINCT {column} FROM {table}
                WHERE {column} NOT IN ({placeholders})
            """
            invalid = self._execute_query(query)
            if invalid:
                self.results.append(ValidationResult(
                    check_name='status_values',
                    table=table,
                    status='FAIL',
                    severity='high',
                    message=f"Found invalid status values in {table}.{column}: {[r[0] for r in invalid]}",
                    details={'invalid_values': [r[0] for r in invalid], 'valid_values': valid_values},
                ))
            else:
                self.results.append(ValidationResult(
                    check_name='status_values',
                    table=table,
                    status='PASS',
                    severity='low',
                    message=f"All status values valid in {table}.{column}",
                ))

    def _validate_future_dates(self):
        date_columns = [
            ('transactions', 'transaction_date'),
            ('transactions', 'created_at'),
            ('customers', 'created_at'),
            ('customers', 'updated_at'),
        ]

        for table, column in date_columns:
            query = f"SELECT COUNT(*) FROM {table} WHERE {column} > datetime('now')"
            future = self._execute_query(query)[0][0]
            if future > 0:
                self.results.append(ValidationResult(
                    check_name='future_dates',
                    table=table,
                    status='FAIL',
                    severity='high',
                    message=f"Found {future} future dates in {table}.{column}",
                    details={'column': column, 'future_count': future},
                ))
            else:
                self.results.append(ValidationResult(
                    check_name='future_dates',
                    table=table,
                    status='PASS',
                    severity='low',
                    message=f"No future dates in {table}.{column}",
                ))

    def _validate_negative_amounts(self):
        query = "SELECT COUNT(*) FROM transactions WHERE amount < 0"
        negative = self._execute_query(query)[0][0]
        if negative > 0:
            self.results.append(ValidationResult(
                check_name='negative_amounts',
                table='transactions',
                status='FAIL',
                severity='critical',
                message=f"Found {negative} transactions with negative amounts",
                details={'negative_count': negative},
            ))
        else:
            self.results.append(ValidationResult(
                check_name='negative_amounts',
                table='transactions',
                status='PASS',
                severity='low',
                message="No transactions with negative amounts",
            ))

        query = "SELECT COUNT(*) FROM products WHERE price < 0"
        negative_price = self._execute_query(query)[0][0]
        if negative_price > 0:
            self.results.append(ValidationResult(
                check_name='negative_amounts',
                table='products',
                status='FAIL',
                severity='critical',
                message=f"Found {negative_price} products with negative prices",
            ))
        else:
            self.results.append(ValidationResult(
                check_name='negative_amounts',
                table='products',
                status='PASS',
                severity='low',
                message="No products with negative prices",
            ))

    def get_summary(self) -> Dict[str, Any]:
        total = len(self.results)
        passed = sum(1 for r in self.results if r.status == 'PASS')
        failed = sum(1 for r in self.results if r.status == 'FAIL')
        return {
            'total_checks': total,
            'passed': passed,
            'failed': failed,
            'pass_rate': round((passed / total * 100) if total > 0 else 0, 2),
            'critical_failures': sum(1 for r in self.results if r.severity == 'critical' and r.status == 'FAIL'),
        }
