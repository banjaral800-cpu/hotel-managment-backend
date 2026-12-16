
from sqlalchemy.ext.asyncio import (
    create_async_engine,
    AsyncSession,
    async_sessionmaker,
)
from sqlalchemy.orm import declarative_base
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from collections.abc import AsyncGenerator

from app.config.env import settings


DATABASE_URL = settings.DATABASE_URL

# Async database engine
engine = create_async_engine(
    DATABASE_URL,
    echo=False,
    pool_size=20,
    max_overflow=10,
    pool_timeout=5,
    pool_recycle=1800,
    pool_pre_ping=True,
)

# Async session
AsyncSessionLocal = async_sessionmaker(
    bind=engine,
    class_=AsyncSession,
    expire_on_commit=False,
)

# Base model
Base = declarative_base()


# Database connection check
async def check_db_connection() -> bool:
    try:
        async with engine.connect() as connection:
            await connection.execute(text("SELECT 1"))

        print("Database connected successfully")
        return True

    except SQLAlchemyError as e:
        print(f"Database connection failed: {e}")
        return False


# Automatically create all tables
async def create_tables():
    try:
        # Import models before create_all
        import app.shared.models
        
        async with engine.begin() as connection:
            await connection.run_sync(Base.metadata.create_all)

        print("All database tables created successfully")

    except Exception as e:
        print(f"Table creation failed: {e}")
        raise


# Database session dependency
async def get_db() -> AsyncGenerator[AsyncSession, None]:
    async with AsyncSessionLocal() as session:
        yield session


# Close database connection
async def close_db():
    await engine.dispose()
