
# Summarize the server's log file: how often the experiment was opened and
# how often results were submitted.
#
# Usage, from the top of the repository:
#
#   Rscript R/logfile_analysis.R demo_selfpacedreading/nohup.out
#
# or from inside an experiment's directory:  Rscript ../R/logfile_analysis.R
# (the log file defaults to ./nohup.out).
#
# Base R only.  The log is messy (including hacking attempts), so treat the
# numbers as approximate.

args <- commandArgs(trailingOnly = TRUE)
log_path <- if (length(args) >= 1) args[1] else "nohup.out"
if (!file.exists(log_path)) stop("No log file '", log_path, "'.")

# Keep only lines in the standard access log format, e.g.
#
#   203.0.113.7 - - [2026-11-16 10:26:44] "GET / HTTP/1.1" 200 1498 0.002282
#
# (drops server messages and most hacking attempts).
lines <- readLines(log_path, warn = FALSE, encoding = "UTF-8")
lines <- iconv(lines, "UTF-8", "UTF-8", sub = "?")
pattern <- '^(\\S+) - - \\[([^]]+)\\] "([^"]*)" ([0-9]{3}) (\\S+) (\\S+)$'
access <- lines[grepl(pattern, lines)]
if (length(access) == 0) stop("No access log lines in '", log_path, "'.")

d <- data.frame(
  IP       = sub(pattern, "\\1", access),
  datetime = as.POSIXct(sub(pattern, "\\2", access), format = "%Y-%m-%d %H:%M:%S"),
  request  = sub(pattern, "\\3", access),
  code     = sub(pattern, "\\4", access),
  stringsAsFactors = FALSE)

message(length(access), " of ", length(lines), " lines are access log lines, from ",
        format(min(d$datetime, na.rm = TRUE)), " to ", format(max(d$datetime, na.rm = TRUE)), ".")

# Tally of HTTP response codes:
message("\nHTTP response codes:")
print(table(code = d$code))

# Times the experiment was opened (successful start-page requests, incl. reloads).
ok <- d$code == "200"
d.loads <- d[ok & grepl("^GET / ", d$request), ]
message("\nExperiment opened: ", nrow(d.loads), " time(s), from ",
        length(unique(d.loads$IP)), " IP address(es).")

# Results submitted (successful /store requests, survey not counted).
d.store <- d[ok & grepl("^POST /store", d$request) & !grepl("kind=survey", d$request), ]
message("Results submitted: ", nrow(d.store), " time(s), from ",
        length(unique(d.store$IP)), " IP address(es).")

# IP addresses that opened the experiment more than once.
repeated <- d.loads[duplicated(d.loads$IP) | duplicated(d.loads$IP, fromLast = TRUE), ]
if (nrow(repeated) > 0) {
  message("\nIP addresses that opened the experiment more than once:")
  print(repeated[order(repeated$IP, repeated$datetime), c("IP", "datetime")], row.names = FALSE)
}

# Share of openers who submitted (assumes one participant per IP).
opened <- unique(d.loads$IP)
message("\nOf the IP addresses that opened the experiment, how many submitted results:")
print(table(stored_data = opened %in% d.store$IP))
