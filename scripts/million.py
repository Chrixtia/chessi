"""Build the rated extension from the pinned CC0 Lichess packs in README.md."""
import gzip
import hashlib
import json
import re
import sqlite3
import sys
from pathlib import Path

import chess

source = Path(sys.argv[1])
ids, starts, positions = set(), set(), set()


def include(key, fen, line):
    start = fen.split(" ")[0]
    if key in ids or start in starts:
        return False
    moves = line.split()
    if len(moves) not in (2, 4, 6, 8):
        return False
    board = chess.Board(fen)
    board.push_uci(moves[0])
    position = board.board_fen()
    if position in positions:
        return False
    for move in moves[1:]:
        board.push_uci(move)
    ids.add(key)
    starts.add(start)
    positions.add(position)
    return True


for puzzle in json.loads(Path("lib/puzzles.json").read_text()):
    if not include(puzzle["id"], puzzle["fen"], " ".join(puzzle["moves"])):
        raise ValueError(puzzle["id"])
legacy = []
with gzip.open(sys.argv[2], "rt") as stream:
    for row in stream:
        rating, key, fen, line = row.strip().split(",")
        legacy.append((int(rating), key, fen, line))
        if not include(key, fen, line):
            raise ValueError(key)

rows = []
for pack in json.loads((source / "packs.json").read_text())["packs"][:5]:
    data = gzip.decompress((source / pack["file"]).read_bytes())
    if hashlib.sha256(data).hexdigest() != pack["sha256"]:
        raise ValueError(pack["file"])
    db = sqlite3.connect(":memory:")
    db.deserialize(data)
    db.execute("PRAGMA trusted_schema=OFF")
    for key, fen, line, rating in db.execute(
        "SELECT puzzle_id, fen, moves, rating FROM puzzles ORDER BY id"
    ):
        if not re.fullmatch("[A-Za-z0-9]{5}", key) or not 0 < rating <= 4000:
            continue
        if include(key, fen, line):
            rows.append((rating, key, fen, line))
    db.close()
    print(pack["file"], len(rows), "eligible", flush=True)
    if len(rows) >= 900_000:
        break

if len(rows) < 900_000:
    raise ValueError("Insufficient unique puzzles")
# Sample evenly over the rating-sorted input so the final pack is balanced.
rows = [rows[i * len(rows) // 900_000] for i in range(900_000)]
rows.extend(legacy)
rows.sort(key=lambda r: r[0])
if len(rows) != 1_000_000:
    raise ValueError("Incomplete expansion")

destination = Path("public/tactics")
destination.mkdir(exist_ok=True)
directory = []
ranges = []
for i in range(0, len(rows), 10_000):
    number = i // 10_000
    batch = rows[i:i+10_000]
    ranges.append([batch[0][0], batch[-1][0]])
    directory.extend(key + chr(number) for _, key, _, _ in batch)
    text = "\n".join(f"{rating},{key},{fen},{line}" for rating, key, fen, line in batch)
    (destination / f"{number}.gz").write_bytes(gzip.compress(text.encode(), mtime=0))
# Fixed-width ASCII records allow binary search without a million JS objects.
index = "".join(sorted(directory)).encode("ascii")
Path("public/tactics/index.gz").write_bytes(gzip.compress(index, mtime=0))
Path("lib/ranges.json").write_text(json.dumps(ranges) + "\n")
print(len(rows) + 1000, "unique puzzles verified")
