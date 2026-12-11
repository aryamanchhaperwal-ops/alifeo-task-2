import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  OFFLINE_BLOCK_STATUSES,
  OFFLINE_BLOCK_TYPES,
  OfflineBlockStatus,
  OfflineBlockType,
  SLOT_CODES,
  SlotCode
} from '../constants/enums';

export interface IVenueOfflineBlock extends Document {
  partnerId: Types.ObjectId;
  venueId: Types.ObjectId;
  spaceId: Types.ObjectId;
  date: string; // YYYY-MM-DD
  slotCodes: SlotCode[];
  blockType: OfflineBlockType;
  referenceName?: string;
  referencePhone?: string;
  notes?: string;
  status: OfflineBlockStatus;
  createdBy: Types.ObjectId;
  releasedAt?: Date;
  releasedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const venueOfflineBlockSchema = new Schema<IVenueOfflineBlock>(
  {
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
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },
    slotCodes: {
      type: [String],
      enum: SLOT_CODES,
      required: true,
      validate: {
        validator: (arr: SlotCode[]) => Array.isArray(arr) && arr.length >= 1,
        message: 'At least one slot code must be blocked.'
      }
    },
    blockType: {
      type: String,
      enum: OFFLINE_BLOCK_TYPES,
      required: true
    },
    referenceName: {
      type: String,
      trim: true,
      maxlength: 120
    },
    referencePhone: {
      type: String,
      trim: true,
      maxlength: 25
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000
    },
    status: {
      type: String,
      enum: OFFLINE_BLOCK_STATUSES,
      default: 'Active'
    },
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    releasedAt: {
      type: Date
    },
    releasedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  { timestamps: true }
);

venueOfflineBlockSchema.index({ spaceId: 1, date: 1, status: 1 });
venueOfflineBlockSchema.index({ partnerId: 1, date: -1 });

export const VenueOfflineBlockModel =
  (mongoose.models.VenueOfflineBlock as mongoose.Model<IVenueOfflineBlock>) ||
  mongoose.model<IVenueOfflineBlock>('VenueOfflineBlock', venueOfflineBlockSchema);
