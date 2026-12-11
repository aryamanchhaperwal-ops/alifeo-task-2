import mongoose, { Document, Schema } from 'mongoose';

export interface ICity extends Document {
  name: string;
  slug: string;
  state: string;
  country: string;
  centerLocation: {
    type: 'Point';
    coordinates: [number, number];
  };
  isActive: boolean;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const citySchema = new Schema<ICity>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    state: { type: String, required: true, trim: true, maxlength: 100 },
    country: { type: String, required: true, trim: true, default: 'India', maxlength: 100 },
    centerLocation: {
      type: { type: String, enum: ['Point'], required: true },
      coordinates: { type: [Number], required: true }
    },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 }
  },
  { timestamps: true }
);

citySchema.index({ isActive: 1, sortOrder: 1, name: 1 });
citySchema.index({ centerLocation: '2dsphere' });

export const CityModel =
  (mongoose.models.City as mongoose.Model<ICity>) || mongoose.model<ICity>('City', citySchema);
