from functools import lru_cache

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="MUXU_", env_file=".env", extra="ignore")

    database_url: str = "sqlite:///./muxu.db"
    jwt_secret: str = "local-development-secret-change-before-deployment"
    access_token_minutes: int = 60
    refresh_token_days: int = 30
    cors_origins: list[str] = ["http://localhost:3000"]

    @model_validator(mode="after")
    def production_secret_is_configured(self) -> "Settings":
        if not self.database_url.startswith("sqlite") and (
            self.jwt_secret == "local-development-secret-change-before-deployment"
            or len(self.jwt_secret) < 32
        ):
            raise ValueError(
                "PostgreSQL requires a non-default JWT secret of at least 32 characters"
            )
        return self

    @field_validator("access_token_minutes")
    @classmethod
    def token_lifetime_is_bounded(cls, value: int) -> int:
        if not 5 <= value <= 1440:
            raise ValueError("access token lifetime must be between 5 and 1440 minutes")
        return value


@lru_cache
def get_settings() -> Settings:
    return Settings()
