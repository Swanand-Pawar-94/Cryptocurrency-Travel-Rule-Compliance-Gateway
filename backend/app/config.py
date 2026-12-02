from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, field_validator, model_validator
from cryptography.fernet import Fernet
from decimal import Decimal
from typing import Literal
from urllib.parse import urlsplit

NORTHSTAR_VERCEL_ORIGIN = "https://cryptocurrency-travel-rule-compliance-gateway-o0rgr1om.vercel.app"

class Settings(BaseSettings):
    app_env: Literal["development", "test", "production"] = "development"
    database_url: str = "sqlite:///./travelrule.db"
    jwt_secret: str = Field(min_length=32)
    encryption_key: str
    access_token_minutes: int = Field(default=30, gt=0)
    review_threshold_amount: Decimal = Field(default=Decimal("10000"), gt=0)
    # Configurable rule catalogs. They are deliberately informational checks,
    # not sanctions or AML screening lists.
    supported_assets: str = "BTC,ETH,USDC,USDT"
    supported_networks: str = "BITCOIN,ETHEREUM,ARBITRUM,OPTIMISM,POLYGON,TRON,BASE,SOLANA"
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:5175,http://127.0.0.1:5175"
    # Demo directory seeding is opt-in; production must never create demo VASPs on startup.
    demo_seed: bool = False
    bootstrap_admin_email: str = ""
    bootstrap_admin_password: str = ""
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    @field_validator("database_url", mode="before")
    @classmethod
    def normalize_postgres_url(cls, value):
        # Render exposes standard postgres:// or postgresql:// URLs. This project
        # uses psycopg v3, so select its SQLAlchemy dialect without changing the
        # DATABASE_URL environment variable the operator configures.
        if isinstance(value, str):
            value = value.strip()
            if value.startswith("postgres://"):
                return "postgresql+psycopg://" + value[len("postgres://"):]
            if value.startswith("postgresql://"):
                return "postgresql+psycopg://" + value[len("postgresql://"):]
        return value

    @field_validator("cors_origins")
    @classmethod
    def normalize_cors_origins(cls, value):
        return ",".join(origin.strip().rstrip("/") for origin in value.split(",") if origin.strip())

    @field_validator("encryption_key")
    @classmethod
    def valid_fernet_key(cls, value):
        try: Fernet(value.encode())
        except Exception as exc: raise ValueError("ENCRYPTION_KEY must be a valid Fernet key") from exc
        return value

    @field_validator("review_threshold_amount")
    @classmethod
    def finite_review_threshold(cls, value):
        if not value.is_finite() or value <= 0:
            raise ValueError("REVIEW_THRESHOLD_AMOUNT must be a positive finite decimal")
        return value

    @model_validator(mode="after")
    def validate_production_settings(self):
        if self.app_env.strip().lower() == "production":
            if self.demo_seed:
                raise ValueError("DEMO_SEED must be false when APP_ENV=production")
            if not self.database_url.startswith("postgresql+psycopg://"):
                raise ValueError("APP_ENV=production requires a PostgreSQL DATABASE_URL")
            origins = [origin for origin in self.cors_origins.split(",") if origin]
            if not origins:
                raise ValueError("CORS_ORIGINS must list the production frontend origin(s)")
            for origin in origins:
                try:
                    parsed = urlsplit(origin)
                except ValueError as exc:
                    raise ValueError("CORS_ORIGINS must contain exact HTTPS origins") from exc
                if (
                    "*" in origin
                    or parsed.scheme != "https"
                    or not parsed.hostname
                    or parsed.path
                    or parsed.query
                    or parsed.fragment
                    or parsed.hostname.lower() in {"localhost", "127.0.0.1", "::1"}
                ):
                    raise ValueError("CORS_ORIGINS must contain exact HTTPS production origins without wildcards or paths")
            # Keep this deployment's exact public origin usable even when the
            # Render environment still contains an older Vercel alias. This is
            # an exact origin, not a wildcard for Vercel deployments.
            if NORTHSTAR_VERCEL_ORIGIN not in origins:
                origins.append(NORTHSTAR_VERCEL_ORIGIN)
                self.cors_origins = ",".join(origins)
        return self

settings = Settings()
