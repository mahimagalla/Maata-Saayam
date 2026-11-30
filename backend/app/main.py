from typing import Literal

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from .scam.api import router as analysis_router
from .family.api import create_family_router
from .family.store import MemoryFamilyStore

app = FastAPI(title="Maata-Saayam")
app.include_router(analysis_router)
app.include_router(create_family_router(MemoryFamilyStore()))


@app.exception_handler(RequestValidationError)
async def invalid_request(_request: Request, _error: RequestValidationError) -> JSONResponse:
    # Validation details may include the original transcript or pairing fields.
    return JSONResponse({"detail": "invalid_request"}, status_code=422, headers={"Cache-Control": "no-store"})


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"


@app.get("/api/health")
def health() -> HealthResponse:
    return HealthResponse()
