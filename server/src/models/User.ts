import mongoose, { Document, Schema } from 'mongoose';
import { ROLES, USER_STATUSES, UserRole, UserStatus } from '../constants/enums';

export interface IUser extends Document {
  name: string;
  email: string;
  phone?: string;
  passwordHash: string;
  role: UserRole;
  status: UserStatus;
  lastLoginAt?: Date;
  refreshTokenHash?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 25
    },
    passwordHash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ROLES,
      required: true,
      immutable: true
    },
    status: {
      type: String,
      enum: USER_STATUSES,
      default: 'Active'
    },
    lastLoginAt: {
      type: Date
    },
    refreshTokenHash: {
      type: String,
      select: false,
      default: null
    }
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });

export const UserModel =
  (mongoose.models.User as mongoose.Model<IUser>) || mongoose.model<IUser>('User', userSchema);
