import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  BOOKING_STATUSES,
  BookingStatus,
  ROLES,
  SLOT_CODES,
  SlotCode
} from '../constants/enums';

export interface IBookingStatusHistoryItem {
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  changedBy?: Types.ObjectId | null;
  changedByRole: (typeof ROLES)[number] | 'system';
  reason?: string;
  timestamp: Date;
}

export interface IVenueBookingRequest extends Document {
  requestNumber: string;
  customerId: Types.ObjectId;
  partnerId: Types.ObjectId;
  venueId: Types.ObjectId;
  spaceId: Types.ObjectId;
  eventDate: string; // YYYY-MM-DD
  slotCode: SlotCode;
  slotTimeRange: {
    startTime: string;
    endTime: string;
  };
  eventType: string;
  estimatedGuestCount: number;
  customerContact: {
    name: string;
    email: string;
    phone: string;
  };
  customerMessage?: string;
  status: BookingStatus;
  followUpRequired: boolean;
  followUpNote?: string;
  partnerResponseNote?: string;
  rejectionReason?: string;
  cancellationReason?: string;
  statusHistory: IBookingStatusHistoryItem[];
  createdAt: Date;
  updatedAt: Date;
}

const statusHistorySchema = new Schema<IBookingStatusHistoryItem>(
  {
    fromStatus: { type: String, enum: [...BOOKING_STATUSES, null], default: null },
    toStatus: { type: String, enum: BOOKING_STATUSES, required: true },
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    changedByRole: { type: String, enum: [...ROLES, 'system'], required: true },
    reason: { type: String, trim: true, maxlength: 500 },
    timestamp: { type: Date, required: true, default: Date.now }
  },
  { _id: false }
);

const venueBookingRequestSchema = new Schema<IVenueBookingRequest>(
  {
    requestNumber: {
      type: String,
      required: true,
      unique: true,
      immutable: true
    },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true
    },
    partnerId: {
      type: Schema.Types.ObjectId,
      ref: 'VenuePartner',
      required: true,
      immutable: true
    },
    venueId: {
      type: Schema.Types.ObjectId,
      ref: 'Venue',
      required: true,
      immutable: true
    },
    spaceId: {
      type: Schema.Types.ObjectId,
      ref: 'VenueSpace',
      required: true,
      immutable: true
    },
    eventDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },
    slotCode: {
      type: String,
      enum: SLOT_CODES,
      required: true
    },
    slotTimeRange: {
      startTime: { type: String, required: true },
      endTime: { type: String, required: true }
    },
    eventType: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    estimatedGuestCount: {
      type: Number,
      required: true,
      min: 1
    },
    customerContact: {
      name: { type: String, required: true, trim: true, maxlength: 100 },
      email: { type: String, required: true, lowercase: true, trim: true },
      phone: { type: String, required: true, trim: true, maxlength: 25 }
    },
    customerMessage: {
      type: String,
      trim: true,
      maxlength: 2000
    },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'Pending'
    },
    followUpRequired: {
      type: Boolean,
      default: false
    },
    followUpNote: {
      type: String,
      trim: true,
      maxlength: 1000
    },
    partnerResponseNote: {
      type: String,
      trim: true,
      maxlength: 1000
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 500
    },
    statusHistory: {
      type: [statusHistorySchema],
      required: true,
      default: []
    }
  },
  { timestamps: true }
);

venueBookingRequestSchema.index({ customerId: 1, createdAt: -1 });
venueBookingRequestSchema.index({ partnerId: 1, status: 1, eventDate: 1 });
venueBookingRequestSchema.index({ spaceId: 1, eventDate: 1, slotCode: 1, status: 1 });
venueBookingRequestSchema.index({ venueId: 1, status: 1, eventDate: 1 });
venueBookingRequestSchema.index(
  { spaceId: 1, eventDate: 1, slotCode: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'Accepted' }
  }
);
venueBookingRequestSchema.index(
  { customerId: 1, spaceId: 1, eventDate: 1, slotCode: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'Pending' }
  }
);

export const VenueBookingRequestModel =
  (mongoose.models.VenueBookingRequest as mongoose.Model<IVenueBookingRequest>) ||
  mongoose.model<IVenueBookingRequest>('VenueBookingRequest', venueBookingRequestSchema);
