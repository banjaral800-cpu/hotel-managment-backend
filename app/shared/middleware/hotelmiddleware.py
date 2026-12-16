
from fastapi import UploadFile, HTTPException

MAX_FILE_SIZE = 3 * 1024 * 1024  # 3 MB

ALLOWED_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
    "application/pdf",
}


async def validate_upload(file: UploadFile) -> UploadFile:

    # Check file exists
    if not file or not file.filename:
        raise HTTPException(
            status_code=400,
            detail="File is required",
        )

    # Check file type
    if file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=415,
            detail="Only JPG, PNG, WEBP and PDF files are allowed",
        )

    try:
        # Read file content
        content = await file.read()

        # Check empty file
        if not content:
            raise HTTPException(
                status_code=400,
                detail="Uploaded file is empty",
            )

        # Check file size
        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=413,
                detail="File size must not exceed 3MB",
            )

        return file

    finally:
        # Reset file pointer
        await file.seek(0)
