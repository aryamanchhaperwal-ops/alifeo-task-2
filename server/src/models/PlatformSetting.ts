import mongoose, { Document, Schema, Types } from 'mongoose';

export interface IPlatformSetting extends Document {
  key: string;
  supportEmail: string;
  supportPhone: string;
  supportHours: string;
  defaultCurrency: string;
  defaultTimezone: string;
  maxAdvanceDays: number;
  bookingPolicyNotice: string;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const platformSettingSchema = new Schema<IPlatformSetting>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    supportEmail: { type: String, required: true, trim: true, default: 'concierge@alifeo.example' },
    supportPhone: { type: String, required: true, trim: true, default: '+91-80-4000-2026' },
    supportHours: { type: String, required: true, trim: true, default: 'Mon–Sat, 09:00–20:00 IST' },
    defaultCurrency: { type: String, required: true, uppercase: true, default: 'INR' },
    defaultTimezone: { type: String, required: true, default: 'Asia/Kolkata' },
    maxAdvanceDays: { type: Number, required: true, default: 540, min: 30, max: 1095 },
    bookingPolicyNotice: {
      type: String,
      trim: true,
      maxlength: 1000,
      default:
        'Submitting a booking request places a formal inquiry with the venue partner. A reservation is confirmed only after the partner explicitly accepts your request.'
    },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' }
  },
  { timestamps: true }
);

export const PlatformSettingModel =
  (mongoose.models.PlatformSetting as mongoose.Model<IPlatformSetting>) ||
  mongoose.model<IPlatformSetting>('PlatformSetting', platformSettingSchema);
