"""Report generation utility for DataGuard-QA validation results."""
import json
from typing import List, Dict, Any
from pathlib import Path
from datetime import datetime
from jinja2 import Template


def save_results_json(results: List[Any], output_path: Path, label: str):
    output_path.parent.mkdir(parents=True, exist_ok=True)
    data = [r.model_dump() if hasattr(r, 'model_dump') else r for r in results]
    with open(output_path, 'w') as f:
        json.dump(data, f, indent=2, default=str)
    print(f"{label} saved: {output_path} ({len(data)} records)")


def generate_html_report(
    source_results: List[Any],
    recon_results: List[Any],
    kpi_results: List[Any],
    output_path: Path,
):
    template = Template("""
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>DataGuard-QA Validation Report</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background: #f5f7fa; color: #333; padding: 20px; }
    .container { max-width: 1200px; margin: 0 auto; }
    h1 { color: #1a1a2e; margin-bottom: 5px; }
    .subtitle { color: #666; margin-bottom: 20px; }
    .summary-cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 15px; margin-bottom: 30px; }
    .card { background: white; border-radius: 8px; padding: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .card h3 { font-size: 14px; color: #666; margin-bottom: 8px; text-transform: uppercase; }
    .card .value { font-size: 28px; font-weight: bold; }
    .card .value.pass { color: #28a745; }
    .card .value.fail { color: #dc3545; }
    .card .value.warn { color: #ffc107; }
    .section { background: white; border-radius: 8px; padding: 20px; margin-bottom: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); }
    .section h2 { color: #1a1a2e; margin-bottom: 15px; padding-bottom: 10px; border-bottom: 2px solid #e9ecef; }
    table { width: 100%; border-collapse: collapse; }
    th { background: #1a1a2e; color: white; padding: 10px 12px; text-align: left; font-size: 13px; }
    td { padding: 8px 12px; border-bottom: 1px solid #e9ecef; font-size: 13px; }
    tr:hover { background: #f8f9fa; }
    .badge { display: inline-block; padding: 3px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; }
    .badge-pass { background: #d4edda; color: #155724; }
    .badge-fail { background: #f8d7da; color: #721c24; }
    .badge-match { background: #d4edda; color: #155724; }
    .badge-mismatch { background: #f8d7da; color: #721c24; }
    .badge-critical { background: #dc3545; color: white; }
    .badge-high { background: #fd7e14; color: white; }
    .badge-medium { background: #ffc107; color: #333; }
    .badge-low { background: #17a2b8; color: white; }
    .timestamp { color: #999; font-size: 12px; margin-top: 20px; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    <h1>DataGuard-QA Validation Report</h1>
    <p class="subtitle">Automated Data Quality, Reconciliation, and KPI Validation</p>

    <div class="summary-cards">
      <div class="card">
        <h3>Source Validation</h3>
        <div class="value {{ 'pass' if source_summary.pass_rate >= 90 else 'warn' if source_summary.pass_rate >= 70 else 'fail' }}">
          {{ source_summary.pass_rate }}%
        </div>
        <p>{{ source_summary.passed }}/{{ source_summary.total_checks }} passed</p>
      </div>
      <div class="card">
        <h3>Reconciliation</h3>
        <div class="value {{ 'pass' if recon_summary.match_rate >= 90 else 'warn' if recon_summary.match_rate >= 70 else 'fail' }}">
          {{ recon_summary.match_rate }}%
        </div>
        <p>{{ recon_summary.matches }}/{{ recon_summary.total_checks }} matched</p>
      </div>
      <div class="card">
        <h3>KPI Validation</h3>
        <div class="value {{ 'pass' if kpi_summary.pass_rate >= 90 else 'warn' if kpi_summary.pass_rate >= 70 else 'fail' }}">
          {{ kpi_summary.pass_rate }}%
        </div>
        <p>{{ kpi_summary.passed }}/{{ kpi_summary.total_kpis }} passed</p>
      </div>
    </div>

    <div class="section">
      <h2>Source Validation Results</h2>
      <table>
        <tr><th>Table</th><th>Check</th><th>Status</th><th>Severity</th><th>Message</th></tr>
        {% for r in source_results %}
        <tr>
          <td>{{ r.table }}</td>
          <td>{{ r.check_name }}</td>
          <td><span class="badge badge-{{ 'pass' if r.status == 'PASS' else 'fail' }}">{{ r.status }}</span></td>
          <td><span class="badge badge-{{ r.severity }}">{{ r.severity }}</span></td>
          <td>{{ r.message }}</td>
        </tr>
        {% endfor %}
      </table>
    </div>

    <div class="section">
      <h2>Reconciliation Results</h2>
      <table>
        <tr><th>Source A</th><th>Source B</th><th>Metric</th><th>Status</th><th>Value A</th><th>Value B</th><th>Message</th></tr>
        {% for r in recon_results %}
        <tr>
          <td>{{ r.source_a }}</td>
          <td>{{ r.source_b }}</td>
          <td>{{ r.metric }}</td>
          <td><span class="badge badge-{{ 'match' if r.status == 'MATCH' else 'mismatch' }}">{{ r.status }}</span></td>
          <td>{{ r.value_a }}</td>
          <td>{{ r.value_b }}</td>
          <td>{{ r.message }}</td>
        </tr>
        {% endfor %}
      </table>
    </div>

    <div class="section">
      <h2>KPI Validation Results</h2>
      <table>
        <tr><th>KPI</th><th>Expected</th><th>Actual</th><th>Status</th><th>Difference</th><th>Message</th></tr>
        {% for r in kpi_results %}
        <tr>
          <td><strong>{{ r.kpi_name }}</strong></td>
          <td>{{ r.expected_value }}</td>
          <td>{{ r.actual_value }}</td>
          <td><span class="badge badge-{{ 'pass' if r.status == 'PASS' else 'fail' }}">{{ r.status }}</span></td>
          <td>{{ r.difference }}</td>
          <td>{{ r.message }}</td>
        </tr>
        {% endfor %}
      </table>
    </div>

    <div class="timestamp">Generated: {{ timestamp }}</div>
  </div>
</body>
</html>
    """)

    source_dicts = [r.model_dump() if hasattr(r, 'model_dump') else r for r in source_results]
    recon_dicts = [r.model_dump() if hasattr(r, 'model_dump') else r for r in recon_results]
    kpi_dicts = [r.model_dump() if hasattr(r, 'model_dump') else r for r in kpi_results]

    source_pass = sum(1 for r in source_results if r.status == 'PASS')
    recon_match = sum(1 for r in recon_results if r.status == 'MATCH')
    kpi_pass = sum(1 for r in kpi_results if r.status == 'PASS')

    html = template.render(
        source_results=source_dicts,
        recon_results=recon_dicts,
        kpi_results=kpi_dicts,
        source_summary={
            'total_checks': len(source_results),
            'passed': source_pass,
            'pass_rate': round(source_pass / len(source_results) * 100, 2) if source_results else 0,
        },
        recon_summary={
            'total_checks': len(recon_results),
            'matches': recon_match,
            'match_rate': round(recon_match / len(recon_results) * 100, 2) if recon_results else 0,
        },
        kpi_summary={
            'total_kpis': len(kpi_results),
            'passed': kpi_pass,
            'pass_rate': round(kpi_pass / len(kpi_results) * 100, 2) if kpi_results else 0,
        },
        timestamp=datetime.now().isoformat(),
    )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with open(output_path, 'w') as f:
        f.write(html)

    print(f"HTML report generated: {output_path}")
