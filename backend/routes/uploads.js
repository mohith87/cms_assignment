const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { authenticate } = require('../middleware/auth');
const logger = require('../utils/logger');

const router = express.Router();

// Ensure uploads dir exists
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// Local storage via multer
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `${unique}${ext}`);
  }
});

const upload = multer({ storage });

// If AWS configured, support presign
const AWS_ENABLED = !!(process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY && process.env.AWS_REGION && process.env.S3_BUCKET);
let S3;
if (AWS_ENABLED) {
  const AWS = require('aws-sdk');
  AWS.config.update({ region: process.env.AWS_REGION });
  S3 = new AWS.S3({ signatureVersion: 'v4' });
}

// Authenticated route for presign (or local fallback)
router.post('/presign', authenticate, async (req, res) => {
  try {
    const { filename, contentType, target = 'public' } = req.body;

    if (AWS_ENABLED) {
      const key = `${target}/${Date.now()}-${filename}`;
      const params = { Bucket: process.env.S3_BUCKET, Key: key, Expires: 60 * 5, ContentType: contentType };
      const url = await S3.getSignedUrlPromise('putObject', params);
      return res.json({ uploadUrl: url, publicUrl: `https://${process.env.S3_BUCKET}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}` });
    }

    // Local fallback: return an upload tokenless endpoint (we accept multipart at /upload)
    return res.json({ uploadUrl: '/api/uploads/local', publicUrl: null });
  } catch (error) {
    logger.error('Presign error', { error: error.message });
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Failed to generate presign URL' });
  }
});

// Local upload endpoint (multipart) - authenticated
router.post('/local', authenticate, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ code: 'VALIDATION_ERROR', message: 'No file uploaded' });

    const publicUrl = `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
    res.json({ url: publicUrl, filename: req.file.filename });
  } catch (error) {
    logger.error('Local upload error', { error: error.message });
    res.status(500).json({ code: 'INTERNAL_ERROR', message: 'Upload failed' });
  }
});

module.exports = router;
