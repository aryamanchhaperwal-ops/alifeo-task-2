import mongoose, { Document, Schema } from 'mongoose';

export interface IVenueCategory extends Document {
  name: string;
  slug: string;
  description?: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const venueCategorySchema = new Schema<IVenueCategory>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, trim: true, maxlength: 400 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 }
  },
  { timestamps: true }
);

venueCategorySchema.index({ isActive: 1, sortOrder: 1, name: 1 });

export const VenueCategoryModel =
  (mongoose.models.VenueCategory as mongoose.Model<IVenueCategory>) ||
  mongoose.model<IVenueCategory>('VenueCategory', venueCategorySchema);
