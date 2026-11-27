from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
METRICS = ROOT / 'frontend' / 'lib' / 'metrics.ts'

def test_phase3_shared_metrics_engine_exists():
    text = METRICS.read_text()
    for symbol in ['summarizeTrace', 'classifyInput', 'detectGrowth', 'binarySearchRaw']:
        assert f'function {symbol}' in text

def test_phase3_all_labs_use_shared_metrics():
    pages = [
        ROOT/'frontend/app/playground/race/page.tsx',
        ROOT/'frontend/app/playground/complexity/page.tsx',
        ROOT/'frontend/app/playground/whatif/page.tsx',
    ]
    for page in pages:
        assert "lib/metrics" in page.read_text()

def test_phase3_complexity_is_trace_based():
    text = (ROOT/'frontend/app/playground/complexity/page.tsx').read_text()
    assert 'bubbleTrace' in text and 'binaryTrace' in text and 'summarizeTrace' in text
    assert 'Observed from traces' in text

def test_phase3_whatif_checks_binary_precondition():
    text = (ROOT/'frontend/app/playground/whatif/page.tsx').read_text()
    assert 'Binary Search requires sorted input' in text
    assert 'binarySearchRaw' in text
