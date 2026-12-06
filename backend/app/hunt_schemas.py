"""Request models for private hunt records. Coordinates are WGS84 decimal degrees."""
from datetime import datetime
from typing import Literal
from uuid import UUID, uuid4

from pydantic import BaseModel, Field, field_validator, model_validator


def require_aware(value: datetime) -> datetime:
    if value.tzinfo is None or value.utcoffset() is None:
        raise ValueError("A timezone offset is required (for example 2026-12-06T08:00:00-05:00)")
    return value


class HuntStart(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    title: str = Field(default="Untitled hunt", min_length=1, max_length=120)
    started_at: datetime
    start_latitude: float = Field(ge=-90, le=90)
    start_longitude: float = Field(ge=-180, le=180)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("started_at")
    @classmethod
    def aware_start(cls, value: datetime) -> datetime:
        return require_aware(value)

    @field_validator("title")
    @classmethod
    def nonblank_title(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Title cannot be blank")
        return value


class HuntEnd(BaseModel):
    ended_at: datetime
    end_latitude: float | None = Field(default=None, ge=-90, le=90)
    end_longitude: float | None = Field(default=None, ge=-180, le=180)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("ended_at")
    @classmethod
    def aware_end(cls, value: datetime) -> datetime:
        return require_aware(value)

    @model_validator(mode="after")
    def both_end_coordinates(self):
        if (self.end_latitude is None) != (self.end_longitude is None):
            raise ValueError("Provide both end_latitude and end_longitude, or neither")
        return self


class TrackPointIn(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    seq: int = Field(ge=0)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy_m: float | None = Field(default=None, ge=0, le=250)
    recorded_at: datetime

    @field_validator("recorded_at")
    @classmethod
    def aware_recorded(cls, value: datetime) -> datetime:
        return require_aware(value)


class TrackBatch(BaseModel):
    points: list[TrackPointIn] = Field(min_length=1, max_length=200)

    @model_validator(mode="after")
    def unique_batch_points(self):
        if len({p.id for p in self.points}) != len(self.points):
            raise ValueError("Track-point IDs must be unique within a batch")
        if len({p.seq for p in self.points}) != len(self.points):
            raise ValueError("Track-point sequence numbers must be unique within a batch")
        return self


class WaypointIn(BaseModel):
    id: UUID = Field(default_factory=uuid4)
    kind: Literal["parking", "start", "stand", "trailhead", "hazard", "other"]
    label: str = Field(min_length=1, max_length=120)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    notes: str | None = Field(default=None, max_length=5000)

    @field_validator("label")
    @classmethod
    def nonblank_label(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Waypoint label cannot be blank")
        return value
