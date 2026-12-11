import mongoose, { Document, Schema, Types } from 'mongoose';
import { AUDIT_TARGET_TYPES, AuditTargetType, ROLES } from '../constants/enums';

export interface IAuditLog extends Document {
  actorId: Types.ObjectId;
  actorRole: (typeof ROLES)[number] | 'system';
  action: string;
  targetEntityType: AuditTargetType;
  targetEntityId: Types.ObjectId;
  reason?: string;
  beforeSnapshot?: Record<string, unknown>;
  afterSnapshot?: Record<string, unknown>;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      immutable: true
    },
    actorRole: {
      type: String,
      enum: [...ROLES, 'system'],
      required: true,
      immutable: true
    },
    action: {
      type: String,
      required: true,
      trim: true,
      immutable: true
    },
    targetEntityType: {
      type: String,
      enum: AUDIT_TARGET_TYPES,
      required: true,
      immutable: true
    },
    targetEntityId: {
      type: Schema.Types.ObjectId,
      required: true,
      immutable: true
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      immutable: true
    },
    beforeSnapshot: {
      type: Schema.Types.Mixed,
      immutable: true
    },
    afterSnapshot: {
      type: Schema.Types.Mixed,
      immutable: true
    },
    ipAddress: {
      type: String,
      immutable: true
    },
    userAgent: {
      type: String,
      immutable: true
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true
    }
  },
  { versionKey: false }
);

const rejectMutation = function () {
  throw new Error('AuditLog records are immutable and cannot be modified or deleted.');
};

auditLogSchema.pre('updateOne', rejectMutation);
auditLogSchema.pre('updateMany', rejectMutation);
auditLogSchema.pre('findOneAndUpdate', rejectMutation);
auditLogSchema.pre('deleteOne', rejectMutation);
auditLogSchema.pre('deleteMany', rejectMutation);
auditLogSchema.pre('findOneAndDelete', rejectMutation);

auditLogSchema.index({ targetEntityType: 1, targetEntityId: 1, createdAt: -1 });
auditLogSchema.index({ actorId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

export const AuditLogModel =
  (mongoose.models.AuditLog as mongoose.Model<IAuditLog>) ||
  mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
