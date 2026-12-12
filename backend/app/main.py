import os
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.database import init_db, engine
from app.core.seed import seed_database
from app.modules.hosted_zones.router import router as hosted_zones_router
from app.modules.dns_records.router import router as dns_records_router

@asynccontextmanager
async def lifespan(app: FastAPI):

    init_db()
    seed_database()

    try:
        yield
    finally:
        engine.dispose()


app = FastAPI(
    title="Route 53 Clone API",
    description="Backend API for the AWS Route 53 Clone",
    version="1.0.0",
    lifespan=lifespan,
)

app.include_router(hosted_zones_router)
app.include_router(dns_records_router)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "FRONTEND_ORIGINS",
        "http://localhost:3000"
    ).split(",")
    if origin.strip()
]


app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
def root():
    return {
        "message": "Route 53 Clone API"
    }


@app.get("/api/health")
def health_check():
    return {
        "status": "healthy"
    }