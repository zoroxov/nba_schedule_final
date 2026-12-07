from pydantic import BaseModel


class TeamSchema(BaseModel):
    id: int
    conference: str
    division: str
    city: str
    name: str
    full_name: str
    abbreviation: str


class TeamsResponse(BaseModel):
    data: list[TeamSchema]