import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: ['admin', 'faculty', 'student'], required: true },
    department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department' },
    phone: String,
    avatarColor: { type: String, default: '#6366f1' },
    isActive: { type: Boolean, default: true },
    // Student-only
    rollNumber: { type: String, sparse: true, unique: true },
    semester: { type: Number, min: 1, max: 8 },
    section: String,
    // Faculty-only
    employeeId: { type: String, sparse: true, unique: true },
    designation: String,
  },
  { timestamps: true }
);

userSchema.pre('save', async function hashPassword(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.password);
};

export default mongoose.model('User', userSchema);
