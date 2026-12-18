"""When the speech helper is awake.

Rule (all times in the timezone from settings.txt, India by default):
  - Saturday, Sunday and every date listed in holidays.txt: awake all day.
  - Other days (market days): awake only between WEEKDAY_OPEN_FROM and WEEKDAY_OPEN_UNTIL.
    With the defaults 16:00 and 04:00 that means it rests from 4 am to 4 pm.
"""
from datetime import date, datetime, time, timedelta


def parse_hhmm(text, default):
    try:
        h, m = str(text).strip().split(":")
        return time(int(h), int(m))
    except Exception:
        return default


def parse_holidays(text):
    """One date per line, written 2026-12-25. Anything after # is a note. Bad lines are ignored."""
    out = set()
    for line in text.splitlines():
        line = line.split("#", 1)[0].strip()
        if not line:
            continue
        try:
            out.add(date.fromisoformat(line[:10]))
        except ValueError:
            pass
    return out


def is_market_day(d, holidays, weekends_open=True):
    if weekends_open and d.weekday() >= 5:
        return False
    return d not in holidays


def is_open(now, holidays, open_from=time(16, 0), open_until=time(4, 0), weekends_open=True):
    """now: a datetime already in the local timezone."""
    if not is_market_day(now.date(), holidays, weekends_open):
        return True
    t = now.time()
    if open_from == open_until:
        return True
    if open_from < open_until:           # same-day window, for example 16:00 to 23:00
        return open_from <= t < open_until
    return t >= open_from or t < open_until  # window that passes midnight, for example 16:00 to 04:00


def next_open(now, holidays, open_from=time(16, 0), open_until=time(4, 0), weekends_open=True):
    """The next moment the helper wakes up (now itself if it is awake)."""
    probe = now.replace(second=0, microsecond=0)
    for _ in range(8 * 24 * 60):
        if is_open(probe, holidays, open_from, open_until, weekends_open):
            return probe
        probe += timedelta(minutes=1)
    return probe


def label(t):
    """16:00 -> '4 pm', 16:30 -> '4:30 pm'."""
    h = t.hour % 12 or 12
    return f"{h}{'' if t.minute == 0 else ':%02d' % t.minute} {'am' if t.hour < 12 else 'pm'}"
