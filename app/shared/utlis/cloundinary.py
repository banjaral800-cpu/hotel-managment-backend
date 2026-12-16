import asyncio
import io
import re
from urllib.parse import parse_qs, quote, unquote, urlparse

import cloudinary
import cloudinary.uploader
from cloudinary.utils import cloudinary_url

from app.config.cloundinary import settings


# ============================================================
# CLOUDINARY CONFIGURATION
# ============================================================

cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET,
    secure=True,
)


# ============================================================
# UPLOAD TO CLOUDINARY
# ============================================================

async def upload_to_cloudinary(
    file_data: bytes,
    folder: str = "upload/cars",
    filename: str = "image.jpg",
) -> str:

    if not file_data:
        raise ValueError("File data is empty")

    file_stream = io.BytesIO(file_data)

    # Give the in-memory file a filename
    file_stream.name = filename

    result = await asyncio.to_thread(
        cloudinary.uploader.upload,
        file_stream,
        folder=folder,
        resource_type="image",
    )

    secure_url = result.get("secure_url")

    if not secure_url:
        raise RuntimeError(
            "Cloudinary upload failed: secure_url not returned"
        )

    return secure_url


def hotel_cloudinary_folder(hotel_name: str, hotel_id: int, category: str) -> str:
    hotel_slug = cloudinary_folder_segment(hotel_name)
    category_slug = cloudinary_folder_segment(category)
    return f"hotels/{hotel_slug or 'hotel'}-{hotel_id}/{category_slug or 'photos'}"


def cloudinary_folder_segment(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.strip().lower()).strip("-")


async def upload_authenticated_to_cloudinary(
    file_data: bytes,
    folder: str,
    filename: str,
) -> str:
    if not file_data:
        raise ValueError("File data is empty")

    file_stream = io.BytesIO(file_data)
    file_stream.name = filename
    result = await asyncio.to_thread(
        cloudinary.uploader.upload,
        file_stream,
        folder=folder,
        resource_type="image",
        type="authenticated",
        use_filename=False,
        unique_filename=True,
    )

    public_id = result.get("public_id")
    asset_format = result.get("format")
    version = result.get("version")
    if not public_id or not asset_format or not version:
        raise RuntimeError("Cloudinary upload did not return authenticated asset details")

    return (
        f"cloudinary-authenticated://asset/{quote(public_id, safe='')}"
        f"?format={quote(asset_format)}&version={version}"
    )


def cloudinary_asset_url(asset_reference: str | None) -> str | None:
    if not asset_reference or not asset_reference.startswith("cloudinary-authenticated://"):
        return asset_reference

    parsed = urlparse(asset_reference)
    public_id = unquote(parsed.path.lstrip("/"))
    query = parse_qs(parsed.query)
    asset_format = query.get("format", [None])[0]
    version = query.get("version", [None])[0]
    if not public_id or not asset_format or not version:
        raise ValueError("Invalid authenticated Cloudinary asset reference")

    url, _ = cloudinary_url(
        public_id,
        format=asset_format,
        version=version,
        resource_type="image",
        type="authenticated",
        sign_url=True,
        secure=True,
    )
    return url