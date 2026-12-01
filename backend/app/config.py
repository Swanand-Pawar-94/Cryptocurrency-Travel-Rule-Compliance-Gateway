from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field, field_validator, model_validator
from cryptography.fernet import Fernet
from decimal import Decimal
from typing import Literal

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
    def prevent_demo_bootstrap_in_production(self):
        if self.app_env.strip().lower() == "production" and self.demo_seed:
            raise ValueError("DEMO_SEED must be false when APP_ENV=production")
        return self

settings = Settings()
