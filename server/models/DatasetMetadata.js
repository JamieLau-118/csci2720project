/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * DatasetMetadata Mongoose Model
 * Persists dataset import timestamp and latest admin modification timestamp,
 * displayed in the application as required by project-specification-2026.pdf page 2.
 */
const mongoose = require('mongoose');

const datasetMetadataSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'primary',
    },
    lastUpdatedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    lastUpdatedReason: {
      type: String,
      default: 'Initial dataset import',
    },
    lastImportedAt: {
      type: Date,
      default: null,
    },
    datasetRetrievedAt: {
      type: Date,
      default: null,
    },
    locationCount: {
      type: Number,
      default: 0,
    },
    eventCount: {
      type: Number,
      default: 0,
    },
    sources: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    attribution: {
      type: String,
      default:
        'Data provided by the Leisure and Cultural Services Department (LCSD) and CSDI Portal via DATA.GOV.HK.',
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

module.exports = mongoose.model('DatasetMetadata', datasetMetadataSchema);
