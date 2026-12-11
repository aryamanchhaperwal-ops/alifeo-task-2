import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  PARTNER_VERIFICATION_STATUSES,
  PartnerVerificationStatus
} from '../constants/enums';

export interface IVenuePartner extends Document {
  userId: Types.ObjectId;
  businessName: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  description?: string;
  address: {
    line1: string;
    line2?: string;
    cityId?: Types.ObjectId;
    city: string;
    state: string;
    postalCode?: string;
    country: string;
  };
  location: {
    type: 'Point';
    coordinates: [number, number];
  };
  verificationStatus: PartnerVerificationStatus;
  rejectionReason?: string;
  pauseReason?: string;
  verifiedAt?: Date;
  verifiedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const venuePartnerSchema = new Schema<IVenuePartner>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      immutable: true
    },
    businessName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 150
    },
    contactName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    contactEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true
    },
    contactPhone: {
      type: String,
      required: true,
      trim: true,
      maxlength: 25
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000
    },
    address: {
      line1: { type: String, required: true, trim: true, maxlength: 200 },
      line2: { type: String, trim: true, maxlength: 200 },
      cityId: { type: Schema.Types.ObjectId, ref: 'City' },
      city: { type: String, required: true, trim: true, maxlength: 100 },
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
    verificationStatus: {
      type: String,
      enum: PARTNER_VERIFICATION_STATUSES,
      default: 'Pending'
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
    verifiedAt: {
      type: Date
    },
    verifiedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  { timestamps: true }
);

venuePartnerSchema.index({ verificationStatus: 1, createdAt: -1 });
venuePartnerSchema.index({ 'address.city': 1, verificationStatus: 1 });
venuePartnerSchema.index({ location: '2dsphere' });

export const VenuePartnerModel =
  (mongoose.models.VenuePartner as mongoose.Model<IVenuePartner>) ||
  mongoose.model<IVenuePartner>('VenuePartner', venuePartnerSchema);
