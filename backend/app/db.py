import os
from contextlib import asynccontextmanager
from psycopg_pool import ConnectionPool
from fastapi import FastAPI

pool = ConnectionPool(conninfo=os.getenv("DATABASE_URL", "postgresql://nearby:devpassword@localhost:5433/nearby"), open=False, min_size=1, max_size=10)

@asynccontextmanager
async def lifespan(app: FastAPI):
    pool.open()
    pool.wait(timeout=20)
    yield
    pool.close()
