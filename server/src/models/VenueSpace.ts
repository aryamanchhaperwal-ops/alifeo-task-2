import mongoose, { Document, Schema, Types } from 'mongoose';
import {
  PRICING_MODELS,
  PricingModel,
  SLOT_CODES,
  SPACE_TYPES,
  SlotCode,
  SpaceType
} from '../constants/enums';
import { FACILITY_SLUGS } from '../constants/facilities';

export interface ISpaceSlotDefinition {
  slotCode: SlotCode;
  label: string;
  startTime: string;
  endTime: string;
  priceOverride?: number;
  isEnabled: boolean;
}

export interface IVenueSpace extends Document {
  venueId: Types.ObjectId;
  partnerId: Types.ObjectId;
  name: string;
  description?: string;
  spaceType: SpaceType;
  capacity: {
    minGuests: number;
    maxGuests: number;
  };
  pricing: {
    basePrice: number;
    currency: string;
    pricingModel: PricingModel;
  };
  facilities: string[];
  defaultSlots: ISpaceSlotDefinition[];
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const slotDefinitionSchema = new Schema<ISpaceSlotDefinition>(
  {
    slotCode: { type: String, enum: SLOT_CODES, required: true },
    label: { type: String, required: true, trim: true, maxlength: 60 },
    startTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    endTime: { type: String, required: true, match: /^\d{2}:\d{2}$/ },
    priceOverride: { type: Number, min: 0 },
    isEnabled: { type: Boolean, default: true }
  },
  { _id: false }
);

const venueSpaceSchema = new Schema<IVenueSpace>(
  {
    venueId: {
      type: Schema.Types.ObjectId,
      ref: 'Venue',
      required: true,
      immutable: true
    },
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
      minlength: 2,
      maxlength: 120
    },
    description: {
      type: String,
      trim: true,
      maxlength: 2000
    },
    spaceType: {
      type: String,
      enum: SPACE_TYPES,
      required: true
    },
    capacity: {
      minGuests: { type: Number, required: true, min: 1 },
      maxGuests: { type: Number, required: true, min: 1 }
    },
    pricing: {
      basePrice: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'INR', uppercase: true, maxlength: 5 },
      pricingModel: { type: String, enum: PRICING_MODELS, default: 'per_slot' }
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
    defaultSlots: {
      type: [slotDefinitionSchema],
      required: true,
      validate: {
        validator: (slots: ISpaceSlotDefinition[]) => Array.isArray(slots) && slots.length >= 1,
        message: 'At least one default slot must be configured.'
      }
    },
    isActive: {
      type: Boolean,
      default: true
    }
  },
  { timestamps: true }
);

venueSpaceSchema.index({ venueId: 1, isActive: 1 });
venueSpaceSchema.index({ partnerId: 1 });

export const VenueSpaceModel =
  (mongoose.models.VenueSpace as mongoose.Model<IVenueSpace>) ||
  mongoose.model<IVenueSpace>('VenueSpace', venueSpaceSchema);
