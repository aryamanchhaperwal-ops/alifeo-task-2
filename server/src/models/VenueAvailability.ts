import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  AVAILABILITY_STATUSES,
  AvailabilityStatus,
  SLOT_CODES,
  SlotCode
} from '../constants/enums';

export interface IAvailabilitySlotEntry {
  slotCode: SlotCode;
  startTime: string;
  endTime: string;
  status: AvailabilityStatus;
  bookingRequestId?: Types.ObjectId | null;
  offlineBlockId?: Types.ObjectId | null;
  note?: string;
  updatedAt: Date;
}

export interface IVenueAvailability extends Document {
  venueId: Types.ObjectId;
  spaceId: Types.ObjectId;
  partnerId: Types.ObjectId;
  date: string; // YYYY-MM-DD
  slots: IAvailabilitySlotEntry[];
  createdAt: Date;
  updatedAt: Date;
}

const availabilitySlotSchema = new Schema<IAvailabilitySlotEntry>(
  {
    slotCode: { type: String, enum: SLOT_CODES, required: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    status: { type: String, enum: AVAILABILITY_STATUSES, required: true },
    bookingRequestId: { type: Schema.Types.ObjectId, ref: 'VenueBookingRequest', default: null },
    offlineBlockId: { type: Schema.Types.ObjectId, ref: 'VenueOfflineBlock', default: null },
    note: { type: String, trim: true, maxlength: 300 },
    updatedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const venueAvailabilitySchema = new Schema<IVenueAvailability>(
  {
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
    partnerId: {
      type: Schema.Types.ObjectId,
      ref: 'VenuePartner',
      required: true,
      immutable: true
    },
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },
    slots: {
      type: [availabilitySlotSchema],
      default: []
    }
  },
  { timestamps: true }
);

venueAvailabilitySchema.index({ spaceId: 1, date: 1 }, { unique: true });
venueAvailabilitySchema.index({ venueId: 1, date: 1 });
venueAvailabilitySchema.index({ partnerId: 1, date: 1 });

export const VenueAvailabilityModel =
  (mongoose.models.VenueAvailability as mongoose.Model<IVenueAvailability>) ||
  mongoose.model<IVenueAvailability>('VenueAvailability', venueAvailabilitySchema);
