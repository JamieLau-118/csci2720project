/**
 * CSCI 2720 / ESTR 2106 Course Project
 * Group Members (Group 32):
 *   32 LAU Yiu Yeung Jamie 1155233901
 *   32 RIDWAN Arib 1155229420
 *   32 WICKLINE Gabriel John Niswonger 1155284084
 *
 * Dataset Metadata & Health Routes
 */
const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { getDatasetMetadata } = require('../services/datasetMetaService');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

router.get('/meta', requireAuth, async (_req, res, next) => {
  try {
    const meta = await getDatasetMetadata();
    return res.status(200).json({ meta });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
