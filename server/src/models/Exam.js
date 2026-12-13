import mongoose from 'mongoose';

const examSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    type: { type: String, enum: ['mid-term', 'end-term', 'quiz', 'lab'], default: 'mid-term' },
    date: { type: Date, required: true },
    durationMinutes: { type: Number, default: 90 },
    venue: String,
    maxMarks: { type: Number, default: 100 },
    resultsPublished: { type: Boolean, default: false },
    results: [
      {
        student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        marks: { type: Number, required: true },
        remarks: String,
      },
    ],
  },
  { timestamps: true }
);

export default mongoose.model('Exam', examSchema);
