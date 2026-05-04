const cloudinary = require('../config/cloudinary');
const multer = require('multer');
const { Readable } = require('stream');
const { supabase } = require('../config/supabase');

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB
  fileFilter: (req, file, cb) => {
    const allowed = [
      'image/jpeg', 'image/png', 'image/gif', 'image/webp',
      'video/mp4', 'video/quicktime', 'audio/mpeg', 'audio/wav',
      'audio/ogg', 'application/pdf', 'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('File type not allowed'));
    }
  },
});

const uploadToCloudinary = (buffer, options) => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(options, (error, result) => {
      if (error) reject(error);
      else resolve(result);
    });
    const readable = new Readable();
    readable.push(buffer);
    readable.push(null);
    readable.pipe(stream);
  });
};

exports.uploadMiddleware = upload.single('file');

exports.uploadMedia = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file provided' });
    }

    const { mimetype, buffer, originalname, size } = req.file;
    const isVideo = mimetype.startsWith('video/');
    const isAudio = mimetype.startsWith('audio/');
    const isImage = mimetype.startsWith('image/');

    let resourceType = 'raw';
    if (isImage) resourceType = 'image';
    if (isVideo) resourceType = 'video';
    if (isAudio) resourceType = 'video'; // Cloudinary handles audio as video

    const folder = `serena/${isImage ? 'images' : isVideo ? 'videos' : isAudio ? 'audio' : 'documents'}`;

    const result = await uploadToCloudinary(buffer, {
      folder,
      resource_type: resourceType,
      public_id: `${Date.now()}_${originalname.replace(/\s/g, '_')}`,
    });

    // Update user media count (No Mongoose!)
    // Assuming simple usage
    return res.json({
      success: true,
      url: result.secure_url,
      publicId: result.public_id,
      type: isImage ? 'image' : isVideo ? 'video' : isAudio ? 'audio' : 'document',
      size,
      name: originalname,
      duration: result.duration || null,
      thumbnail: isVideo ? result.secure_url.replace('/upload/', '/upload/so_0/') : null,
    });
  } catch (error) {
    console.error('Upload error:', error);
    return res.status(500).json({ success: false, message: 'Upload failed' });
  }
};
