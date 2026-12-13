import mongoose from 'mongoose';

const courseSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: String,
    credits: { type: Number, default: 3, min: 1, max: 6 },
    semester: { type: Number, required: true, min: 1, max: 8 },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    faculty: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    students: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

export default mongoose.model('Course', courseSchema);
