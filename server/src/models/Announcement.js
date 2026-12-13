import mongoose from 'mongoose';

const announcementSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    body: { type: String, required: true },
    audience: { type: String, enum: ['all', 'faculty', 'student'], default: 'all' },
    priority: { type: String, enum: ['normal', 'important', 'urgent'], default: 'normal' },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export default mongoose.model('Announcement', announcementSchema);
