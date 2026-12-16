
from pathlib import Path
from decimal import Decimal

from pydantic_settings import BaseSettings, SettingsConfigDict


BASE_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):

    # APPLICATION
    PORT: str = "9000"
    DATABASE_URL: str

    # JWT AUTHENTICATION
    JWT_SECRET: str
    JWT_EXPIRE: str = "30"
    JWT_ALOGORITHM: str = "HS256"

    # DATABASE CONFIGURATION
    DB_HOST: str = "localhost"
    DB_PORT: str = "3306"
    DB_USER: str = "root"
    DB_PASSWORD: str = ""
    DB_NAME: str = "HotelManagment"

    # CORS
    FRONTEND_URL: str = "http://localhost:3000"

    # PAGINATION
    PAGE_LIMIT: str = "20"
    GST_PER: Decimal = Decimal("12")

    # ADMIN
    ADMIN_EMAIL: str = ""
    ADMIN_PASSWORD: str = ""

    # PAYMENT
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""

    # AI CONFIGURATION
    OPENAI_API_KEY: str = ""

    # PYDANTIC SETTINGS
    model_config = SettingsConfigDict(
        env_file=BASE_DIR / ".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=True,
    )


settings = Settings()
