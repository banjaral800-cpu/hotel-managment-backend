import { useEffect, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
} from "@mui/material";
import { cityApi, locationApi } from "../../api";
import type { City, Location } from "../../types";

interface CityDataDialogProps {
  open: boolean;
  cities: City[];
  onClose: () => void;
  onCityAdded: (city: City) => void;
  onLocationAdded: (location: Location) => void;
}

export default function CityDataDialog({
  open,
  cities,
  onClose,
  onCityAdded,
  onLocationAdded,
}: CityDataDialogProps) {
  const [entryType, setEntryType] = useState<"city" | "location">("city");
  const [cityName, setCityName] = useState("");
  const [stateName, setStateName] = useState("");
  const [country, setCountry] = useState("India");
  const [cityId, setCityId] = useState("");
  const [locationName, setLocationName] = useState("");
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setEntryType("city");
      setCityName("");
      setStateName("");
      setCountry("India");
      setCityId(cities[0]?.id === undefined ? "" : String(cities[0].id));
      setLocationName("");
      setAddress("");
      setError("");
    }
  }, [open, cities]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      if (entryType === "city") {
        const createdCity = await cityApi.createCity({
          name: cityName.trim(),
          state: stateName.trim(),
          country: country.trim(),
        });
        onCityAdded(createdCity);
      } else {
        const createdLocation = await locationApi.createLocation(cityId, {
          name: locationName.trim(),
          address: address.trim() || undefined,
        });
        onLocationAdded(createdLocation);
      }

      onClose();
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Could not save city data. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Add city or locality</DialogTitle>
      <form onSubmit={handleSubmit}>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px !important" }}>
          <TextField
            select
            label="What would you like to add?"
            value={entryType}
            onChange={(event) => {
              setEntryType(event.target.value as "city" | "location");
              setError("");
            }}
          >
            <MenuItem value="city">New city</MenuItem>
            <MenuItem value="location">Locality in an existing city</MenuItem>
          </TextField>

          {entryType === "city" ? (
            <>
              <TextField
                label="City name"
                value={cityName}
                onChange={(event) => setCityName(event.target.value)}
                slotProps={{ htmlInput: { minLength: 2, maxLength: 100 } }}
                required
              />
              <TextField
                label="State"
                value={stateName}
                onChange={(event) => setStateName(event.target.value)}
                slotProps={{ htmlInput: { minLength: 2, maxLength: 100 } }}
                required
              />
              <TextField
                label="Country"
                value={country}
                onChange={(event) => setCountry(event.target.value)}
                slotProps={{ htmlInput: { minLength: 2, maxLength: 100 } }}
                required
              />
            </>
          ) : (
            <>
              <TextField
                select
                label="City"
                value={cityId}
                onChange={(event) => setCityId(event.target.value)}
                required
              >
                {cities.map((city) => (
                  <MenuItem key={city.id} value={String(city.id)}>
                    {[city.name, city.state].filter(Boolean).join(", ")}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Locality name"
                value={locationName}
                onChange={(event) => setLocationName(event.target.value)}
                slotProps={{ htmlInput: { minLength: 2, maxLength: 150 } }}
                required
              />
              <TextField
                label="Address (optional)"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                slotProps={{ htmlInput: { maxLength: 500 } }}
              />
            </>
          )}

          {error && <div role="alert" style={{ color: "#b42318" }}>{error}</div>}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={onClose} disabled={saving}>Cancel</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? "Saving..." : entryType === "city" ? "Add city" : "Add locality"}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
