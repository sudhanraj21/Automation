#!/usr/bin/env python3
"""CLI entry point for AI report generation."""
import sys
import os
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / 'src'))

from ai.quality_report import generate_report

if __name__ == "__main__":
    generate_report()
