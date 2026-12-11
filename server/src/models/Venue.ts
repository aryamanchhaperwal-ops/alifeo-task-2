import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  PRICING_MODELS,
  PricingModel,
  VENUE_APPROVAL_STATUSES,
  VenueApprovalStatus
} from '../constants/enums';
import { FACILITY_SLUGS } from '../constants/facilities';

export interface IVenuePhoto {
  _id: Types.ObjectId;
  url: string;
  storageKey: string;
  caption?: string;
  order: number;
  uploadedAt: Date;
}

export interface IVenue extends Document {
  partnerId: Types.ObjectId;
  name: string;
  slug: string;
  description: string;
  venueType: Types.ObjectId;
  venueTypeSlug: string;
  eventTypes: string[];
  address: {
    line1: string;
    line2?: string;
    cityId: Types.ObjectId;
    cityName: string;
    state: string;
    postalCode?: string;
    country: string;
  };
  location: {
    type: 'Point';
    coordinates: [number, number];
  };
  capacity: {
    minGuests: number;
    maxGuests: number;
  };
  pricingGuidance: {
    currency: string;
    startingPrice: number;
    maxPrice?: number;
    pricingModel: PricingModel;
    priceNote?: string;
  };
  facilities: string[];
  photos: IVenuePhoto[];
  approvalStatus: VenueApprovalStatus;
  isPublished: boolean;
  rejectionReason?: string;
  pauseReason?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  timezone: string;
  createdAt: Date;
  updatedAt: Date;
}

const venuePhotoSchema = new Schema<IVenuePhoto>(
  {
    url: { type: String, required: true },
    storageKey: { type: String, required: true },
    caption: { type: String, trim: true, maxlength: 200 },
    order: { type: Number, required: true, min: 0 },
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: true }
);

const venueSchema = new Schema<IVenue>(
  {
    partnerId: {
      type: Schema.Types.ObjectId,
      ref: 'VenuePartner',
      required: true,
      immutable: true
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 150
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 5000
    },
    venueType: {
      type: Schema.Types.ObjectId,
      ref: 'VenueCategory',
      required: true
    },
    venueTypeSlug: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    eventTypes: {
      type: [String],
      required: true,
      validate: {
        validator: (arr: string[]) => Array.isArray(arr) && arr.length >= 1,
        message: 'At least one event type must be specified.'
      }
    },
    address: {
      line1: { type: String, required: true, trim: true, maxlength: 200 },
      line2: { type: String, trim: true, maxlength: 200 },
      cityId: { type: Schema.Types.ObjectId, ref: 'City', required: true },
      cityName: { type: String, required: true, trim: true, maxlength: 100 },
      state: { type: String, required: true, trim: true, maxlength: 100 },
      postalCode: { type: String, trim: true, maxlength: 20 },
      country: { type: String, required: true, trim: true, default: 'India', maxlength: 100 }
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true
      },
      coordinates: {
        type: [Number],
        required: true
      }
    },
    capacity: {
      minGuests: { type: Number, required: true, min: 1 },
      maxGuests: { type: Number, required: true, min: 1 }
    },
    pricingGuidance: {
      currency: { type: String, required: true, default: 'INR', uppercase: true, maxlength: 5 },
      startingPrice: { type: Number, required: true, min: 0 },
      maxPrice: { type: Number, min: 0 },
      pricingModel: { type: String, enum: PRICING_MODELS, default: 'per_slot' },
      priceNote: { type: String, trim: true, maxlength: 300 }
    },
    facilities: {
      type: [String],
      default: [],
      validate: {
        validator: (items: string[]) =>
          items.every((item) => (FACILITY_SLUGS as readonly string[]).includes(item)),
        message: 'One or more facility slugs are invalid.'
      }
    },
    photos: {
      type: [venuePhotoSchema],
      default: [],
      validate: {
        validator: (items: IVenuePhoto[]) => items.length <= 15,
        message: 'A venue can have at most 15 photos.'
      }
    },
    approvalStatus: {
      type: String,
      enum: VENUE_APPROVAL_STATUSES,
      default: 'PendingReview'
    },
    isPublished: {
      type: Boolean,
      default: false
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500
    },
    pauseReason: {
      type: String,
      trim: true,
      maxlength: 500
    },
    reviewedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User'
    },
    reviewedAt: {
      type: Date
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
      trim: true
    }
  },
  { timestamps: true }
);

venueSchema.index({ location: '2dsphere' });
venueSchema.index({ partnerId: 1, createdAt: -1 });
venueSchema.index({ approvalStatus: 1, isPublished: 1, 'address.cityId': 1 });
venueSchema.index({ venueType: 1, isPublished: 1 });
venueSchema.index({ facilities: 1 });
venueSchema.index({ 'capacity.maxGuests': 1, 'capacity.minGuests': 1 });
venueSchema.index({ 'pricingGuidance.startingPrice': 1 });
venueSchema.index({ name: 'text', description: 'text', 'address.cityName': 'text' });

export const VenueModel =
  (mongoose.models.Venue as mongoose.Model<IVenue>) || mongoose.model<IVenue>('Venue', venueSchema);
