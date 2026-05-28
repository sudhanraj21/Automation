"""
Data seeding script for DataGuard-QA.
Creates SQLite database, CSV files, and dashboard JSON with simulated data.
"""
import sqlite3
import os
import json
import csv
import random
from datetime import datetime, timedelta
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent.parent
DATA_DIR = BASE_DIR / "data"
SEED_DIR = DATA_DIR / "seed"
SOURCE_DIR = DATA_DIR / "source_data"
ETL_DIR = DATA_DIR / "etl_data"
DASHBOARD_DIR = DATA_DIR / "dashboard_data"

for d in [SEED_DIR, SOURCE_DIR, ETL_DIR, DASHBOARD_DIR]:
    d.mkdir(parents=True, exist_ok=True)

DB_PATH = SEED_DIR / "source.db"


def seed_database():
    """Create and populate the source SQLite database."""
    conn = sqlite3.connect(str(DB_PATH))
    cursor = conn.cursor()

    cursor.executescript("""
        DROP TABLE IF EXISTS transactions;
        DROP TABLE IF EXISTS customers;
        DROP TABLE IF EXISTS products;
        DROP TABLE IF EXISTS regions;

        CREATE TABLE customers (
            customer_id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT,
            status TEXT DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'suspended')),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );

        CREATE TABLE products (
            product_id INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            category TEXT,
            price REAL NOT NULL CHECK(price >= 0),
            status TEXT DEFAULT 'active' CHECK(status IN ('active', 'discontinued', 'pending'))
        );

        CREATE TABLE regions (
            region_id INTEGER PRIMARY KEY,
            name TEXT NOT NULL UNIQUE,
            code TEXT NOT NULL UNIQUE
        );

        CREATE TABLE transactions (
            transaction_id INTEGER PRIMARY KEY,
            customer_id INTEGER NOT NULL,
            product_id INTEGER NOT NULL,
            region_id INTEGER NOT NULL,
            amount REAL NOT NULL CHECK(amount >= 0),
            status TEXT DEFAULT 'completed' CHECK(status IN ('completed', 'pending', 'failed', 'refunded')),
            transaction_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (customer_id) REFERENCES customers(customer_id),
            FOREIGN KEY (product_id) REFERENCES products(product_id),
            FOREIGN KEY (region_id) REFERENCES regions(region_id)
        );
    """)

    products = [
        (1, 'Laptop Pro', 'Electronics', 1299.99, 'active'),
        (2, 'Wireless Mouse', 'Electronics', 49.99, 'active'),
        (3, 'USB-C Hub', 'Electronics', 79.99, 'active'),
        (4, 'Desk Chair', 'Furniture', 399.99, 'active'),
        (5, 'Monitor 27"', 'Electronics', 499.99, 'active'),
        (6, 'Mechanical Keyboard', 'Electronics', 149.99, 'active'),
        (7, 'Webcam HD', 'Electronics', 89.99, 'discontinued'),
        (8, 'Standing Desk', 'Furniture', 799.99, 'active'),
        (9, 'Noise Canceling Headphones', 'Electronics', 299.99, 'active'),
        (10, 'Laptop Stand', 'Accessories', 39.99, 'pending'),
    ]
    cursor.executemany(
        "INSERT OR REPLACE INTO products VALUES (?, ?, ?, ?, ?)", products
    )

    customers = [
        (1, 'Alice Johnson', 'alice@example.com', 'active', '2024-01-15', '2024-06-01'),
        (2, 'Bob Smith', 'bob@example.com', 'active', '2024-02-20', '2024-06-01'),
        (3, 'Charlie Brown', 'charlie@example.com', 'inactive', '2024-03-10', '2024-05-15'),
        (4, 'Diana Prince', 'diana@example.com', 'active', '2024-01-01', '2024-06-01'),
        (5, 'Eve Wilson', 'eve@example.com', 'suspended', '2024-04-01', '2024-05-20'),
        (6, 'Frank Castle', 'frank@example.com', 'active', '2024-02-14', '2024-06-01'),
        (7, 'Grace Hopper', 'grace@example.com', 'active', '2024-01-30', '2024-06-01'),
        (8, 'Henry Cavill', 'henry@example.com', 'active', '2024-03-22', '2024-06-01'),
        (9, 'Ivy League', 'ivy@example.com', 'inactive', '2024-04-15', '2024-05-01'),
        (10, 'Jack Sparrow', 'jack@example.com', 'active', '2024-01-05', '2024-06-01'),
    ]
    cursor.executemany(
        "INSERT OR REPLACE INTO customers VALUES (?, ?, ?, ?, ?, ?)", customers
    )

    regions = [
        (1, 'North America', 'NA'),
        (2, 'Europe', 'EU'),
        (3, 'Asia Pacific', 'APAC'),
        (4, 'Latin America', 'LATAM'),
        (5, 'Middle East Africa', 'MEA'),
    ]
    cursor.executemany("INSERT OR REPLACE INTO regions VALUES (?, ?, ?)", regions)

    statuses = ['completed', 'completed', 'completed', 'pending', 'failed', 'refunded']
    transactions = []
    start_date = datetime(2024, 1, 1)
    for i in range(1, 201):
        customer_id = random.randint(1, 10)
        product_id = random.randint(1, 10)
        region_id = random.randint(1, 5)
        price_map = {p[0]: p[3] for p in products}
        amount = price_map[product_id] * random.randint(1, 3)
        status = random.choice(statuses)
        days_offset = random.randint(0, 150)
        txn_date = start_date + timedelta(days=days_offset)
        transactions.append(
            (i, customer_id, product_id, region_id, amount, status, txn_date.isoformat(), txn_date.isoformat())
        )

    cursor.executemany(
        "INSERT INTO transactions VALUES (?, ?, ?, ?, ?, ?, ?, ?)", transactions
    )

    conn.commit()
    conn.close()
    print(f"Database seeded: {DB_PATH} with {len(transactions)} transactions")


def seed_csv_files():
    """Create CSV data files for ETL simulation."""
    conn = sqlite3.connect(str(DB_PATH))
    cursor = conn.cursor()

    cursor.execute("""
        SELECT t.transaction_id, c.name, p.name, r.name, t.amount, t.status, t.transaction_date
        FROM transactions t
        JOIN customers c ON t.customer_id = c.customer_id
        JOIN products p ON t.product_id = p.product_id
        JOIN regions r ON t.region_id = r.region_id
        ORDER BY t.transaction_id
    """)
    rows = cursor.fetchall()

    csv_path = SOURCE_DIR / "transactions_export.csv"
    with open(csv_path, 'w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['transaction_id', 'customer_name', 'product_name', 'region', 'amount', 'status', 'transaction_date'])
        writer.writerows(rows)
    print(f"CSV export: {csv_path} ({len(rows)} rows)")

    cursor.execute("""
        SELECT customer_id, name, email, status, created_at
        FROM customers ORDER BY customer_id
    """)
    customers = cursor.fetchall()
    cust_path = SOURCE_DIR / "customers_export.csv"
    with open(cust_path, 'w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['customer_id', 'name', 'email', 'status', 'created_at'])
        writer.writerows(customers)
    print(f"CSV export: {cust_path} ({len(customers)} rows)")

    cursor.execute("""
        SELECT r.name as region,
               COUNT(t.transaction_id) as txn_count,
               COALESCE(SUM(t.amount), 0) as total_amount,
               COALESCE(AVG(t.amount), 0) as avg_amount
        FROM regions r
        LEFT JOIN transactions t ON r.region_id = t.region_id
        GROUP BY r.name
    """)
    etl_rows = cursor.fetchall()
    etl_path = ETL_DIR / "region_aggregation.csv"
    with open(etl_path, 'w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['region', 'txn_count', 'total_amount', 'avg_amount'])
        writer.writerows(etl_rows)
    print(f"ETL output: {etl_path} ({len(etl_rows)} rows)")

    cursor.execute("""
        SELECT DATE(transaction_date) as txn_date,
               COUNT(*) as txn_count,
               COALESCE(SUM(amount), 0) as total_amount
        FROM transactions
        GROUP BY DATE(transaction_date)
        ORDER BY txn_date
    """)
    daily_rows = cursor.fetchall()
    daily_path = ETL_DIR / "daily_aggregation.csv"
    with open(daily_path, 'w', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['txn_date', 'txn_count', 'total_amount'])
        writer.writerows(daily_rows)
    print(f"ETL output: {daily_path} ({len(daily_rows)} rows)")

    conn.close()


def seed_dashboard_json():
    """Create dashboard JSON output files."""
    conn = sqlite3.connect(str(DB_PATH))
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*), COALESCE(SUM(amount), 0), COALESCE(AVG(amount), 0) FROM transactions")
    total_row = cursor.fetchone()

    cursor.execute("""
        SELECT status, COUNT(*) as count
        FROM transactions GROUP BY status
    """)
    status_counts = {row[0]: row[1] for row in cursor.fetchall()}

    cursor.execute("""
        SELECT r.name, COUNT(*), COALESCE(SUM(t.amount), 0)
        FROM transactions t
        JOIN regions r ON t.region_id = r.region_id
        GROUP BY r.name
    """)
    region_data = [{'region': r[0], 'count': r[1], 'total': r[2]} for r in cursor.fetchall()]

    total_txns = total_row[0] if total_row[0] else 0
    total_revenue = total_row[1] if total_row[1] else 0
    total_avg = total_row[2] if total_row[2] else 0

    dashboard = {
        "dashboard_name": "Sales Performance Dashboard",
        "generated_at": datetime.now().isoformat(),
        "summary": {
            "total_transactions": total_txns,
            "total_revenue": round(total_revenue, 2),
            "average_transaction_value": round(total_avg, 2),
            "approval_rate": round(
                (status_counts.get('completed', 0) / total_txns * 100) if total_txns > 0 else 0, 2
            ),
            "success_rate": round(
                ((status_counts.get('completed', 0) + status_counts.get('pending', 0)) / total_txns * 100) if total_txns > 0 else 0, 2
            ),
            "failure_rate": round(
                ((status_counts.get('failed', 0) + status_counts.get('refunded', 0)) / total_txns * 100) if total_txns > 0 else 0, 2
            ),
        },
        "region_breakdown": region_data,
        "status_breakdown": status_counts,
        "fraud_rate": round(
            (status_counts.get('failed', 0) / total_txns * 100) if total_txns > 0 else 0, 2
        ),
    }

    dashboard_path = DASHBOARD_DIR / "sales_dashboard.json"
    with open(dashboard_path, 'w') as f:
        json.dump(dashboard, f, indent=2)
    print(f"Dashboard JSON: {dashboard_path}")

    cursor.execute("""
        SELECT DATE(transaction_date) as txn_date, COUNT(*) as volume
        FROM transactions
        GROUP BY DATE(transaction_date)
        ORDER BY txn_date
    """)
    daily_volume = [{'date': r[0], 'volume': r[1]} for r in cursor.fetchall()]
    volume_path = DASHBOARD_DIR / "daily_volume.json"
    with open(volume_path, 'w') as f:
        json.dump(daily_volume, f, indent=2)
    print(f"Dashboard JSON: {volume_path}")

    conn.close()


if __name__ == "__main__":
    print("=" * 50)
    print("  DataGuard-QA: Seeding Data")
    print("=" * 50)
    seed_database()
    seed_csv_files()
    seed_dashboard_json()
    print("\nData seeding complete!")
    print(f"  Database: {DB_PATH}")
    print(f"  Source CSV: {SOURCE_DIR}")
    print(f"  ETL Output: {ETL_DIR}")
    print(f"  Dashboard JSON: {DASHBOARD_DIR}")
