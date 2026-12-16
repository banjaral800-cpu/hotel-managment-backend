import { useEffect, useMemo } from "react";
import type React from "react";
import { AddPhotoAlternate, Close } from "@mui/icons-material";
import { IconButton } from "@mui/material";
import "./PropertyCreatePreview.scss";

interface PropertyCreatePreviewProps {
  name: string;
  city: string;
  locality: string;
  images: File[];
  onImageChange: React.ChangeEventHandler<HTMLInputElement>;
  onRemoveImage: (index: number) => void;
  disabled?: boolean;
}

export default function PropertyCreatePreview({
  name,
  city,
  locality,
  images,
  onImageChange,
  onRemoveImage,
  disabled = false,
}: PropertyCreatePreviewProps) {
  const imageUrls = useMemo(
    () => images.map((image) => URL.createObjectURL(image)),
    [images],
  );

  useEffect(
    () => () => imageUrls.forEach((url) => URL.revokeObjectURL(url)),
    [imageUrls],
  );

  return (
    <aside className="property-create-preview">
      <span className="property-create-eyebrow">Live preview</span>
      <div className="property-preview-card">
        <div className="property-preview-cover">
          {imageUrls[0] ? (
            <img src={imageUrls[0]} alt={images[0]?.name || "Selected property photo"} />
          ) : (
            <div className="property-preview-empty">
              <AddPhotoAlternate />
              <span>Your first photo will appear here</span>
            </div>
          )}
          {images.length > 0 && (
            <span className="property-preview-count">{images.length} photos</span>
          )}
        </div>
        <div className="property-preview-details">
          <span>{locality || city || "Property location"}</span>
          <strong>{name.trim() || "Your property name"}</strong>
          <small>{city && locality ? `${locality} · ${city}` : "City and locality"}</small>
        </div>
      </div>

      <div className="property-create-gallery-heading">
        <span>Pick your photos</span>
        <small>{images.length}/8</small>
      </div>
      <div className="property-create-gallery">
        {imageUrls.map((url, index) => (
          <div className="property-create-photo" key={`${images[index].name}-${images[index].lastModified}-${index}`}>
            <img src={url} alt={`Property photo ${index + 1}`} />
            <IconButton
              size="small"
              aria-label={`Remove ${images[index].name}`}
              onClick={() => onRemoveImage(index)}
              disabled={disabled}
            >
              <Close fontSize="small" />
            </IconButton>
          </div>
        ))}
        {images.length < 8 && (
          <label className={`property-create-add-photo${disabled ? " is-disabled" : ""}`}>
            <AddPhotoAlternate />
            <span>Add photo</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              onChange={onImageChange}
              disabled={disabled}
              aria-label="Add property photos"
            />
          </label>
        )}
      </div>
      <p className="property-create-photo-hint">
        Upload 4–8 JPG, PNG, or WEBP photos. Maximum 5 MB each.
      </p>
    </aside>
  );
}
