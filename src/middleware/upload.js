const multer = require('multer');
const path = require('path');
const fs = require('fs');
 
const uploadDir = path.join(__dirname, '../../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}
 
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});
 
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['.dwg', '.dxf', '.pdf', '.jpg', '.jpeg', '.png', '.ai', '.eps'];
  const fileExtension = path.extname(file.originalname).toLowerCase();
  if (allowedTypes.includes(fileExtension)) {
    cb(null, true);
  } else {
    cb(new Error('Tipo de archivo no soportado. Formatos permitidos: DWG, DXF, PDF, JPG, PNG, AI, EPS.'), false);
  }
};
 
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 50 * 1024 * 1024
  }
});
 
module.exports = { upload, uploadDir };
