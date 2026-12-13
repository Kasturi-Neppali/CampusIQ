import { Department } from '../models/index.js';

// Departments every campus starts with. Missing ones are added on each server
// start; existing ones (matched by code) are left exactly as the admin set them.
export const DEFAULT_DEPARTMENTS = [
  { code: 'CSE', name: 'Computer Science & Engineering', description: 'Software, AI, systems and theory.' },
  { code: 'CSDS', name: 'Computer Science & Engineering (Data Science)', description: 'Statistics, big data, data engineering and analytics.' },
  { code: 'AIML', name: 'Computer Science & Engineering (AI & ML)', description: 'Artificial intelligence, machine learning and deep learning.' },
  { code: 'ECE', name: 'Electronics & Communication Engineering', description: 'Circuits, signals, VLSI and communication.' },
  { code: 'ME', name: 'Mechanical Engineering', description: 'Design, thermal and manufacturing.' },
  { code: 'CIVIL', name: 'Civil Engineering', description: 'Structures, construction, surveying and environmental engineering.' },
  { code: 'ROBO', name: 'Robotics Engineering', description: 'Robot design, automation, control systems and embedded systems.' },
];

export async function ensureDepartments() {
  const ops = DEFAULT_DEPARTMENTS.map((d) => ({
    updateOne: { filter: { code: d.code }, update: { $setOnInsert: d }, upsert: true },
  }));
  const res = await Department.bulkWrite(ops, { ordered: false }).catch((err) => {
    // A department may already exist under the same name with a different code; keep it.
    if (err.code === 11000 || err.writeErrors) return err.result;
    throw err;
  });
  const added = res?.upsertedCount ?? res?.nUpserted ?? 0;
  if (added) console.log(`Added ${added} default department(s)`);
}
