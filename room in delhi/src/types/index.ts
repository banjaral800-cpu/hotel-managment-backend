export interface User {
  id?: string | number;
  name: string;
  email: string;
  mobile?: string;
  phone?: string;
  role?: "customer" | "vendor" | "hotel_owner" | "admin" | string;
  is_active?: boolean;
  kyc_status?: "Verified" | "Pending" | "Under Review" | "Rejected" | string;
  id_proof?: string;
  driving_license?: string;
  created_at?: string;
}

export interface AuthRegisterRequest {
  name: string;
  email: string;
  mobile: string;
  password: string;
  role?: string;
}

export interface AuthLoginRequest {
  email: string;
  password: string;
}

export interface AuthResponse {
  access_token: string;
  refresh_token?: string;
  token_type?: string;
  user?: User;
  message?: string;
}

export interface DelhiArea {
  id?: string | number;
  name: string;
  zone: string;
  hotelsCount: string;
  image: string;
  tag?: string;
}

export interface City {
  id?: string | number;
  name: string;
  state?: string;
  country?: string;
  hotels?: string | number;
  cars?: string | number;
  image?: string;
  is_active?: boolean;
}

export interface Location {
  id?: string | number;
  city_id: string | number;
  name: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  is_active?: boolean;
}

export interface RoomSides {
  bed: string;
  bathroom: string;
  view: string;
  interior: string;
  // Compatibility aliases
  front?: string;
  side?: string;
  rear?: string;
}

export interface RoomImage {
  id?: string | number;
  room_id?: string | number;
  image_url: string;
  angle?: "bed" | "bathroom" | "view" | "interior" | string;
}

export interface Room {
  id?: string;
  room_id?: string | number;
  name: string;
  hotelName?: string;
  category?: "Deluxe AC" | "Executive Suite" | "Family Suite" | "Presidential King" | "Budget Room" | "Studio Apartment" | string;
  bedType?: "King Bed" | "Queen Bed" | "Twin Beds" | string;
  occupancy?: number;
  total_rooms?: number;
  areaSqFt?: number;
  priceNight?: number;
  wasPrice?: number;
  rating: number;
  reviewsCount?: number;
  image: string;
  sides?: RoomSides;
  images?: RoomImage[];
  tag?: string;
  roomNumber?: string;
  locality?: string;
  address?: string;
  city?: string;
  city_id?: string | number;
  hotel_id?: string | number;
  hostId?: string;
  vendor_id?: string | number;
  hostName?: string;
  status?: "Available" | "Occupied" | "Maintenance" | "Cleaning" | string;
  amenities?: string[];
  isCoupleFriendly?: boolean;
  acceptsLocalId?: boolean;
  freeCancellation?: boolean;

  // Compatibility fields for seamless transition
  segment?: string;
  transmission?: string;
  fuel?: string;
  seats?: number;
  priceHr: number;
  catalogOnly?: boolean;
  isDemo?: boolean;
  wasHr?: number;
  trips?: number;
  plateNumber?: string;
}

// Backward compatibility aliases
export type Car = Room;
export type CarSides = RoomSides;
export type CarImage = RoomImage;

export interface Vendor {
  id: string;
  user_id?: string | number;
  name: string;
  phone: string;
  email: string;
  city: string;
  hotelName: string;
  joinedDate?: string;
  roomsCount?: number;
  carsCount?: number;
  totalEarnings: number;
  pendingPayout: number;
  rating: number;
  kycStatus?: "Verified" | "Pending" | "Under Review" | string;
  rejection_reason?: string;
  bankName?: string;
  accountMasked?: string;
  account_number?: string;
  ifsc_code?: string;
}

export interface VendorRevenueStats {
  total_earnings: number;
  pending_payout: number;
  completed_bookings: number;
  active_rooms: number;
  occupancy_rate: number;
  recent_transfers?: Array<{
    amount: number;
    reference: string;
    date: string;
    status: string;
  }>;
}

export interface Booking {
  id: string;
  bookingNumber?: string;
  roomId?: string;
  carId?: string;
  room_id?: string | number;
  user_id?: string | number;
  roomName?: string;
  hotelName?: string;
  hotelAddress?: string;
  hotelContactNumber?: string;
  hotelEmail?: string;
  roomNumber?: string;
  roomType?: string;
  bedType?: string;
  roomCapacity?: number;
  roomDescription?: string;
  roomPricePerNight?: number;
  carName: string;
  roomImage?: string;
  carImage: string;
  locality?: string;
  city: string;
  checkIn?: string;
  checkOut?: string;
  pickup: string;
  dropoff: string;
  nights?: number;
  durationHours: number;
  guests?: number;
  adults?: number;
  children?: number;
  roomsCount?: number;
  delivery?: boolean;
  deliveryAddress?: string;
  guestName: string;
  guestPhone: string;
  guestEmail?: string;
  idProofNumber?: string;
  licenseNumber?: string;
  rateNight?: number;
  rateHr?: number;
  baseFare: number;
  taxesFee?: number;
  convenienceFee?: number;
  protectionFee?: number;
  protectionPlan?: string;
  serviceCharge?: number;
  mealPlan?: "none" | "breakfast" | "all_meals" | string;
  mealPrice?: number;
  couponCode?: string;
  discount: number;
  total: number;
  status: "Confirmed" | "Checked In" | "Checked Out" | "Ongoing" | "Completed" | "Cancelled" | string;
  checkInVerificationStatus?: "not_requested" | "pending_admin" | "verified" | "rejected" | string;
  paymentId: string;
  paymentMethod: string;
  paymentStatus?: string;
  specialRequests?: string;
  cancellationReason?: string;
  createdAt: string;
}

export interface PaymentTransaction {
  id: string;
  bookingId: string;
  guestName: string;
  hotelName?: string;
  roomName?: string;
  carName: string;
  amount: number;
  method: "UPI" | "Card" | "NetBanking" | "Wallet" | "PayAtHotel" | string;
  status: "Success" | "Refunded" | "Pending" | string;
  date: string;
  reference: string;
  commission: number;
  vendorPayout: number;
}

export interface AdminKYCItem {
  id: string | number;
  user_id: string | number;
  user_name?: string;
  email?: string;
  vendor_id?: string | number;
  business_name?: string;
  hotel_name?: string;
  phone?: string;
  document_type?: string;
  document_number?: string;
  document_url?: string;
  back_document_url?: string;
  type?: string;
  doc_number?: string;
  front_url?: string;
  status: "Pending" | "Approved" | "Rejected" | "pending" | "approved" | "rejected";
  rejection_reason?: string;
  submitted_at?: string;
  created_at?: string;
}

export interface AdminVendor extends Record<string, unknown> {
  id: string | number;
  user_id: string | number;
  user_name: string;
  email: string;
  phone: string;
  business_name: string;
  status: string;
  rejection_reason?: string;
  kyc_documents?: AdminKYCItem[];
  created_at?: string;
}

export interface AdminVendorDetails extends AdminVendor {
  gst_number?: string | null;
  pan_number?: string | null;
  commission_rate: string;
  approved_at?: string | null;
  bank_account: {
    account_holder_name: string;
    masked_account_number: string;
    ifsc_code: string;
    bank_address: string;
  } | null;
  properties: Array<{
    id: string | number;
    name: string;
    city: string;
    address: string;
    contact_number: string;
    email?: string | null;
    status: string;
    listed_rooms: number;
    room_types_count: number;
    rooms: Array<{
      id: string | number;
      name: string;
      room_number: string;
      room_type: string;
      bed_type: string;
      capacity: number;
      total_rooms: number;
      price_per_night: string;
      status: string;
    }>;
  }>;
}
