import mongoose from 'mongoose';

// Daily attendance register for one semester of one department, submitted by
// that department's HOD. One document per department + semester + date.
const attendanceSchema = new mongoose.Schema(
  {
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
    semester: { type: Number, required: true, min: 1, max: 8 },
    date: { type: Date, required: true },
    markedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    records: [
      {
        _id: false,
        student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        status: { type: String, enum: ['present', 'absent', 'late'], default: 'present' },
      },
    ],
  },
  { timestamps: true }
);

attendanceSchema.index({ department: 1, semester: 1, date: 1 }, { unique: true });
attendanceSchema.index({ 'records.student': 1 });

export default mongoose.model('Attendance', attendanceSchema);
