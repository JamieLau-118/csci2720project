/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Location Mongoose Model (Hong Kong LCSD Sports Centres)
 * Maintains required fields from project-specification-2026.pdf page 2:
 *   - Location name (official NameEN)
 *   - District
 *   - Latitude and longitude (WGS84)
 */
const mongoose = require('mongoose');

const locationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Location name is required'],
      unique: true,
      trim: true,
      maxlength: 200,
    },
    normalizedName: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    district: {
      type: String,
      required: [true, 'District is required'],
      trim: true,
      index: true,
    },
    sourceDistrict: {
      type: String,
      trim: true,
      default: null,
    },
    address: {
      type: String,
      trim: true,
      default: null,
    },
    latitude: {
      type: Number,
      required: [true, 'Latitude is required'],
      min: [-90, 'Latitude must be >= -90'],
      max: [90, 'Latitude must be <= 90'],
    },
    longitude: {
      type: Number,
      required: [true, 'Longitude is required'],
      min: [-180, 'Longitude must be >= -180'],
      max: [180, 'Longitude must be <= 180'],
    },
    facilityTypes: {
      type: [String],
      default: [],
    },
    openingHours: {
      type: String,
      default: null,
    },
    telephone: {
      type: String,
      default: null,
    },
    website: {
      type: String,
      default: null,
    },
    sourceObjectId: {
      type: Number,
      default: null,
    },
    sourceLastUpdate: {
      type: Date,
      default: null,
    },
    importedAt: {
      type: Date,
      default: Date.now,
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

locationSchema.index({ name: 'text', district: 'text', address: 'text' });

module.exports = mongoose.model('Location', locationSchema);
