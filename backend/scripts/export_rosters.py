import asyncio
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.services.espn_roster import get_roster  # noqa: E402

OUT = Path(__file__).resolve().parents[1] / "app" / "data" / "rosters.json"


async def main():
    result = {}
    for team_id in range(1, 31):
        try:
            data = await get_roster(team_id)
            result[str(team_id)] = data
            print(team_id, "ok", len(data.get("data", [])))
        except Exception as exc:
            print(team_id, "ошибка", repr(exc))
        await asyncio.sleep(1)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        json.dumps(result, ensure_ascii=False, default=str),
        encoding="utf-8",
    )
    print("Сохранено команд:", len(result), "->", OUT)


asyncio.run(main())
