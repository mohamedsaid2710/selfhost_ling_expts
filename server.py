#!/usr/bin/env python3

# Optimized Backend for jsPsych Experiments
# Serves the experiment from the directory it is started in, on every device.

import io
import os
import csv
import sys
import uuid
import fcntl
import logging

# Set up logging to provide clear feedback in the console/log files
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)

# Initialize gevent for high-concurrency async support
try:
    from gevent import monkey
    monkey.patch_all()
    SERVER_TYPE = 'gevent'
except ImportError:
    logging.warning("gevent not found. Falling back to default server (not recommended for production).")
    SERVER_TYPE = 'wsgiref'

from bottle import route, request, response, run, static_file, HTTPError

# --- CONFIGURATION ---
MAX_DATA = 1024 * 5000  # Allow up to 5MB payloads
DATA_DIR = "data"       # Subdirectory for results
LIST_COUNTER = os.path.join(DATA_DIR, "list_counter.txt")
# ---------------------


def ensure_data_dir():
    """Create the results directory, or fail loudly if the path is unusable."""
    if os.path.exists(DATA_DIR):
        if not os.path.isdir(DATA_DIR):
            raise HTTPError(500, f"Critical error: '{DATA_DIR}' exists but is not a directory.")
    else:
        os.makedirs(DATA_DIR)
        logging.info(f"Created directory: {DATA_DIR}")


def no_store(result):
    """
    Mark a response as uncacheable, so participants never get a stale copy.
    Set on the returned object: static_file() returns its own HTTPResponse.
    """
    setter = getattr(result, 'set_header', None)
    if setter is not None:
        setter('Cache-Control', 'no-store, must-revalidate')
    else:
        response.set_header('Cache-Control', 'no-store, must-revalidate')
    return result


@route('/')
def serve_index():
    """Serve experiment.html or index.html."""
    for filename in ["experiment.html", "index.html"]:
        if os.path.exists(filename):
            logging.info(f"Serving entry point: {filename}")
            return no_store(static_file(filename, root='.'))
    return HTTPError(404, "No experiment.html or index.html found in the current directory.")


# data/list_counter.txt: the rotation position and, per list, how many
# participants started and completed it.  An old file holding a bare number
# is still read.
LIST_COUNTER_NOTES = (
    "# Latin square lists, kept up to date by server.py.  Do not edit while\n"
    "# the experiment is running.\n"
    "#\n"
    "# next_participant: participants assigned a list so far; the next one\n"
    "#   gets list (next_participant mod number of lists) + 1.\n"
    "# started:   participants who were given this list.\n"
    "# completed: of those, how many sent their data.\n"
    "# started - completed = dropouts (and reloads of the page).\n"
    "#\n"
    "# Delete this file to start again at list 1 with all counts at zero.\n"
    "\n"
)


def read_list_counter(f):
    """Parse list_counter.txt (either format) into a dict."""
    f.seek(0)
    text = f.read()
    state = {"next": 0, "started": {}, "completed": {}}
    if text.strip().isdigit():                 # older format: a bare number
        state["next"] = int(text.strip())
        return state
    for line in text.splitlines():
        parts = line.split()
        if not parts or parts[0].startswith("#"):
            continue
        if parts[0] == "next_participant" and len(parts) == 2 and parts[1].isdigit():
            state["next"] = int(parts[1])
        elif len(parts) == 3 and all(p.isdigit() for p in parts):
            state["started"][int(parts[0])] = int(parts[1])
            state["completed"][int(parts[0])] = int(parts[2])
    return state


def write_list_counter(f, state):
    lists = sorted(set(state["started"]) | set(state["completed"]))
    lines = [LIST_COUNTER_NOTES,
             f"next_participant {state['next']}\n\n",
             "list  started  completed\n"]
    for n in lists:
        lines.append(f"{n:<4} {state['started'].get(n, 0):>8} {state['completed'].get(n, 0):>10}\n")
    f.seek(0)
    f.truncate()
    f.write("".join(lines))
    f.flush()
    os.fsync(f.fileno())


def update_list_counter(update):
    """
    Read list_counter.txt, apply update(state), write it back and return
    update()'s result, all under an exclusive lock.
    """
    ensure_data_dir()
    fd = os.open(LIST_COUNTER, os.O_RDWR | os.O_CREAT, 0o644)
    with os.fdopen(fd, 'r+', encoding='utf-8') as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        try:
            state = read_list_counter(f)
            result = update(state)
            write_list_counter(f, state)
        finally:
            fcntl.flock(f, fcntl.LOCK_UN)
    return result


def list_of_submission(content):
    """
    The list number (1, 2, ...) from a results file's `list` column (3 or
    "L3"; fillers are 0).  None if there is no such column.
    """
    try:
        for row in csv.DictReader(io.StringIO(content)):
            value = str(row.get("list") or "").strip().lstrip("Ll")
            if value.isdigit() and int(value) > 0:
                return int(value)
    except csv.Error:
        pass
    return None


@route('/get_list')
def get_list():
    """Participant k gets list k mod n.  Returns the index counted from 0."""
    try:
        n_lists = int(request.query.get('n', 4))
    except (TypeError, ValueError):
        raise HTTPError(400, "Parameter 'n' must be an integer.")
    if n_lists < 1:
        raise HTTPError(400, "Parameter 'n' must be at least 1.")

    def assign(state):
        assigned = state["next"] % n_lists
        state["next"] += 1
        for n in range(1, n_lists + 1):           # show every list, even at 0
            state["started"].setdefault(n, 0)
        state["started"][assigned + 1] += 1
        return assigned

    assigned = update_list_counter(assign)
    logging.info(f"Assigned list {assigned + 1} of {n_lists}.")
    return str(assigned)


# data/results_<uuid>.csv: one file per participant (trials).
# data/survey.csv: one row per participant, linked by participant_id.
SURVEY_FILE = os.path.join(DATA_DIR, "survey.csv")


def append_survey(content):
    """
    Append one questionnaire row to data/survey.csv (header only if new).
    Parsed with the csv module (answers may contain newlines), locked, and
    fsynced before the reply.
    """
    parsed = [r for r in csv.reader(io.StringIO(content)) if any(c.strip() for c in r)]
    if len(parsed) < 2:
        raise HTTPError(400, "Survey payload needs a header and one row.")
    header, rows = parsed[0], parsed[1:]

    ensure_data_dir()
    fd = os.open(SURVEY_FILE, os.O_RDWR | os.O_CREAT | os.O_APPEND, 0o644)
    with os.fdopen(fd, "r+", encoding="utf-8") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        try:
            # LF endings; quote every field like the experiment does.
            w = csv.writer(f, lineterminator="\n", quoting=csv.QUOTE_ALL)
            f.seek(0, os.SEEK_END)
            if f.tell() == 0:
                w.writerow(header)
            for row in rows:
                w.writerow(row)
            f.flush()
            os.fsync(f.fileno())
        finally:
            fcntl.flock(f, fcntl.LOCK_UN)


def write_results(content):
    """Write the trials, as received, to a new data/results_<uuid>.csv (fsynced)."""
    ensure_data_dir()
    path = os.path.join(DATA_DIR, f"results_{uuid.uuid4()}.csv")
    with open(path, "w", encoding="utf-8") as f:
        f.write(content)
        f.flush()
        os.fsync(f.fileno())
    return path


@route('/store', method="POST")
def store_data():
    """Store trials (default) or the questionnaire (?kind=survey)."""
    try:
        body = request.body
        raw = body.read(MAX_DATA)

        # Check the size (in bytes) before decoding.
        if len(body.read(1)) != 0:
            logging.error("Rejected data: Payload exceeds 5MB limit.")
            raise HTTPError(413, "Payload too large.")

        content = raw.decode('utf-8')

        # Whitelisted: `results` (default) or `survey`.
        kind = request.query.get('kind', 'results')
        if kind not in ('results', 'survey'):
            raise HTTPError(400, "Unknown kind; expected 'results' or 'survey'.")

        if kind == 'survey':
            append_survey(content)
            logging.info("Appended a survey row to %s", SURVEY_FILE)
            return "Your data has been recorded. You may now close this window."

        path = write_results(content)
        logging.info("Wrote a participant's trials to %s", path)

        # Count the completion (after the data is saved; failures only logged).
        list_no = list_of_submission(content)
        if list_no is not None:
            try:
                def complete(state):
                    state["completed"][list_no] = state["completed"].get(list_no, 0) + 1
                update_list_counter(complete)
            except Exception:
                logging.exception("Data saved, but could not update %s:", LIST_COUNTER)

        return "Your data has been recorded. You may now close this window."

    except HTTPError:
        raise
    except UnicodeDecodeError:
        raise HTTPError(400, "Invalid data encoding (expected UTF-8).")
    except Exception:
        logging.exception("Internal error during data storage:")
        raise HTTPError(500, "Internal Server Error: Could not save data.")


# Registered last: this catch-all must not shadow the specific routes above.
@route('/<filename:path>')
def serve_assets(filename):
    """Serve static files with an allowed extension."""
    # Never serve data/ (participants' results).  normpath + casefold catch
    # "./data", "Data/" etc.; static_file() itself refuses "../".
    first_component = os.path.normpath(filename).lstrip(os.sep).split(os.sep)[0]
    if first_component.casefold() == DATA_DIR.casefold():
        logging.warning(f"Blocked access to the results directory: {filename}")
        return HTTPError(403, "Access denied.")

    allowed_exts = ('.js', '.tsv', '.png', '.css', '.html', '.json', '.csv', '.txt', '.woff2', '.woff', '.ttf', '.svg')
    if any(filename.lower().endswith(ext) for ext in allowed_exts):
        return no_store(static_file(filename, root='.'))

    logging.warning(f"Blocked access to restricted or missing file: {filename}")
    return HTTPError(403, "Access denied to this file type.")


def announce(scheme, port):
    """Print the browsable address (as a clickable link where supported)."""
    url = f"{scheme}://localhost/"
    if port not in (80, 443):
        url = f"{scheme}://localhost:{port}/"

    # Plain URL when not printing to a terminal.
    if sys.stdout.isatty():
        url = f"\033]8;;{url}\033\\{url}\033]8;;\033\\"

    print(f"\n  Open the experiment here:  {url}\n", flush=True)


def start_server():
    """Start HTTPS if certificates exist, otherwise HTTP."""
    host = '0.0.0.0'
    cert_file = "cert.pem"
    key_file = "key.pem"

    try:
        # Check for SSL certificates to enable HTTPS
        if os.path.exists(cert_file) and os.path.exists(key_file):
            port = 443
            logging.info(f"Launching SECURE server on port {port}...")
            announce("https", port)
            run(host=host, port=port, server=SERVER_TYPE, certfile=cert_file, keyfile=key_file)
        else:
            port = 80
            logging.info(f"Launching server on port {port}...")
            announce("http", port)
            run(host=host, port=port, server=SERVER_TYPE)

    except OSError as e:
        if e.errno == 98:
            logging.error("Address already in use. Is another server running?")
        elif e.errno == 13:
            logging.error("Permission denied. Port 80/443 requires 'sudo' privileges.")
        else:
            logging.error(f"Failed to bind server: {e}")

        # Cleanup PID tracking if run via Makefile
        if os.path.exists("nohup.pid"):
            try:
                os.remove("nohup.pid")
            except OSError:
                pass
        sys.exit(1)


if __name__ == "__main__":
    start_server()
