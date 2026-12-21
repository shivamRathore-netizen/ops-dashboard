import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

// `errors` clashes with Document#errors; safe here because every read uses .lean().
@Schema({ collection: 'usage', versionKey: false, suppressReservedKeysWarning: true })
export class UsageRecord {
  @Prop({ required: true }) date!: string;
  @Prop({ required: true }) service!: string;
  @Prop({ required: true }) region!: string;
  @Prop({ required: true }) requests!: number;
  @Prop({ required: true }) errors!: number;
  @Prop({ type: Number, default: null }) p95Ms!: number | null;
  @Prop({ type: Number, default: null }) costUsd!: number | null;
}

export type UsageDocument = HydratedDocument<UsageRecord>;
export const UsageSchema = SchemaFactory.createForClass(UsageRecord);
UsageSchema.index({ date: 1, service: 1 }, { unique: true });
UsageSchema.index({ service: 1, date: 1 });
