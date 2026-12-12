from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="Route 53 Clone API",
    description="Backend API for the AWS Route 53 Clone",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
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