"""Build, run, and verify the StudySense synthetic demonstration on localhost."""
from __future__ import annotations

import argparse
from contextlib import ExitStack, contextmanager
import json
import os
from pathlib import Path
import signal
import socket
import subprocess
import sys
import tempfile
import time
from urllib.error import URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "demo"
WEB = ROOT / "web"
API_PORT = 8105
WEB_PORT = 3105
API = f"http://127.0.0.1:{API_PORT}"
FRONTEND = f"http://127.0.0.1:{WEB_PORT}"
MODE = "SYNTHETIC_ONLY_PRIVACY_SAFE"


def check_ports():
    for port in (API_PORT, WEB_PORT):
        with socket.socket() as listener:
            try:
                listener.bind(("127.0.0.1", port))
            except OSError as error:
                raise RuntimeError(f"Local port {port} is in use. Stop the process using it before starting the demo.") from error


@contextmanager
def service(command, *, cwd, env, log):
    with log.open("wb") as stream:
        process = subprocess.Popen(
            command, cwd=cwd, env=env, stdout=stream, stderr=subprocess.STDOUT,
            start_new_session=os.name != "nt",
            creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0,
        )
        try:
            yield process
        finally:
            if process.poll() is None:
                if os.name == "nt":
                    subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"], capture_output=True)
                else:
                    os.killpg(process.pid, signal.SIGTERM)
                try:
                    process.wait(timeout=8)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()


def wait_for_synthetic_api(url, process, log):
    deadline = time.monotonic() + 45
    while time.monotonic() < deadline and process.poll() is None:
        try:
            with urlopen(f"{url}/demo/provenance" if url == API else f"{url}/api/demo/provenance", timeout=3) as response:
                provenance = json.load(response)
                if provenance.get("demonstration_mode") != MODE or provenance.get("synthetic_profiles") != [901, 902, 903, 904]:
                    raise RuntimeError(f"Unexpected demo provenance at {url}.")
                return
        except (URLError, TimeoutError):
            time.sleep(0.3)
    raise RuntimeError(f"Service was unavailable at {url}. See {log.name}.")


def run(args, evidence):
    check_ports()
    env = {
        **os.environ, "API_URL": API, "NEXT_PUBLIC_API_URL": "/api", "NEXT_PUBLIC_STUDYSENSE_SYNTHETIC_DEMO": "1",
        "NEXT_TELEMETRY_DISABLED": "1", "DEMO_EVIDENCE_DIR": str(evidence),
        "PYTHONDONTWRITEBYTECODE": "1", "OPENBLAS_NUM_THREADS": "1",
        "OMP_NUM_THREADS": "1", "MKL_NUM_THREADS": "1",
    }
    next_cli = WEB / "node_modules/next/dist/bin/next"
    playwright = DEMO / "node_modules/@playwright/test/cli.js"
    if not next_cli.is_file() or (not args.skip_browser and not playwright.is_file()):
        raise RuntimeError("Install web and demo dependencies with npm ci before running the demonstration.")

    backend_log = evidence / "backend.log"
    frontend_log = evidence / "frontend.log"
    with ExitStack() as stack:
        backend = stack.enter_context(service(
            [sys.executable, "-m", "uvicorn", "demo.synthetic_server:get_synthetic_app", "--factory",
             "--host", "127.0.0.1", "--port", str(API_PORT)],
            cwd=ROOT, env=env, log=backend_log,
        ))
        wait_for_synthetic_api(API, backend, backend_log)
        command = ["node", str(next_cli)]
        print("Building the synthetic frontend.", flush=True)
        subprocess.run([*command, "build"], cwd=WEB, env=env, check=True)
        frontend = stack.enter_context(service(
            [*command, "start", "--hostname", "127.0.0.1", "--port", str(WEB_PORT)],
            cwd=WEB, env=env, log=frontend_log,
        ))
        wait_for_synthetic_api(FRONTEND, frontend, frontend_log)
        with urlopen(FRONTEND, timeout=45) as response:
            if b"StudySense synthetic demonstration" not in response.read():
                raise RuntimeError("The frontend is missing its synthetic demonstration label.")
        print(f"Synthetic frontend ready at {FRONTEND}", flush=True)

        subprocess.run(
            [sys.executable, "-m", "pytest", "-q", "-p", "no:cacheprovider",
             "demo/test_synthetic_demo.py", f"--junitxml={evidence / 'synthetic-api.xml'}"],
            cwd=ROOT, env=env, check=True,
        )
        if not args.skip_browser:
            subprocess.run(
                ["node", str(playwright), "test", "--config=demo/playwright.config.ts"],
                cwd=ROOT, env=env, check=True,
            )
        if args.serve:
            print(f"Open {FRONTEND}. Press Ctrl+C to stop both services.", flush=True)
            while backend.poll() is None and frontend.poll() is None:
                time.sleep(0.5)
            raise RuntimeError("A demo service stopped. See the service logs in the evidence directory.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--serve", action="store_true", help="Keep the verified frontend and backend running.")
    parser.add_argument("--skip-browser", action="store_true", help="Skip Playwright; still start both services and test the API.")
    args = parser.parse_args()
    output = DEMO / "evidence"
    output.mkdir(exist_ok=True)
    evidence = Path(tempfile.mkdtemp(prefix="verification-", dir=output))
    print(f"Evidence directory: demo/evidence/{evidence.name}", flush=True)
    try:
        run(args, evidence)
    except KeyboardInterrupt:
        print("Demo services stopped.")
        return 0 if args.serve else 130
    except subprocess.CalledProcessError as error:
        return error.returncode
    except (OSError, RuntimeError) as error:
        print(error, file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
