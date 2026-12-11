/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Event Mongoose Model (LCSD Community Recreation & Sports Programmes)
 */
const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema(
  {
    sourceActivityNo: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
    },
    title: {
      type: String,
      required: [true, 'Event title is required'],
      trim: true,
      maxlength: [200, 'Event title cannot exceed 200 characters'],
    },
    location: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Location',
      required: [true, 'Location reference is required'],
      index: true,
    },
    venueName: {
      type: String,
      required: [true, 'Venue name is required'],
      trim: true,
    },
    sourceVenueName: {
      type: String,
      trim: true,
      default: null,
    },
    matchType: {
      type: String,
      enum: ['exact', 'normalized', 'manual'],
      default: 'manual',
    },
    district: {
      type: String,
      trim: true,
      index: true,
    },
    activityType: {
      type: String,
      trim: true,
      index: true,
      default: null,
    },
    targetGroup: {
      type: String,
      trim: true,
      default: null,
    },
    minAge: {
      type: Number,
      default: null,
      min: 0,
    },
    maxAge: {
      type: Number,
      default: null,
      min: 0,
    },
    fee: {
      type: Number,
      default: null,
      min: 0,
    },
    quota: {
      type: Number,
      default: null,
      min: 0,
    },
    placesLeft: {
      type: Number,
      default: null,
      min: 0,
    },
    enrolMethod: {
      type: String,
      trim: true,
      default: null,
    },
    startDate: {
      type: String,
      trim: true,
      default: null,
    },
    endDate: {
      type: String,
      trim: true,
      default: null,
    },
    dayOfWeek: {
      type: String,
      trim: true,
      default: null,
    },
    startTime: {
      type: String,
      trim: true,
      default: null,
    },
    endTime: {
      type: String,
      trim: true,
      default: null,
    },
    startDateTime: {
      type: Date,
      default: null,
      index: true,
    },
    endDateTime: {
      type: Date,
      default: null,
    },
    scheduleDisplay: {
      type: String,
      required: [true, 'Date/time schedule is required'],
      trim: true,
      maxlength: 200,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    descriptionSource: {
      type: String,
      enum: ['EN_NOTES', 'constructed', 'manual'],
      default: 'manual',
    },
    presenter: {
      type: String,
      required: true,
      trim: true,
      default: 'Leisure and Cultural Services Department',
      maxlength: 200,
    },
    sourceUrl: {
      type: String,
      trim: true,
      default: null,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v;
        return ret;
      },
    },
  }
);

eventSchema.index({ title: 'text', description: 'text', venueName: 'text', activityType: 'text' });

module.exports = mongoose.model('Event', eventSchema);
