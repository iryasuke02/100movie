from __future__ import annotations

import logging
import os
import re
from contextlib import asynccontextmanager
from functools import lru_cache
from typing import Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import (
    BigInteger, Boolean, CheckConstraint, Column, DateTime,
    Float, ForeignKey, Integer, String, Table, Text,
    UniqueConstraint, create_engine, func, or_, select, text,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("100movie-api")


class Base(DeclarativeBase):
    pass


movie_genres = Table(
    "movie_genres", Base.metadata,
    Column("movie_id", ForeignKey("movies.id", ondelete="CASCADE"), primary_key=True),
    Column("genre_id", ForeignKey("genres.id", ondelete="CASCADE"), primary_key=True),
)

series_genres = Table(
    "series_genres", Base.metadata,
    Column("series_id", ForeignKey("series.id", ondelete="CASCADE"), primary_key=True),
    Column("genre_id", ForeignKey("genres.id", ondelete="CASCADE"), primary_key=True),
)


class Genre(Base):
    __tablename__ = "genres"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    slug: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    name_fa: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    name_en: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)


class Movie(Base):
    __tablename__ = "movies"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title_fa: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    title_en: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    release_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    synopsis: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    poster_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    duration_minutes: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    country: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    age_rating: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    imdb_rating: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)
    created_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Series(Base):
    __tablename__ = "series"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    title_fa: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    title_en: Mapped[Optional[str]] = mapped_column(String(255), nullable=True, index=True)
    start_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    end_year: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    synopsis: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    poster_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    country: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    imdb_rating: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)
    created_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Season(Base):
    __tablename__ = "seasons"
    __table_args__ = (
        UniqueConstraint("series_id", "season_number", name="uq_season_number_per_series"),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    series_id: Mapped[int] = mapped_column(ForeignKey("series.id", ondelete="CASCADE"), index=True)
    season_number: Mapped[int] = mapped_column(Integer)
    title: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)


class Episode(Base):
    __tablename__ = "episodes"
    __table_args__ = (
        UniqueConstraint("season_id", "episode_number", name="uq_episode_number_per_season"),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    season_id: Mapped[int] = mapped_column(ForeignKey("seasons.id", ondelete="CASCADE"), index=True)
    episode_number: Mapped[int] = mapped_column(Integer)
    title_fa: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    title_en: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    synopsis: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class Person(Base):
    __tablename__ = "people"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name_fa: Mapped[Optional[str]] = mapped_column(String(200), nullable=True, index=True)
    name_en: Mapped[Optional[str]] = mapped_column(String(200), nullable=True, index=True)
    bio: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    profile_image_url: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class AppUser(Base):
    __tablename__ = "app_users"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    telegram_user_id: Mapped[int] = mapped_column(BigInteger, unique=True, index=True)
    username: Mapped[Optional[str]] = mapped_column(String(100), nullable=True)
    first_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    last_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    is_blocked: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[object] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Admin(Base):
    __tablename__ = "admins"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("app_users.id", ondelete="CASCADE"), unique=True)
    role: Mapped[str] = mapped_column(String(30), default="admin")


class MediaFile(Base):
    __tablename__ = "media_files"
    __table_args__ = (
        UniqueConstraint("telegram_chat_id", "telegram_message_id", name="uq_telegram_message"),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    telegram_chat_id: Mapped[int] = mapped_column(BigInteger)
    telegram_message_id: Mapped[int] = mapped_column(BigInteger)
    file_id: Mapped[str] = mapped_column(Text)
    file_unique_id: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    media_type: Mapped[str] = mapped_column(String(30), default="video")
    language: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    quality: Mapped[Optional[str]] = mapped_column(String(50), nullable=True)
    file_size: Mapped[Optional[int]] = mapped_column(BigInteger, nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)


class MovieVersion(Base):
    __tablename__ = "movie_versions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    movie_id: Mapped[int] = mapped_column(ForeignKey("movies.id", ondelete="CASCADE"), index=True)
    media_file_id: Mapped[int] = mapped_column(ForeignKey("media_files.id", ondelete="RESTRICT"))
    version_label: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)


class EpisodeVersion(Base):
    __tablename__ = "episode_versions"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    episode_id: Mapped[int] = mapped_column(ForeignKey("episodes.id", ondelete="CASCADE"), index=True)
    media_file_id: Mapped[int] = mapped_column(ForeignKey("media_files.id", ondelete="RESTRICT"))
    version_label: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)


class MovieCredit(Base):
    __tablename__ = "movie_credits"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    movie_id: Mapped[int] = mapped_column(ForeignKey("movies.id", ondelete="CASCADE"), index=True)
    person_id: Mapped[int] = mapped_column(ForeignKey("people.id", ondelete="CASCADE"), index=True)
    job: Mapped[str] = mapped_column(String(60), default="actor")
    character_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)


class SeriesCredit(Base):
    __tablename__ = "series_credits"
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    series_id: Mapped[int] = mapped_column(ForeignKey("series.id", ondelete="CASCADE"), index=True)
    person_id: Mapped[int] = mapped_column(ForeignKey("people.id", ondelete="CASCADE"), index=True)
    job: Mapped[str] = mapped_column(String(60), default="actor")
    character_name: Mapped[Optional[str]] = mapped_column(String(200), nullable=True)


class Favorite(Base):
    __tablename__ = "favorites"
    __table_args__ = (
        CheckConstraint(
            "(movie_id IS NOT NULL) <> (series_id IS NOT NULL)",
            name="ck_favorite_one_target",
        ),
    )
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("app_users.id", ondelete="CASCADE"), index=True)
    movie_id: Mapped[Optional[int]] = mapped_column(ForeignKey("movies.id", ondelete="CASCADE"), nullable=True)
    series_id: Mapped[Optional[int]] = mapped_column(ForeignKey("series.id", ondelete="CASCADE"), nullable=True)


def normalize_search(value: str) -> str:
    translation = str.maketrans({
        "ي": "ی", "ى": "ی", "ك": "ک",
        "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4",
        "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9",
    })
    return re.sub(r"\s+", " ", value.translate(translation)).strip()


@lru_cache(maxsize=1)
def get_engine():
    database_url = os.getenv("DATABASE_URL")
    if not database_url:
        raise RuntimeError("DATABASE_URL is not configured for this service")
    if database_url.startswith("postgres://"):
        database_url = "postgresql://" + database_url[len("postgres://"):]
    if database_url.startswith("postgresql://"):
        database_url = database_url.replace(
            "postgresql://", "postgresql+psycopg://", 1
        )
    return create_engine(
        database_url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=5,
        connect_args={"connect_timeout": 10},
    )


@lru_cache(maxsize=1)
def get_session_factory():
    return sessionmaker(
        bind=get_engine(),
        autoflush=False,
        expire_on_commit=False,
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    if os.getenv("DATABASE_URL"):
        Base.metadata.create_all(bind=get_engine())
        logger.info("Database tables are ready.")
    else:
        logger.warning("DATABASE_URL is missing; database features are unavailable.")
    yield


app = FastAPI(title="100Movie API", version="0.1.0", lifespan=lifespan)

allowed_origins = [
    item.strip()
    for item in os.getenv("FRONTEND_ORIGINS", "*").split(",")
    if item.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/")
def root():
    return {"name": "100Movie API", "version": "0.1.0", "docs": "/docs"}


@app.get("/healthz")
def healthz():
    return {"status": "ok", "service": "100movie-api"}


@app.get("/api/v1/health/db")
def database_health():
    try:
        with get_engine().connect() as connection:
            connection.execute(text("SELECT 1"))
    except Exception as exc:
        logger.exception("Database health check failed")
        raise HTTPException(
            status_code=503,
            detail="Database connection is unavailable",
        ) from exc
    return {"status": "ok", "database": "connected"}


@app.get("/api/v1/movies")
def list_movies(
    q: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(24, ge=1, le=48),
):
    try:
        with get_session_factory()() as session:
            statement = select(Movie).where(Movie.status == "published")
            if q and q.strip():
                term = f"%{normalize_search(q)}%"
                statement = statement.where(
                    or_(Movie.title_fa.ilike(term), Movie.title_en.ilike(term))
                )
            total = session.scalar(
                select(func.count()).select_from(statement.subquery())
            ) or 0
            records = session.scalars(
                statement.order_by(Movie.created_at.desc())
                .offset((page - 1) * limit)
                .limit(limit)
            ).all()
            items = [{
                "id": item.id,
                "title_fa": item.title_fa,
                "title_en": item.title_en,
                "release_year": item.release_year,
                "synopsis": item.synopsis,
                "poster_url": item.poster_url,
                "duration_minutes": item.duration_minutes,
                "country": item.country,
                "age_rating": item.age_rating,
                "imdb_rating": item.imdb_rating,
            } for item in records]
            return {"items": items, "page": page, "limit": limit, "total": total}
    except RuntimeError as exc:
        raise HTTPException(
            status_code=503, detail="Database is not configured"
        ) from exc


@app.get("/api/v1/series")
def list_series(
    q: Optional[str] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(24, ge=1, le=48),
):
    try:
        with get_session_factory()() as session:
            statement = select(Series).where(Series.status == "published")
            if q and q.strip():
                term = f"%{normalize_search(q)}%"
                statement = statement.where(
                    or_(Series.title_fa.ilike(term), Series.title_en.ilike(term))
                )
            total = session.scalar(
                select(func.count()).select_from(statement.subquery())
            ) or 0
            records = session.scalars(
                statement.order_by(Series.created_at.desc())
                .offset((page - 1) * limit)
                .limit(limit)
            ).all()
            items = [{
                "id": item.id,
                "title_fa": item.title_fa,
                "title_en": item.title_en,
                "start_year": item.start_year,
                "end_year": item.end_year,
                "synopsis": item.synopsis,
                "poster_url": item.poster_url,
                "country": item.country,
                "imdb_rating": item.imdb_rating,
            } for item in records]
            return {"items": items, "page": page, "limit": limit, "total": total}
    except RuntimeError as exc:
        raise HTTPException(
            status_code=503, detail="Database is not configured"
        ) from exc


@app.get("/api/v1/genres")
def list_genres():
    try:
        with get_session_factory()() as session:
            records = session.scalars(
                select(Genre).order_by(Genre.name_fa, Genre.name_en)
            ).all()
            return [{
                "id": item.id,
                "slug": item.slug,
                "name_fa": item.name_fa,
                "name_en": item.name_en,
            } for item in records]
    except RuntimeError as exc:
        raise HTTPException(
            status_code=503, detail="Database is not configured"
        ) from exc
