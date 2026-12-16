
from enum import Enum
from pydantic import BaseModel, ConfigDict, Field


class VendorStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    SUSPENDED = "suspended"


class VendorBookingDecision(str, Enum):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"


class VendorBookingDecisionInput(BaseModel):
    status: VendorBookingDecision


class BankAccountSchema(BaseModel):
    account_no: str
    ifsc_code: str
    bank_address: str
    account_holder_name: str


class CreateVendorInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    business_name: str | None = Field(default=None, min_length=2, max_length=255)
    gst_number: str | None = Field(default=None, min_length=15, max_length=15)
    pan_number: str | None = Field(default=None, min_length=10, max_length=10)
    commission_rate: float = Field(default=10.0, ge=0, le=100)
    bank_account: BankAccountSchema | None = None


class VendorResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    uuid: str
    user_id: int
    business_name: str
    gst_number: str | None = None
    pan_number: str | None = None
    status: VendorStatus
    commission_rate: float
