"""YAML-driven validation rules engine.
Allows configuration of validation rules without code changes.
"""
import yaml
from typing import List, Dict, Any, Optional
from pathlib import Path
from datetime import datetime


class ValidationRule:
    def __init__(self, rule_config: Dict[str, Any]):
        self.name = rule_config.get('name', 'unnamed_rule')
        self.description = rule_config.get('description', '')
        self.type = rule_config.get('type', 'sql')  # sql, pandas, custom
        self.severity = rule_config.get('severity', 'medium')
        self.query = rule_config.get('query', '')
        self.expected = rule_config.get('expected', None)
        self.tolerance = rule_config.get('tolerance', 0)
        self.enabled = rule_config.get('enabled', True)
        self.table = rule_config.get('table', '')
        self.column = rule_config.get('column', '')
        self.condition = rule_config.get('condition', '')

    def to_dict(self) -> Dict[str, Any]:
        return {
            'name': self.name,
            'description': self.description,
            'type': self.type,
            'severity': self.severity,
            'enabled': self.enabled,
            'table': self.table,
            'column': self.column,
        }


class RulesEngine:
    def __init__(self, rules_dir: Path):
        self.rules_dir = rules_dir
        self.rules: List[ValidationRule] = []

    def load_rules(self, filename: str = 'validation_rules.yaml') -> List[ValidationRule]:
        path = self.rules_dir / filename
        if not path.exists():
            self._create_default_rules(path)
            return self.rules

        with open(path) as f:
            config = yaml.safe_load(f)

        self.rules = []
        for rule_config in config.get('rules', []):
            rule = ValidationRule(rule_config)
            if rule.enabled:
                self.rules.append(rule)

        return self.rules

    def _create_default_rules(self, path: Path):
        default_rules = {
            'rules': [
                {
                    'name': 'null_check_customers',
                    'description': 'Check for NULL values in customers table',
                    'type': 'sql',
                    'severity': 'high',
                    'table': 'customers',
                    'column': 'name',
                    'query': "SELECT COUNT(*) FROM customers WHERE name IS NULL",
                    'expected': 0,
                    'tolerance': 0,
                    'enabled': True,
                },
                {
                    'name': 'negative_amount_check',
                    'description': 'Check for negative transaction amounts',
                    'type': 'sql',
                    'severity': 'critical',
                    'table': 'transactions',
                    'column': 'amount',
                    'query': "SELECT COUNT(*) FROM transactions WHERE amount < 0",
                    'expected': 0,
                    'tolerance': 0,
                    'enabled': True,
                },
                {
                    'name': 'future_date_check',
                    'description': 'Check for future transaction dates',
                    'type': 'sql',
                    'severity': 'medium',
                    'table': 'transactions',
                    'column': 'transaction_date',
                    'query': "SELECT COUNT(*) FROM transactions WHERE transaction_date > datetime('now')",
                    'expected': 0,
                    'tolerance': 0,
                    'enabled': True,
                },
                {
                    'name': 'invalid_status_check',
                    'description': 'Check for invalid status values',
                    'type': 'sql',
                    'severity': 'high',
                    'table': 'transactions',
                    'column': 'status',
                    'condition': "status NOT IN ('completed', 'pending', 'failed', 'refunded')",
                    'query': "SELECT COUNT(*) FROM transactions WHERE status NOT IN ('completed', 'pending', 'failed', 'refunded')",
                    'expected': 0,
                    'tolerance': 0,
                    'enabled': True,
                },
                {
                    'name': 'duplicate_transactions',
                    'description': 'Check for duplicate transaction IDs',
                    'type': 'sql',
                    'severity': 'critical',
                    'table': 'transactions',
                    'column': 'transaction_id',
                    'query': "SELECT COUNT(*) FROM (SELECT transaction_id, COUNT(*) FROM transactions GROUP BY transaction_id HAVING COUNT(*) > 1)",
                    'expected': 0,
                    'tolerance': 0,
                    'enabled': True,
                },
                {
                    'name': 'zero_price_check',
                    'description': 'Check for zero-priced products',
                    'type': 'sql',
                    'severity': 'medium',
                    'table': 'products',
                    'column': 'price',
                    'query': "SELECT COUNT(*) FROM products WHERE price = 0",
                    'expected': 0,
                    'tolerance': 0,
                    'enabled': True,
                },
                {
                    'name': 'orphan_transactions',
                    'description': 'Check for transactions with invalid customer references',
                    'type': 'sql',
                    'severity': 'critical',
                    'table': 'transactions',
                    'column': 'customer_id',
                    'query': "SELECT COUNT(*) FROM transactions WHERE customer_id NOT IN (SELECT customer_id FROM customers)",
                    'expected': 0,
                    'tolerance': 0,
                    'enabled': True,
                },
            ]
        }

        path.parent.mkdir(parents=True, exist_ok=True)
        with open(path, 'w') as f:
            yaml.dump(default_rules, f, default_flow_style=False, sort_keys=False)
        print(f"Default rules created: {path}")

        self.rules = [ValidationRule(r) for r in default_rules['rules']]
